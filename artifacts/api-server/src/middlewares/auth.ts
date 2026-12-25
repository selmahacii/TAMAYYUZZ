import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "node:crypto";

// Sans secret configuré on refuse de démarrer, sauf en développement où un secret
// aléatoire est tiré à chaque lancement : jamais de valeur connue d'avance.
if (!process.env.SESSION_SECRET && process.env.NODE_ENV !== "development") {
  throw new Error("SESSION_SECRET doit être défini.");
}
export const JWT_SECRET: string = process.env.SESSION_SECRET ?? randomBytes(32).toString("hex");

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    name?: string;
    avatarUrl?: string | null;
    role: string;
    isApproved: boolean;
    tokenVersion: number;
  };
}

// In-memory revoked token ID set (for instant session invalidation)
export const revokedTokens = new Set<string>();

export function revokeToken(tokenIdOrSignature: string): void {
  revokedTokens.add(tokenIdOrSignature);
}

export function signToken(userId: number, tokenVersion: number = 1): string {
  return jwt.sign({ sub: userId, v: tokenVersion, jti: randomUUID() }, JWT_SECRET, { expiresIn: "7d" });
}

async function userFromToken(token: string): Promise<AuthenticatedRequest["user"] | null> {
  if (revokedTokens.has(token)) return null;
  let payload: { sub: number; v?: number };
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as unknown as { sub: number; v?: number };
  } catch {
    return null;
  }
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      avatarUrl: usersTable.avatarUrl,
      role: usersTable.role,
      isApproved: usersTable.isApproved,
      tokenVersion: usersTable.tokenVersion,
    })
    .from(usersTable)
    .where(eq(usersTable.id, payload.sub));
  return user && payload.v === user.tokenVersion ? user : null;
}

/** Utilisateur connecté, ou null pour une visite anonyme. */
export async function optionalUser(req: Request) {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? userFromToken(header.slice(7)) : null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = await userFromToken(token);
  if (!user) {
    res.status(401).json({ error: "Session expirée, veuillez vous reconnecter" });
    return;
  }

  req.user = user;
  next();
}

export function requireRole(...roles: string[]) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    await requireAuth(req, res, () => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      next();
    });
  };
}
