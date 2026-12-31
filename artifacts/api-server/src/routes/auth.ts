import { Router, type IRouter } from "express";
import { eq, sql, and, gt } from "drizzle-orm";
import { db, usersTable, auditLogsTable } from "@workspace/db";
import { hashPassword, verifyPassword } from "../lib/password";
import { randomBytes, createHash } from "node:crypto";
import {
  RegisterBody,
  LoginBody,
} from "@workspace/api-zod";
import { signToken, requireAuth, revokeToken, type AuthenticatedRequest } from "../middlewares/auth";
import { rateLimit } from "../middlewares/rateLimit";
import { sendPasswordResetEmail } from "../lib/mailer";

const QUARTER_HOUR = 15 * 60 * 1000;

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const router: IRouter = Router();

function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isApproved: user.isApproved,
    bio: user.bio ?? null,
    avatarUrl: user.avatarUrl ?? null,
    phone: user.phone ?? null,
    domain: user.domain ?? null,
    diplomas: user.diplomas ?? [],
    priorTrainings: user.priorTrainings ?? [],
    teachingPlan: user.teachingPlan ?? null,
    interests: user.interests ?? [],
    createdAt: user.createdAt.toISOString(),
  };
}

router.post("/auth/register", rateLimit(10, QUARTER_HOUR), async (req, res): Promise<void> => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, email, password, role, phone, domain, diplomas, priorTrainings, teachingPlan, interests } = parsed.data;

  if (password.length < 8) {
    res.status(400).json({ error: "Le mot de passe doit contenir au moins 8 caractères" });
    return;
  }

  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, email));

  if (existing) {
    res.status(400).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = await hashPassword(password);

  const isApproved = role === "student";

  const [user] = await db
    .insert(usersTable)
    .values({
      name, email, passwordHash, role, isApproved,
      phone: phone ?? null,
      domain: domain ?? null,
      // verified is always forced false here — only an admin can flip it, via the dedicated verify endpoint
      diplomas:
        role === "coach"
          ? (diplomas ?? [])
              .filter((d) => d.name.trim() || d.documentUrl)
              .map((d) => ({ ...d, name: d.name.trim() || "شهادة مرفقة / Diplôme joint", verified: false }))
          : [],
      priorTrainings: role === "coach" ? (priorTrainings ?? []) : [],
      teachingPlan: role === "coach" ? (teachingPlan ?? null) : null,
      interests: role === "student" ? (interests ?? []) : [],
    })
    .returning();

  try {
    await db.insert(auditLogsTable).values({
      userId: user.id,
      action: "REGISTER",
      entity: "user",
      entityId: user.id,
      details: { role: user.role, email: user.email, name: user.name },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on register:", e);
  }

  const token = signToken(user.id, user.tokenVersion);

  res.status(201).json({ user: formatUser(user), token });
});

router.post("/auth/login", rateLimit(10, QUARTER_HOUR), async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));

  if (!user) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  try {
    await db.insert(auditLogsTable).values({
      userId: user.id,
      action: "LOGIN",
      entity: "user",
      entityId: user.id,
      details: { email: user.email, role: user.role },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on login:", e);
  }

  const token = signToken(user.id, user.tokenVersion);
  res.json({ user: formatUser(user), token });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    revokeToken(authHeader.slice(7));
  }
  res.json({ message: "Logged out" });
});

// Revoke all existing sessions for the current user (e.g. after password change or suspicious activity)
router.post("/auth/revoke-sessions", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  await db.update(usersTable)
    .set({ tokenVersion: sql`${usersTable.tokenVersion} + 1` })
    .where(eq(usersTable.id, userId));

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    revokeToken(authHeader.slice(7));
  }

  try {
    await db.insert(auditLogsTable).values({
      userId,
      action: "REVOKE_ALL_SESSIONS",
      entity: "user",
      entityId: userId,
      details: { reason: "User requested full session invalidation" },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on revoke sessions:", e);
  }

  res.json({ message: "All sessions have been revoked successfully" });
});

// Step 1: request a reset — always responds the same way regardless of whether the
// email exists, and the actual token is only ever delivered out-of-band (email), never in the response.
router.post("/auth/forgot-password", rateLimit(5, QUARTER_HOUR), async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };
  if (!email || !email.trim()) {
    res.status(400).json({ error: "L'adresse email est requise" });
    return;
  }

  const genericResponse = { message: "Si cet email existe, un lien de réinitialisation vient de lui être envoyé." };

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.trim()));
  if (!user) {
    res.json(genericResponse);
    return;
  }

  const token = randomBytes(32).toString("hex");
  await db.update(usersTable)
    .set({
      passwordResetTokenHash: hashResetToken(token),
      passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    })
    .where(eq(usersTable.id, user.id));

  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (e) {
    console.error("Failed to send password reset email:", e);
  }

  try {
    await db.insert(auditLogsTable).values({
      userId: user.id,
      action: "REQUEST_PASSWORD_RESET",
      entity: "user",
      entityId: user.id,
      details: { email: user.email },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on request password reset:", e);
  }

  res.json(genericResponse);
});

// Step 2: consume the token received by email to actually set the new password.
router.post("/auth/reset-password", rateLimit(10, QUARTER_HOUR), async (req, res): Promise<void> => {
  const { token, newPassword } = req.body as { token?: string; newPassword?: string };
  if (!token || !newPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Jeton et nouveau mot de passe (min 8 caractères) requis" });
    return;
  }

  const tokenHash = hashResetToken(token);
  const [user] = await db.select().from(usersTable).where(
    and(eq(usersTable.passwordResetTokenHash, tokenHash), gt(usersTable.passwordResetExpiresAt, new Date())),
  );

  if (!user) {
    res.status(400).json({ error: "Ce lien de réinitialisation est invalide ou a expiré" });
    return;
  }

  const passwordHash = await hashPassword(newPassword);
  await db.update(usersTable)
    .set({
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      tokenVersion: sql`${usersTable.tokenVersion} + 1`,
    })
    .where(eq(usersTable.id, user.id));

  try {
    await db.insert(auditLogsTable).values({
      userId: user.id,
      action: "RESET_PASSWORD",
      entity: "user",
      entityId: user.id,
      details: { email: user.email },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on reset password:", e);
  }

  res.json({ message: "Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter." });
});

// Authenticated password change
router.post(["/auth/change-password", "/users/password"], requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.user!.id;
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };

  if (!currentPassword || !newPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Mot de passe actuel et nouveau mot de passe (min 8 caractères) requis" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(404).json({ error: "Utilisateur introuvable" });
    return;
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(400).json({ error: "Le mot de passe actuel est incorrect" });
    return;
  }

  const passwordHash = await hashPassword(newPassword);
  const [updated] = await db
    .update(usersTable)
    .set({
      passwordHash,
      tokenVersion: sql`${usersTable.tokenVersion} + 1`,
    })
    .where(eq(usersTable.id, userId))
    .returning({ tokenVersion: usersTable.tokenVersion });

  try {
    await db.insert(auditLogsTable).values({
      userId,
      action: "CHANGE_PASSWORD",
      entity: "user",
      entityId: userId,
      details: { email: user.email },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on change password:", e);
  }

  res.json({ success: true, message: "Mot de passe modifié avec succès", token: signToken(userId, updated.tokenVersion) });
});

router.get("/auth/me", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

export { formatUser };
export default router;
