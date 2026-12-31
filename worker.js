import bcrypt from "bcryptjs";

// Cloudflare Worker: API de production Tamayyuz.
// Base Neon PostgreSQL via son endpoint SQL HTTPS (aucune dépendance native).
//
// Secrets (jamais dans le code) :
//   wrangler secret put DATABASE_URL
//   wrangler secret put JWT_SECRET
// En local : copier .dev.vars.example vers .dev.vars.
//
// Limites du plan gratuit à respecter : 10 ms CPU et 50 sous-requêtes par
// requête, 100 000 requêtes/jour. Donc pas de requête SQL dans une boucle.

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_JSON_BYTES = 1024 * 1024;
const MB = 1024 * 1024;

const UPLOAD_TYPES = {
  "image/png": { ext: ".png", max: 5 * MB, magic: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/jpeg": { ext: ".jpg", max: 5 * MB, magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/webp": { ext: ".webp", max: 5 * MB, magic: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
  "image/gif": { ext: ".gif", max: 5 * MB, magic: (b) => ascii(b, 0, 4) === "GIF8" },
  "application/pdf": { ext: ".pdf", max: 15 * MB, magic: (b) => ascii(b, 0, 5) === "%PDF-" },
  "video/mp4": { ext: ".mp4", max: 15 * MB, magic: (b) => ascii(b, 4, 8) === "ftyp" },
  "video/quicktime": { ext: ".mov", max: 15 * MB, magic: (b) => ascii(b, 4, 8) === "ftyp" },
  "video/webm": { ext: ".webm", max: 15 * MB, magic: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
};

function resolveUploadMime(rawType, filename = "") {
  const t = String(rawType || "").toLowerCase().trim();
  if (t === "image/jpg") return "image/jpeg";
  if (t === "application/x-pdf") return "application/pdf";
  if (t === "video/x-m4v") return "video/mp4";
  if (UPLOAD_TYPES[t]) return t;
  const ext = String(filename || "").toLowerCase().split(".").pop();
  const extMap = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf",
    mp4: "video/mp4",
    m4v: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
  };
  return extMap[ext] || t;
}

const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));

let dbUrl = null;
let dbHost = null;
let jwtSecret = null;
let jwtKeyPromise = null;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class DbError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.httpStatus = status;
  }
}

function configure(env) {
  if (dbUrl === env.DATABASE_URL && jwtSecret === env.JWT_SECRET && dbUrl) return;
  if (!env.DATABASE_URL || !env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    console.error("Configuration incomplète : DATABASE_URL et JWT_SECRET (32 caractères min) sont requis.");
    throw new HttpError(503, "Service momentanément indisponible.");
  }
  dbUrl = env.DATABASE_URL;
  dbHost = new URL(dbUrl).hostname.replace("-pooler", "");
  jwtSecret = env.JWT_SECRET;
  jwtKeyPromise = null;
}

// Seules les lectures sont rejouées : rejouer une écriture créerait des doublons.
async function queryNeon(sql, params = []) {
  const attempts = /^\s*select\b/i.test(sql) ? 3 : 1;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://${dbHost}/sql`, {
        method: "POST",
        headers: { "Neon-Connection-String": dbUrl, "Content-Type": "application/json" },
        body: JSON.stringify({ query: sql, params }),
      });
      if (!res.ok) {
        const text = await res.text();
        let code = null;
        try { code = JSON.parse(text).code ?? null; } catch {}
        throw new DbError(code, `Neon DB error (${res.status}): ${text}`, res.status);
      }
      const data = await res.json();
      return data.rows ?? [];
    } catch (err) {
      const retryable = !(err instanceof DbError) || err.httpStatus >= 500;
      if (attempt >= attempts || !retryable) throw err;
      await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }
}

async function sha256(str) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const toBase64Url = (str) => btoa(str).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromBase64Url = (str) => atob(str.replace(/-/g, "+").replace(/_/g, "/"));

function jwtKey() {
  jwtKeyPromise ??= crypto.subtle.importKey(
    "raw", new TextEncoder().encode(jwtSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]
  );
  return jwtKeyPromise;
}

async function createJWT(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: user.id, tokenVersion: user.token_version ?? 0, iat: now, exp: now + TOKEN_TTL_SECONDS };
  const data = `${toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${toBase64Url(JSON.stringify(payload))}`;
  const signature = await crypto.subtle.sign("HMAC", await jwtKey(), new TextEncoder().encode(data));
  return `${data}.${toBase64Url(String.fromCharCode(...new Uint8Array(signature)))}`;
}

async function verifyJWT(token) {
  try {
    const [h, p, s, extra] = token.split(".");
    if (!s || extra !== undefined) return null;
    const sig = Uint8Array.from(fromBase64Url(s), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify("HMAC", await jwtKey(), sig, new TextEncoder().encode(`${h}.${p}`));
    if (!valid) return null;
    const payload = JSON.parse(fromBase64Url(p));
    if (!payload.exp || payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

const authCache = new WeakMap();

function getAuthUser(request) {
  if (!authCache.has(request)) authCache.set(request, loadAuthUser(request));
  return authCache.get(request);
}

async function loadAuthUser(request) {
  const auth = request.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const payload = await verifyJWT(auth.slice(7));
  if (!payload?.sub) return null;
  const [user] = await queryNeon("SELECT * FROM users WHERE id = $1 LIMIT 1;", [payload.sub]);
  if (!user || (user.token_version ?? 0) !== payload.tokenVersion) return null;
  return user;
}

async function requireUser(request) {
  const user = await getAuthUser(request);
  if (!user) throw new HttpError(401, "Non autorisé");
  return user;
}

async function readJson(request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_JSON_BYTES) throw new HttpError(413, "Requête trop volumineuse.");
  let body;
  try { body = await request.json(); } catch { throw new HttpError(400, "Requête invalide."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Requête invalide.");
  return body;
}

const clientIp = (request) => request.headers.get("cf-connecting-ip") || null;

const text = (value, max) => {
  if (value === undefined || value === null) return null;
  const s = String(value).trim().slice(0, max);
  return s || null;
};

const list = (value, max = 50) => (Array.isArray(value) ? value.slice(0, max) : []);

// Refuse javascript:, data:, etc. : ces liens finissent dans des href/src.
function safeUrl(value) {
  const s = text(value, 2000);
  if (!s) return null;
  if (/^\/(?!\/)/.test(s)) return s;
  const full = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(s) || /^www\./i.test(s) ? `https://${s}` : s;
  try {
    const { protocol } = new URL(full);
    if (protocol === "https:" || protocol === "http:") return full;
  } catch {}
  throw new HttpError(400, "Lien invalide : utilisez une adresse commençant par https://");
}

const iso = (value) => (value ? new Date(value).toISOString() : new Date().toISOString());

async function audit(request, userId, action, entity, entityId, details = {}) {
  try {
    await queryNeon(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip_address, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());`,
      [userId, action, entity, entityId, JSON.stringify(details), clientIp(request), text(request.headers.get("user-agent"), 300)]
    );
  } catch (err) {
    console.error("Journal d'audit indisponible :", err.message);
  }
}

async function notify(userId, title, message, type, link) {
  await queryNeon(
    "INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at) VALUES ($1, $2, $3, $4, $5, false, NOW());",
    [userId, title, message, type, link]
  );
}

// Compteur persistant basé sur le journal d'audit : aucun service payant requis.
async function countRecent(request, action, minutes, email = null) {
  const [row] = await queryNeon(
    `SELECT COUNT(*) FILTER (WHERE ip_address = $2)::int AS by_ip,
            COUNT(*) FILTER (WHERE details->>'email' = $3)::int AS by_email,
            COUNT(*) FILTER (WHERE ip_address = $2 AND details->>'email' = $3)::int AS by_both
     FROM audit_logs
     WHERE action = $1 AND created_at > NOW() - make_interval(mins => $4::int);`,
    [action, clientIp(request), email, minutes]
  );
  return { byIp: row?.by_ip ?? 0, byEmail: row?.by_email ?? 0, byBoth: row?.by_both ?? 0 };
}

const TOO_MANY = "Trop de tentatives. Réessayez dans quelques minutes.";

const normalizeEmail = (value) => String(value ?? "").toLowerCase().trim();
const isEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Mots de passe : PBKDF2-SHA256 natif (environ 5 ms), pour tenir dans les 10 ms de CPU
// de l'offre gratuite Cloudflare. bcrypt (≈ 100 ms) ne sert plus qu'à relire les anciens comptes.
const PBKDF2_ITERATIONS = 20000;
const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(await pbkdf2(password, salt, PBKDF2_ITERATIONS))}`;
}

async function verifyPassword(password, stored) {
  if (stored.startsWith("pbkdf2$")) {
    const [, iterations, salt, expected] = stored.split("$");
    const a = await pbkdf2(password, fromB64(salt), Number(iterations));
    const b = fromB64(expected);
    let diff = a.length ^ b.length;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }
  if (stored.startsWith("sha256$")) return stored === `sha256$${await sha256(password)}`;
  if (/^\$2[aby]\$/.test(stored)) return bcrypt.compare(password, stored).catch(() => false);
  return false;
}

function checkPassword(value) {
  if (typeof value !== "string" || value.length < 8) throw new HttpError(400, "Le mot de passe doit contenir au moins 8 caractères.");
  if (new TextEncoder().encode(value).length > 72) throw new HttpError(400, "Le mot de passe est trop long (72 caractères maximum).");
  return value;
}

function formatUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isApproved: u.is_approved ?? true,
    bio: u.bio ?? null,
    avatarUrl: u.avatar_url ?? null,
    phone: u.phone ?? null,
    domain: u.domain ?? null,
    diplomas: u.diplomas ?? [],
    priorTrainings: u.prior_trainings ?? [],
    teachingPlan: u.teaching_plan ?? null,
    interests: u.interests ?? [],
    createdAt: iso(u.created_at),
  };
}

// Toutes les formations sont gratuites, quel que soit l'ancien prix en base.
const FREE = { isFree: true, price: "0", currency: "DZD" };

function formatCourse(c) {
  return {
    id: c.id,
    title: c.title,
    subtitle: c.subtitle ?? null,
    description: c.description,
    category: c.category,
    country: c.country ?? "dz",
    imageUrl: c.image_url ?? null,
    coachId: c.coach_id,
    coachName: c.coach_name,
    isPublished: c.is_published,
    enrollmentCount: Number(c.enrollment_count ?? 0),
    durationHours: c.duration_hours ?? null,
    level: c.level,
    ...FREE,
    language: c.language ?? "fr",
    tags: c.tags ?? [],
    learningObjectives: c.learning_objectives ?? [],
    requirements: c.requirements ?? [],
    targetAudience: c.target_audience ?? [],
    faq: c.faq ?? [],
    promoVideoUrl: c.promo_video_url ?? null,
    createdAt: iso(c.created_at),
    hasFinalExam: !!c.final_exam,
    isEnrolled: !!c.is_enrolled,
    isPurchased: !!c.is_enrolled,
    avgRating: c.avg_rating != null ? Number(c.avg_rating) : null,
    reviewCount: Number(c.review_count ?? 0),
  };
}

// Colonnes calculées communes. $1 = utilisateur connecté (0 si visiteur).
const COURSE_SELECT = `
  SELECT c.*, u.name AS coach_name,
         (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS enrollment_count,
         (SELECT ROUND(AVG(r.rating), 1)::text FROM course_reviews r WHERE r.course_id = c.id) AS avg_rating,
         (SELECT COUNT(*)::int FROM course_reviews r WHERE r.course_id = c.id) AS review_count,
         EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id = $1 AND e.course_id = c.id) AS is_enrolled
  FROM courses c
  JOIN users u ON c.coach_id = u.id`;

function formatLesson(l, withContent) {
  return {
    id: l.id,
    courseId: l.course_id,
    chapterId: l.chapter_id ?? null,
    title: l.title,
    description: l.description ?? null,
    order: l.order,
    durationMinutes: l.duration_minutes ?? null,
    type: l.type || "text",
    videoUrl: withContent ? l.video_url ?? null : null,
    pdfUrl: withContent ? l.pdf_url ?? null : null,
    quizData: withContent ? l.quiz_data ?? null : null,
  };
}

const formatChapter = (ch) => ({
  id: ch.id,
  courseId: ch.course_id,
  title: ch.title,
  description: ch.description ?? null,
  order: ch.order,
  createdAt: iso(ch.created_at),
});

const canManage = (user, course) => !!user && (user.role === "admin" || (user.role === "coach" && course.coach_id === user.id));

// Charge une formation et ce que l'utilisateur a le droit d'y voir.
async function loadCourse(request, courseId) {
  const user = await getAuthUser(request);
  const [course] = await queryNeon(`${COURSE_SELECT} WHERE c.id = $2 LIMIT 1;`, [user?.id ?? 0, courseId]);
  const manage = !!course && canManage(user, course);
  const access = manage || !!course?.is_enrolled;
  if (!course || (!course.is_published && !access)) throw new HttpError(404, "Formation introuvable");
  return { user, course, manage, access };
}

async function requireCourseManager(request, courseId) {
  await requireUser(request);
  const ctx = await loadCourse(request, courseId);
  if (!ctx.manage) throw new HttpError(403, "Accès refusé");
  return ctx;
}

async function requireLessonAccess(request, lessonId) {
  const user = await requireUser(request);
  const [lesson] = await queryNeon(
    `SELECT l.id, l.title, l.course_id, c.coach_id, c.title AS course_title,
            EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id = $1 AND e.course_id = c.id) AS is_enrolled
     FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = $2 LIMIT 1;`,
    [user.id, lessonId]
  );
  if (!lesson) throw new HttpError(404, "Leçon introuvable");
  if (!lesson.is_enrolled && !canManage(user, lesson)) throw new HttpError(403, "Inscrivez-vous à la formation pour accéder à cette leçon.");
  return { user, lesson };
}

async function requireCompletedCourse(user, courseId) {
  const [course] = await queryNeon(
    `SELECT c.*, u.name AS coach_name,
            EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id = $1 AND e.course_id = c.id) AS is_enrolled,
            (SELECT COUNT(*)::int FROM lessons l WHERE l.course_id = c.id) AS total_lessons,
            (SELECT COUNT(*)::int FROM progress p JOIN lessons l ON l.id = p.lesson_id
              WHERE p.user_id = $1 AND l.course_id = c.id AND p.is_completed = true) AS completed_lessons
     FROM courses c JOIN users u ON u.id = c.coach_id WHERE c.id = $2 LIMIT 1;`,
    [user.id, courseId]
  );
  if (!course) throw new HttpError(404, "Formation introuvable");
  if (!course.is_enrolled) throw new HttpError(403, "Vous n'êtes pas inscrit à cette formation.");
  if (!course.total_lessons || course.completed_lessons < course.total_lessons) {
    throw new HttpError(400, "Terminez toutes les leçons avant de continuer.");
  }
  return course;
}

const CERT_SELECT = `
  SELECT c.*, co.title AS course_title, cu.name AS live_coach_name, su.name AS live_student_name,
         t.primary_color, t.accent_color, t.logo_url, t.custom_title_text, t.signature_title, t.font_family, t.layout
  FROM certificates c
  LEFT JOIN courses co ON c.course_id = co.id
  LEFT JOIN users cu ON co.coach_id = cu.id
  LEFT JOIN users su ON c.user_id = su.id
  LEFT JOIN certificate_templates t ON t.id = c.template_id`;

function formatCertificate(c) {
  return {
    id: c.id,
    userId: c.user_id,
    courseId: c.course_id,
    certificateCode: c.certificate_code,
    issuedAt: iso(c.issued_at),
    studentName: c.student_name ?? c.live_student_name,
    courseName: c.course_name || c.course_title || "Formation",
    coachName: c.coach_name || c.live_coach_name || "Tamayyuz",
    examScore: c.exam_score ?? null,
    templateId: c.template_id ?? null,
    template: c.template_snapshot ?? {
      primaryColor: c.primary_color ?? "#0c3b2e",
      accentColor: c.accent_color ?? "#d4af37",
      logoUrl: c.logo_url ?? null,
      customTitleText: c.custom_title_text ?? "Certificat de réussite",
      signatureTitle: c.signature_title ?? "Direction Tamayyuz",
      fontFamily: c.font_family ?? "serif",
      layout: c.layout ?? "classic",
    },
  };
}

// Un seul certificat par apprenant et par formation.
async function issueCertificate(user, course, examScore) {
  const code = `ST-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}-${course.id}`;
  await queryNeon(
    `INSERT INTO certificates (user_id, course_id, certificate_code, issued_at, student_name, course_name, coach_name, exam_score, template_id)
     SELECT $1::int, $2::int, $3::text, NOW(), $4::text, $5::text, $6::text, $7::int,
            COALESCE($8::int, (SELECT id FROM certificate_templates ORDER BY is_default DESC, id ASC LIMIT 1))
     WHERE NOT EXISTS (SELECT 1 FROM certificates WHERE user_id = $1::int AND course_id = $2::int)
     ON CONFLICT DO NOTHING;`,
    [user.id, course.id, code, user.name, course.title, course.coach_name, examScore, course.certificate_template_id ?? null]
  );
  const [cert] = await queryNeon(`${CERT_SELECT} WHERE c.user_id = $1 AND c.course_id = $2 LIMIT 1;`, [user.id, course.id]);
  return formatCertificate(cert);
}

function toBase64(bytes) {
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function fromBase64(str) {
  if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(str);
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

// Le navigateur appelle l'API sur le même domaine. Pour l'ouvrir à un autre
// site, lister ses origines dans la variable ALLOWED_ORIGINS (séparées par des virgules).
function corsHeadersFor(request, url, env) {
  const origin = request.headers.get("Origin");
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  if (!origin || (origin !== url.origin && !allowed.includes(origin))) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Handle API routes
    if (url.pathname.startsWith("/api/")) {
      const corsHeaders = corsHeadersFor(request, url, env);

      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      // Une mise à jour qui ne touche aucune ligne renvoie undefined : c'est un 404.
      const jsonResponse = (data, status = 200, headers = {}) => data === undefined ? jsonResponse({ error: "Élément introuvable" }, 404) :
        new Response(JSON.stringify(data), {
          status,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            ...headers,
          },
        });
      const cacheFor = (seconds) => ({ "Cache-Control": `public, max-age=${seconds}` });

      try {
        configure(env);

        if (url.pathname === "/api/healthz") {
          return jsonResponse({ status: "ok" });
        }

        // Barrière unique : tout /api/admin/* exige un administrateur.
        if (url.pathname.startsWith("/api/admin/")) {
          const admin = await requireUser(request);
          if (admin.role !== "admin") return jsonResponse({ error: "Accès réservé aux administrateurs." }, 403);
        }

        // ==========================================
        // 2. AUTHENTICATION & USER MANAGEMENT
        // ==========================================

        // POST /api/auth/register
        if (url.pathname === "/api/auth/register" && request.method === "POST") {
          const body = await readJson(request);
          const name = text(body.name, 120);
          const email = normalizeEmail(body.email);
          const role = body.role ?? "student";
          if (!name || !isEmail(email)) return jsonResponse({ error: "Nom et adresse email valides requis." }, 400);
          if (role !== "student" && role !== "coach") return jsonResponse({ error: "Type de compte invalide." }, 400);
          checkPassword(body.password);

          if ((await countRecent(request, "REGISTER", 60)).byIp >= 30) return jsonResponse({ error: TOO_MANY }, 429);

          const existing = await queryNeon("SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1;", [email]);
          if (existing.length > 0) return jsonResponse({ error: "Cet email est déjà enregistré." }, 400);

          // La vérification d'un diplôme appartient à l'administration, jamais au candidat.
          const diplomas = list(body.diplomas, 20)
            .map((d) => {
              const documentUrl = safeUrl(d?.documentUrl);
              const name = text(d?.name, 200);
              if (!name && !documentUrl) return null;
              return { name: name || "شهادة مرفقة / Diplôme joint", documentUrl, verified: false };
            })
            .filter(Boolean);

          const [user] = await queryNeon(
            `INSERT INTO users (name, email, password_hash, role, is_approved, phone, domain, diplomas, prior_trainings, teaching_plan, interests, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
             RETURNING *;`,
            [
              name, email, await hashPassword(body.password), role, role === "student",
              text(body.phone, 40), text(body.domain, 120), JSON.stringify(diplomas),
              JSON.stringify(list(body.priorTrainings)), text(body.teachingPlan, 5000), JSON.stringify(list(body.interests)),
            ]
          );

          await audit(request, user.id, "REGISTER", "user", user.id, { role, email });
          if (role === "coach") {
            await queryNeon(
              `INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
               SELECT id, 'Nouveau formateur à valider · مدرب جديد', $1, 'warning', '/admin/coaches', false, NOW() FROM users WHERE role = 'admin';`,
              [`${name} — ${email}`]
            );
          }
          return jsonResponse({ user: formatUser(user), token: await createJWT(user) }, 201);
        }

        // POST /api/auth/login
        if (url.pathname === "/api/auth/login" && request.method === "POST") {
          const { email: rawEmail, password } = await readJson(request);
          const email = normalizeEmail(rawEmail);
          if (!email || typeof password !== "string" || !password) return jsonResponse({ error: "Email et mot de passe requis." }, 400);

          const failures = await countRecent(request, "LOGIN_FAILED", 15, email);
          if (failures.byBoth >= 6 || failures.byIp >= 40 || failures.byEmail >= 40) return jsonResponse({ error: TOO_MANY }, 429);

          const [user] = await queryNeon("SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1;", [email]);
          const storedHash = user?.password_hash || "";
          const isValid = await verifyPassword(password, storedHash);

          if (!isValid) {
            await audit(request, user?.id ?? null, "LOGIN_FAILED", "user", user?.id ?? null, { email });
            return jsonResponse({ error: "Email ou mot de passe incorrect." }, 401);
          }

          // Les anciens formats sont convertis à la première connexion réussie.
          if (!storedHash.startsWith("pbkdf2$")) {
            await queryNeon("UPDATE users SET password_hash = $1 WHERE id = $2;", [await hashPassword(password), user.id]);
          }
          await audit(request, user.id, "LOGIN", "user", user.id, { email, role: user.role });
          return jsonResponse({ user: formatUser(user), token: await createJWT(user) });
        }

        // POST /api/auth/forgot-password
        // Aucun service d'email n'est configuré : la demande est transmise à
        // l'administration, qui remet un mot de passe provisoire.
        if (url.pathname === "/api/auth/forgot-password" && request.method === "POST") {
          const email = normalizeEmail((await readJson(request)).email);
          if (!isEmail(email)) return jsonResponse({ error: "Adresse email invalide." }, 400);
          const recent = await countRecent(request, "REQUEST_PASSWORD_RESET", 60, email);
          if (recent.byIp >= 10) return jsonResponse({ error: TOO_MANY }, 429);

          if (recent.byEmail === 0) {
            const [user] = await queryNeon("SELECT id, name FROM users WHERE LOWER(email) = $1 LIMIT 1;", [email]);
            if (user) {
              await queryNeon(
                `INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
                 SELECT id, 'Mot de passe oublié · كلمة مرور منسية', $1, 'warning', '/admin/users', false, NOW() FROM users WHERE role = 'admin';`,
                [`${user.name} — ${email}`]
              );
            }
          }
          await audit(request, null, "REQUEST_PASSWORD_RESET", "user", null, { email });
          return jsonResponse({ message: "Si ce compte existe, l'administration a reçu votre demande et vous transmettra un mot de passe provisoire." });
        }

        // GET /api/auth/me & GET /api/users/profile
        if ((url.pathname === "/api/auth/me" || url.pathname === "/api/users/profile") && request.method === "GET") {
          return jsonResponse(formatUser(await requireUser(request)));
        }

        // POST /api/auth/logout
        if (url.pathname === "/api/auth/logout" && request.method === "POST") {
          return jsonResponse({ success: true, message: "Déconnecté avec succès" });
        }

        // POST /api/users/password (changer son propre mot de passe)
        if (url.pathname === "/api/users/password" && request.method === "POST") {
          const user = await requireUser(request);
          const { currentPassword, newPassword } = await readJson(request);
          checkPassword(newPassword);
          if ((await countRecent(request, "PASSWORD_CHANGE_FAILED", 15, user.email)).byEmail >= 6) return jsonResponse({ error: TOO_MANY }, 429);
          const ok = await verifyPassword(String(currentPassword ?? ""), user.password_hash || "");
          if (!ok) {
            await audit(request, user.id, "PASSWORD_CHANGE_FAILED", "user", user.id, { email: user.email });
            return jsonResponse({ error: "Mot de passe actuel incorrect." }, 400);
          }
          const [updated] = await queryNeon(
            "UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2 RETURNING *;",
            [await hashPassword(newPassword), user.id]
          );
          await audit(request, user.id, "PASSWORD_CHANGED", "user", user.id);
          return jsonResponse({ message: "Mot de passe modifié.", token: await createJWT(updated) });
        }

        // PUT /api/users/profile & PATCH /api/users/profile
        if (url.pathname === "/api/users/profile" && (request.method === "PUT" || request.method === "PATCH")) {
          const user = await requireUser(request);
          const body = await readJson(request);
          // Un diplôme déjà vérifié le reste seulement si son nom et son document n'ont pas changé.
          const known = new Set((user.diplomas ?? []).filter((d) => d.verified).map((d) => `${d.name}|${d.documentUrl ?? ""}`));
          const diplomas = body.diplomas === undefined ? null : JSON.stringify(
            list(body.diplomas, 20)
              .map((d) => {
                const documentUrl = safeUrl(d?.documentUrl);
                const name = text(d?.name, 200);
                if (!name && !documentUrl) return null;
                return { name: name || "شهادة مرفقة / Diplôme joint", documentUrl };
              })
              .filter(Boolean)
              .map((d) => ({ ...d, verified: known.has(`${d.name}|${d.documentUrl ?? ""}`) }))
          );
          const [updated] = await queryNeon(
            `UPDATE users
             SET name = COALESCE($1, name),
                 bio = CASE WHEN $2::boolean THEN $3 ELSE bio END,
                 phone = CASE WHEN $4::boolean THEN $5 ELSE phone END,
                 avatar_url = CASE WHEN $6::boolean THEN $7 ELSE avatar_url END,
                 domain = CASE WHEN $8::boolean THEN $9 ELSE domain END,
                 interests = COALESCE($10, interests),
                 diplomas = COALESCE($11, diplomas),
                 prior_trainings = COALESCE($12, prior_trainings),
                 teaching_plan = CASE WHEN $13::boolean THEN $14 ELSE teaching_plan END
             WHERE id = $15
             RETURNING *;`,
            [
              text(body.name, 120),
              body.bio !== undefined, text(body.bio, 5000),
              body.phone !== undefined, text(body.phone, 40),
              body.avatarUrl !== undefined, safeUrl(body.avatarUrl),
              body.domain !== undefined, text(body.domain, 120),
              body.interests ? JSON.stringify(list(body.interests)) : null,
              diplomas,
              body.priorTrainings ? JSON.stringify(list(body.priorTrainings)) : null,
              body.teachingPlan !== undefined, text(body.teachingPlan, 5000),
              user.id,
            ]
          );
          return jsonResponse(formatUser(updated));
        }

        // ==========================================
        // 3. COURSES & MARKETPLACE
        // ==========================================

        // GET /api/courses & GET /api/marketplace
        if ((url.pathname === "/api/courses" || url.pathname === "/api/marketplace") && request.method === "GET") {
          const authUser = await getAuthUser(request);
          const country = url.searchParams.get("country");
          const category = url.searchParams.get("category");
          const level = url.searchParams.get("level");
          const search = text(url.searchParams.get("search"), 100);
          const params = [authUser?.id ?? 0];
          let sql = `${COURSE_SELECT} WHERE c.is_published = true`;

          if (country && country !== "all" && country !== "other") {
            params.push(country.toLowerCase());
            sql += ` AND (LOWER(c.country) = $${params.length} OR c.country = 'all')`;
          }
          if (category && category !== "all") {
            params.push(category);
            sql += ` AND c.category = $${params.length}`;
          }
          if (["beginner", "intermediate", "advanced"].includes(level)) {
            params.push(level);
            sql += ` AND c.level::text = $${params.length}`;
          }
          if (search) {
            params.push(`%${search}%`, `%${search.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}%`);
            sql += ` AND (
              c.title ILIKE $${params.length - 1} OR c.description ILIKE $${params.length - 1} OR c.category ILIKE $${params.length - 1} OR u.name ILIKE $${params.length - 1}
              OR TRANSLATE(LOWER(c.title || ' ' || COALESCE(c.description, '') || ' ' || c.category || ' ' || u.name), 'éèêëàâäîïôöùûüç', 'eeeeaaaiioouuuc') LIKE $${params.length}
            )`;
          }
          const sort = url.searchParams.get("sort") || url.searchParams.get("sortBy");
          sql += sort === "popular" ? " ORDER BY enrollment_count DESC, c.id DESC;" : " ORDER BY c.created_at DESC, c.id DESC;";

          return jsonResponse((await queryNeon(sql, params)).map(formatCourse));
        }

        // GET /api/courses/categories
        if (url.pathname === "/api/courses/categories" && request.method === "GET") {
          const rows = await queryNeon(`
            SELECT DISTINCT name FROM (
              SELECT name FROM categories
              UNION
              SELECT category as name FROM courses WHERE is_published = true
            ) t WHERE name IS NOT NULL AND TRIM(name) != '' ORDER BY name ASC;
          `);
          return jsonResponse(rows.map((r) => r.name), 200, cacheFor(120));
        }

        // GET /api/courses/recommended
        if (url.pathname === "/api/courses/recommended" && request.method === "GET") {
          const authUser = await getAuthUser(request);
          const courses = await queryNeon(`${COURSE_SELECT} WHERE c.is_published = true ORDER BY c.id DESC LIMIT 4;`, [authUser?.id ?? 0]);
          return jsonResponse(courses.map(formatCourse));
        }

        // ==========================================
        // 3.1 PUBLIC COACHES & EXPERTS
        // ==========================================

        // GET /api/coaches et /api/coaches/:id : email et téléphone restent privés.
        const publicCoachMatch = url.pathname.match(/^\/api\/coaches(?:\/(\d+))?$/);
        if (publicCoachMatch && request.method === "GET") {
          const coachId = publicCoachMatch[1] ? parseInt(publicCoachMatch[1]) : null;
          const domain = url.searchParams.get("domain");
          const search = text(url.searchParams.get("search"), 100);
          const params = [];
          let sql = `
            SELECT u.id, u.name, u.domain, u.bio, u.avatar_url, u.created_at,
                   (SELECT COUNT(*)::int FROM courses c WHERE c.coach_id = u.id AND c.is_published = true) AS courses_count,
                   (SELECT COUNT(DISTINCT e.user_id)::int FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE c.coach_id = u.id AND c.is_published = true) AS students_count,
                   (SELECT ROUND(AVG(r.rating), 1)::text FROM course_reviews r JOIN courses c ON c.id = r.course_id WHERE c.coach_id = u.id) AS rating
            FROM users u
            WHERE u.role = 'coach' AND u.is_approved = true`;
          if (coachId) {
            params.push(coachId);
            sql += ` AND u.id = $${params.length}`;
          }
          if (domain && domain !== "all") {
            params.push(domain);
            sql += ` AND u.domain ILIKE $${params.length}`;
          }
          if (search) {
            params.push(`%${search}%`);
            sql += ` AND (u.name ILIKE $${params.length} OR u.bio ILIKE $${params.length} OR u.domain ILIKE $${params.length})`;
          }
          const rows = await queryNeon(`${sql} ORDER BY courses_count DESC, u.id ASC;`, params);
          const coaches = rows.map((r) => ({
            id: r.id,
            name: r.name,
            domain: r.domain || null,
            bio: r.bio || null,
            avatarUrl: r.avatar_url || null,
            coursesCount: r.courses_count,
            studentsCount: r.students_count,
            rating: r.rating ?? null,
            createdAt: r.created_at,
          }));
          if (!coachId) return jsonResponse(coaches, 200, cacheFor(60));
          if (coaches.length === 0) return jsonResponse({ error: "Formateur introuvable" }, 404);
          const courses = await queryNeon(`${COURSE_SELECT} WHERE c.coach_id = $2 AND c.is_published = true ORDER BY c.created_at DESC;`, [0, coachId]);
          return jsonResponse({ ...coaches[0], courses: courses.map(formatCourse) });
        }

        // ==========================================
        // 3.2 DIGITAL BOOKS & ACADEMIC LIBRARY
        // ==========================================

        // GET /api/books
        if (url.pathname === "/api/books" && request.method === "GET") {
          const category = url.searchParams.get("category");
          const search = text(url.searchParams.get("search"), 100);
          const country = url.searchParams.get("country");
          let sql = "SELECT * FROM books WHERE 1=1";
          const params = [];
          if (category && category !== "all") {
            params.push(category);
            sql += ` AND category = $${params.length}`;
          }
          if (country && country !== "all" && country !== "other") {
            params.push(country.toLowerCase());
            sql += ` AND (LOWER(country) = $${params.length} OR country = 'all')`;
          }
          if (search) {
            params.push(`%${search}%`);
            sql += ` AND (title ILIKE $${params.length} OR title_ar ILIKE $${params.length} OR author ILIKE $${params.length} OR description ILIKE $${params.length})`;
          }
          const books = await queryNeon(`${sql} ORDER BY download_count DESC, id ASC;`, params);
          return jsonResponse(books.map((b) => ({
            id: b.id,
            title: b.title,
            titleAr: b.title_ar,
            author: b.author,
            authorAr: b.author_ar,
            category: b.category,
            description: b.description,
            descriptionAr: b.description_ar,
            coverUrl: b.cover_url,
            pdfUrl: b.pdf_url,
            pagesCount: b.pages_count,
            fileSizeMb: b.file_size_mb,
            isFree: true,
            price: "0",
            downloadCount: b.download_count,
            country: b.country,
          })));
        }

        // POST /api/books/:id/download
        const bookDownloadMatch = url.pathname.match(/^\/api\/books\/(\d+)\/download$/);
        if (bookDownloadMatch && request.method === "POST") {
          const updated = await queryNeon(
            "UPDATE books SET download_count = COALESCE(download_count, 0) + 1 WHERE id = $1 RETURNING download_count, pdf_url;",
            [parseInt(bookDownloadMatch[1])]
          );
          if (updated.length === 0) return jsonResponse({ error: "Livre introuvable" }, 404);
          return jsonResponse({ success: true, downloadCount: updated[0].download_count, pdfUrl: updated[0].pdf_url });
        }

        // ==========================================
        // 3.3 COACH COURSES & MANAGEMENT
        // ==========================================

        // GET /api/courses/my or /api/coach/courses (Coach's own courses)
        if ((url.pathname === "/api/courses/my" || url.pathname === "/api/coach/courses") && request.method === "GET") {
          const user = await requireUser(request);
          const courses = await queryNeon(`${COURSE_SELECT} WHERE c.coach_id = $1 ORDER BY c.created_at DESC;`, [user.id]);
          return jsonResponse(courses.map(formatCourse));
        }

        // POST /api/courses (Create course by coach or admin)
        if (url.pathname === "/api/courses" && request.method === "POST") {
          const user = await requireUser(request);
          if (user.role !== "coach" && user.role !== "admin") return jsonResponse({ error: "Compte formateur requis." }, 403);
          if (user.role === "coach" && !user.is_approved) return jsonResponse({ error: "Votre compte formateur est en attente d'approbation." }, 403);

          const body = await readJson(request);
          const title = text(body.title, 200);
          const description = text(body.description, 20000);
          const category = text(body.category, 120);
          if (!title || !description || !category) return jsonResponse({ error: "Titre, description et catégorie requis." }, 400);

          const [c] = await queryNeon(`
            INSERT INTO courses (
              title, subtitle, description, category, level, price, is_free, currency,
              image_url, duration_hours, tags, learning_objectives, requirements, target_audience,
              coach_id, is_published, certificate_template_id, final_exam, language,
              faq, promo_video_url, country, created_at, updated_at
            ) VALUES (
              $1, $2, $3, $4, $5, 0, true, 'DZD',
              $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb,
              $12, $19, $13, $14::jsonb, $15,
              $16::jsonb, $17, $18, NOW(), NOW()
            ) RETURNING *;
          `, [
            title, text(body.subtitle, 300), description, category, body.level || "beginner",
            safeUrl(body.imageUrl), body.durationHours || null,
            JSON.stringify(list(body.tags)), JSON.stringify(list(body.learningObjectives)),
            JSON.stringify(list(body.requirements)), JSON.stringify(list(body.targetAudience)),
            user.id, body.certificateTemplateId || null, body.finalExam ? JSON.stringify(body.finalExam) : null,
            text(body.language, 10) || "fr", JSON.stringify(list(body.faq)), safeUrl(body.promoVideoUrl), text(body.country, 10) || "dz",
            true, // publication automatique : admins et formatrices approuvées
          ]);
          if (user.role === "coach") {
            await queryNeon(
              `INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
               SELECT id, 'Nouvelle formation publiée · دورة جديدة', $1, 'info', '/admin/courses', false, NOW() FROM users WHERE role = 'admin';`,
              [`${user.name} : ${title}`]
            );
          }
          await audit(request, user.id, "CREATE_COURSE", "course", c.id, { title });
          return jsonResponse({ ...formatCourse({ ...c, coach_name: user.name }), finalExam: c.final_exam ?? null }, 201);
        }

        // PATCH / PUT / DELETE /api/courses/:id
        const courseItemMatch = url.pathname.match(/^\/api\/courses\/(\d+)$/);
        if (courseItemMatch && (request.method === "PATCH" || request.method === "PUT")) {
          const courseId = parseInt(courseItemMatch[1]);
          const { user, course } = await requireCourseManager(request, courseId);
          const body = await readJson(request);
          // La formatrice approuvée publie ses cours elle-même ; l'admin peut toujours les retirer.
          const publish = typeof body.isPublished === "boolean" && (user.role === "admin" || user.is_approved || body.isPublished === false) ? body.isPublished : null;
          const [c] = await queryNeon(`
            UPDATE courses
            SET title = COALESCE($1, title),
                subtitle = COALESCE($2, subtitle),
                description = COALESCE($3, description),
                category = COALESCE($4, category),
                level = COALESCE($5, level),
                price = 0,
                is_free = true,
                image_url = COALESCE($6, image_url),
                duration_hours = COALESCE($7, duration_hours),
                certificate_template_id = COALESCE($8, certificate_template_id),
                final_exam = CASE WHEN $9::boolean THEN $10::json ELSE final_exam END,
                tags = COALESCE($11::json, tags),
                learning_objectives = COALESCE($12::json, learning_objectives),
                requirements = COALESCE($13::json, requirements),
                target_audience = COALESCE($14::json, target_audience),
                language = COALESCE($15, language),
                faq = COALESCE($16, faq::text)::json,
                promo_video_url = CASE WHEN $17::boolean THEN $18 ELSE promo_video_url END,
                country = COALESCE($19, country),
                is_published = COALESCE($20, is_published),
                updated_at = NOW()
            WHERE id = $21 RETURNING *;
          `, [
            text(body.title, 200), text(body.subtitle, 300), text(body.description, 20000), text(body.category, 120), body.level || null,
            safeUrl(body.imageUrl), body.durationHours || null, body.certificateTemplateId || null,
            body.finalExam !== undefined, body.finalExam ? JSON.stringify(body.finalExam) : null,
            body.tags ? JSON.stringify(list(body.tags)) : null,
            body.learningObjectives ? JSON.stringify(list(body.learningObjectives)) : null,
            body.requirements ? JSON.stringify(list(body.requirements)) : null,
            body.targetAudience ? JSON.stringify(list(body.targetAudience)) : null,
            text(body.language, 10), body.faq ? JSON.stringify(list(body.faq)) : null,
            body.promoVideoUrl !== undefined, safeUrl(body.promoVideoUrl), text(body.country, 10),
            publish, courseId,
          ]);
          return jsonResponse({
            ...formatCourse({ ...course, ...c }),
            certificateTemplateId: c.certificate_template_id ?? null,
            finalExam: c.final_exam ?? null,
          });
        }

        if (courseItemMatch && request.method === "DELETE") {
          const courseId = parseInt(courseItemMatch[1]);
          const { user, course } = await requireCourseManager(request, courseId);
          await queryNeon("DELETE FROM courses WHERE id = $1;", [courseId]);
          await audit(request, user.id, "DELETE_COURSE", "course", courseId, { title: course.title });
          return jsonResponse({ success: true, message: "Formation supprimée" });
        }

        // GET /api/coach/courses/:id/students
        const coachStudentsMatch = url.pathname.match(/^\/api\/coach\/courses\/(\d+)\/students$/);
        if (coachStudentsMatch && request.method === "GET") {
          const courseId = parseInt(coachStudentsMatch[1]);
          await requireCourseManager(request, courseId);
          const students = await queryNeon(`
            SELECT u.id, u.name, u.email, u.avatar_url AS "avatarUrl", e.enrolled_at AS "enrolledAt",
                   (SELECT COUNT(*)::int FROM progress p JOIN lessons l ON l.id = p.lesson_id
                     WHERE p.user_id = u.id AND l.course_id = $1 AND p.is_completed = true) AS "completedLessons",
                   (SELECT COUNT(*)::int FROM lessons WHERE course_id = $1) AS "totalLessons"
            FROM enrollments e
            JOIN users u ON e.user_id = u.id
            WHERE e.course_id = $1
            ORDER BY e.enrolled_at DESC;
          `, [courseId]);
          return jsonResponse(students.map((s) => ({
            ...s,
            progressPercent: s.totalLessons > 0 ? Math.min(100, Math.round((s.completedLessons / s.totalLessons) * 100)) : 0,
            isCompleted: s.totalLessons > 0 && s.completedLessons >= s.totalLessons,
            enrolledAt: iso(s.enrolledAt),
          })));
        }

        // GET /api/coach/announcements
        if (url.pathname === "/api/coach/announcements" && request.method === "GET") {
          const user = await requireUser(request);
          const own = await queryNeon("SELECT * FROM announcements WHERE author_id = $1 ORDER BY created_at DESC;", [user.id]);
          return jsonResponse(own.map((a) => ({
            id: a.id, title: a.title, content: a.content, type: a.type, imageUrl: a.image_url ?? null,
            isPublished: !!a.is_published, isApproved: !!a.is_approved, isPinned: !!a.is_pinned,
            createdAt: iso(a.created_at), expiresAt: a.expires_at ? iso(a.expires_at) : null,
          })));
        }

        // GET /api/courses/:id or GET /api/marketplace/:id
        // Le contenu des leçons n'est envoyé qu'aux inscrits, au formateur et aux admins.
        const courseDetailMatch = url.pathname.match(/^\/api\/(?:courses|marketplace)\/(\d+)$/);
        if (courseDetailMatch && request.method === "GET") {
          const courseId = parseInt(courseDetailMatch[1]);
          const { course, manage, access } = await loadCourse(request, courseId);
          const [chapters, lessons] = await Promise.all([
            queryNeon('SELECT * FROM chapters WHERE course_id = $1 ORDER BY "order", id;', [courseId]),
            queryNeon('SELECT * FROM lessons WHERE course_id = $1 ORDER BY "order", id;', [courseId]),
          ]);
          // Aperçu gratuit : la première leçon (hors quiz) d'un cours publié est lisible sans inscription.
          const chapterRank = new Map(chapters.map((ch, i) => [ch.id, i]));
          const rank = (l) => chapterRank.get(l.chapter_id) ?? chapters.length;
          const preview = course.is_published
            ? [...lessons].sort((a, b) => rank(a) - rank(b) || a.order - b.order || a.id - b.id)
                .find((l) => l.type !== "quiz" && (l.video_url || l.pdf_url || (l.type === "text" && l.description)))
            : null;
          const [coach] = await queryNeon(
            `SELECT name, bio, avatar_url, domain,
                    (SELECT COUNT(*)::int FROM courses c WHERE c.coach_id = u.id AND c.is_published = true) AS courses_count
             FROM users u WHERE u.id = $1;`,
            [course.coach_id]
          );
          return jsonResponse({
            ...formatCourse(course),
            certificateTemplateId: course.certificate_template_id ?? null,
            finalExam: manage ? course.final_exam ?? null : null,
            lessonCount: lessons.length,
            chapters: chapters.map(formatChapter),
            lessons: lessons.map((l) => ({ ...formatLesson(l, access || l.id === preview?.id), isPreview: l.id === preview?.id })),
            coach: coach
              ? { name: coach.name, bio: coach.bio ?? null, avatarUrl: coach.avatar_url ?? null, domain: coach.domain ?? null, coursesCount: coach.courses_count }
              : null,
          });
        }

        // Chapters & Lessons Full Management
        const chaptersBaseMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/chapters$/);
        const chapterItemMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/chapters\/(\d+)$/);
        const lessonsBaseMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/lessons$/);
        const lessonItemMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/lessons\/(\d+)(\/chapter)?$/);
        const isWrite = request.method !== "GET";
        const contentMatch = chaptersBaseMatch || chapterItemMatch || lessonsBaseMatch || lessonItemMatch;
        if (contentMatch && isWrite) await requireCourseManager(request, parseInt(contentMatch[1]));

        const chapterInCourse = async (chapterId, courseId) => {
          if (!chapterId) return null;
          const [ch] = await queryNeon("SELECT id FROM chapters WHERE id = $1 AND course_id = $2 LIMIT 1;", [chapterId, courseId]);
          if (!ch) throw new HttpError(400, "Chapitre introuvable dans cette formation.");
          return ch.id;
        };

        // GET /api/courses/:id/chapters (with nested lessons and unassigned group)
        if (chaptersBaseMatch && request.method === "GET") {
          const courseId = parseInt(chaptersBaseMatch[1]);
          const { access } = await loadCourse(request, courseId);
          const [chapters, lessons] = await Promise.all([
            queryNeon('SELECT * FROM chapters WHERE course_id = $1 ORDER BY "order" ASC, id ASC;', [courseId]),
            queryNeon('SELECT * FROM lessons WHERE course_id = $1 ORDER BY "order" ASC, id ASC;', [courseId]),
          ]);
          const formatted = chapters.map((ch) => ({
            ...formatChapter(ch),
            lessons: lessons.filter((l) => l.chapter_id === ch.id).map((l) => formatLesson(l, access)),
          }));
          const unassigned = lessons.filter((l) => !l.chapter_id);
          if (unassigned.length > 0) {
            formatted.push({
              id: 0, courseId, title: "Leçons non assignées", description: null, order: 9999,
              createdAt: new Date().toISOString(), lessons: unassigned.map((l) => formatLesson(l, access)),
            });
          }
          return jsonResponse(formatted);
        }

        // POST /api/courses/:id/chapters
        if (chaptersBaseMatch && request.method === "POST") {
          const body = await readJson(request);
          const [ch] = await queryNeon(
            `INSERT INTO chapters (course_id, title, description, "order", created_at) VALUES ($1, $2, $3, $4, NOW()) RETURNING *;`,
            [parseInt(chaptersBaseMatch[1]), text(body.title, 200) || "Nouveau chapitre", text(body.description, 5000), body.order || 1]
          );
          return jsonResponse({ ...formatChapter(ch), lessons: [] }, 201);
        }

        // PATCH /api/courses/:id/chapters/:chapterId
        if (chapterItemMatch && (request.method === "PATCH" || request.method === "PUT")) {
          const body = await readJson(request);
          const [ch] = await queryNeon(
            `UPDATE chapters SET title = COALESCE($1, title), description = COALESCE($2, description), "order" = COALESCE($3, "order")
             WHERE id = $4 AND course_id = $5 RETURNING *;`,
            [text(body.title, 200), text(body.description, 5000), body.order || null, parseInt(chapterItemMatch[2]), parseInt(chapterItemMatch[1])]
          );
          if (!ch) return jsonResponse({ error: "Chapitre introuvable" }, 404);
          return jsonResponse(formatChapter(ch));
        }

        // DELETE /api/courses/:id/chapters/:chapterId
        if (chapterItemMatch && request.method === "DELETE") {
          const ids = [parseInt(chapterItemMatch[2]), parseInt(chapterItemMatch[1])];
          await queryNeon("UPDATE lessons SET chapter_id = NULL WHERE chapter_id = $1 AND course_id = $2;", ids);
          await queryNeon("DELETE FROM chapters WHERE id = $1 AND course_id = $2;", ids);
          return jsonResponse({ success: true, message: "Chapitre supprimé avec succès." });
        }

        // GET /api/courses/:id/lessons
        if (lessonsBaseMatch && request.method === "GET") {
          const courseId = parseInt(lessonsBaseMatch[1]);
          const { access } = await loadCourse(request, courseId);
          const lessons = await queryNeon('SELECT * FROM lessons WHERE course_id = $1 ORDER BY "order" ASC, id ASC;', [courseId]);
          return jsonResponse(lessons.map((l) => formatLesson(l, access)));
        }

        // POST /api/courses/:id/lessons
        if (lessonsBaseMatch && request.method === "POST") {
          const courseId = parseInt(lessonsBaseMatch[1]);
          const body = await readJson(request);
          const [l] = await queryNeon(`
            INSERT INTO lessons (
              course_id, chapter_id, title, description, "order", duration_minutes, type, video_url, pdf_url, quiz_data, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW()) RETURNING *;
          `, [
            courseId, await chapterInCourse(body.chapterId, courseId), text(body.title, 200) || "Nouvelle leçon",
            text(body.description, 50000), body.order || 1, body.durationMinutes || null, body.type || "text",
            safeUrl(body.videoUrl), safeUrl(body.pdfUrl), body.quizData ? JSON.stringify(body.quizData) : null,
          ]);
          return jsonResponse(formatLesson(l, true), 201);
        }

        // PATCH /api/courses/:id/lessons/:lessonId (et .../chapter)
        if (lessonItemMatch && (request.method === "PATCH" || request.method === "PUT")) {
          const courseId = parseInt(lessonItemMatch[1]);
          const body = await readJson(request);
          const [l] = await queryNeon(`
            UPDATE lessons
            SET title = COALESCE($1, title),
                description = COALESCE($2, description),
                chapter_id = CASE WHEN $3::boolean THEN $4::int ELSE chapter_id END,
                "order" = COALESCE($5, "order"),
                duration_minutes = COALESCE($6, duration_minutes),
                type = COALESCE($7, type),
                video_url = CASE WHEN $14::boolean THEN $8 ELSE video_url END,
                pdf_url = CASE WHEN $15::boolean THEN $9 ELSE pdf_url END,
                quiz_data = CASE WHEN $10::boolean THEN $11::json ELSE quiz_data END
            WHERE id = $12 AND course_id = $13 RETURNING *;
          `, [
            text(body.title, 200), text(body.description, 50000), body.chapterId !== undefined, await chapterInCourse(body.chapterId, courseId),
            body.order || null, body.durationMinutes ?? null, body.type || null, safeUrl(body.videoUrl), safeUrl(body.pdfUrl),
            body.quizData !== undefined, body.quizData ? JSON.stringify(body.quizData) : null, parseInt(lessonItemMatch[2]), courseId,
            body.videoUrl !== undefined, body.pdfUrl !== undefined,
          ]);
          if (!l) return jsonResponse({ error: "Leçon introuvable" }, 404);
          return jsonResponse(formatLesson(l, true));
        }

        // DELETE /api/courses/:id/lessons/:lessonId
        if (lessonItemMatch && !lessonItemMatch[3] && request.method === "DELETE") {
          await queryNeon("DELETE FROM lessons WHERE id = $1 AND course_id = $2;", [parseInt(lessonItemMatch[2]), parseInt(lessonItemMatch[1])]);
          return jsonResponse({ success: true, message: "Leçon supprimée avec succès." });
        }

        // GET & POST /api/courses/:id/reviews
        const reviewMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/reviews$/);
        if (reviewMatch && request.method === "GET") {
          const reviews = await queryNeon(
            `SELECT r.*, u.name AS user_name, u.avatar_url AS user_avatar FROM course_reviews r JOIN users u ON r.user_id = u.id
             WHERE r.course_id = $1 ORDER BY r.created_at DESC LIMIT 100;`,
            [parseInt(reviewMatch[1])]
          );
          return jsonResponse({
            reviews: reviews.map((r) => ({
              id: r.id,
              courseId: r.course_id,
              userId: r.user_id,
              userName: r.user_name,
              userAvatar: r.user_avatar ?? null,
              rating: r.rating,
              comment: r.comment,
              createdAt: iso(r.created_at),
            })),
            stats: {
              averageRating: reviews.length > 0 ? (reviews.reduce((a, b) => a + b.rating, 0) / reviews.length).toFixed(1) : null,
              totalReviews: reviews.length,
            },
          });
        }
        if (reviewMatch && request.method === "POST") {
          const courseId = parseInt(reviewMatch[1]);
          const user = await requireUser(request);
          const { course } = await loadCourse(request, courseId);
          const body = await readJson(request);
          const rating = Number(body.rating);
          const comment = text(body.comment, 2000);
          if (!Number.isInteger(rating) || rating < 1 || rating > 5) return jsonResponse({ error: "La note doit être comprise entre 1 et 5." }, 400);
          if (!comment || comment.length < 5) return jsonResponse({ error: "Le commentaire doit contenir au moins 5 caractères." }, 400);
          if (!course.is_enrolled) return jsonResponse({ error: "Inscrivez-vous à la formation pour laisser un avis." }, 403);

          let [review] = await queryNeon(
            "UPDATE course_reviews SET rating = $1, comment = $2, updated_at = NOW() WHERE course_id = $3 AND user_id = $4 RETURNING *;",
            [rating, comment, courseId, user.id]
          );
          if (!review) {
            [review] = await queryNeon(
              "INSERT INTO course_reviews (course_id, user_id, rating, comment, created_at, updated_at) VALUES ($1, $2, $3, $4, NOW(), NOW()) RETURNING *;",
              [courseId, user.id, rating, comment]
            );
            await notify(course.coach_id, "Nouvel avis · تقييم جديد", `${user.name} — « ${course.title} » : ${rating}/5`, "info", `/course/${courseId}`);
          }
          return jsonResponse({
            review: { id: review.id, courseId, userId: user.id, userName: user.name, rating, comment, createdAt: iso(review.created_at) },
          }, 201);
        }

        // GET & POST /api/lessons/:id/comments
        const commentsMatch = url.pathname.match(/^\/api\/lessons\/(\d+)\/comments$/);
        if (commentsMatch && request.method === "GET") {
          const { lesson } = await requireLessonAccess(request, parseInt(commentsMatch[1]));
          const rows = await queryNeon(
            `SELECT lc.id, lc.lesson_id AS "lessonId", lc.user_id AS "userId", lc.parent_id AS "parentId", lc.content, lc.created_at AS "createdAt",
                    u.name AS "userName", u.avatar_url AS "userAvatar", u.role AS "userRole"
             FROM lesson_comments lc JOIN users u ON u.id = lc.user_id
             WHERE lc.lesson_id = $1 ORDER BY lc.created_at ASC;`,
            [lesson.id]
          );
          const byId = new Map(rows.map((r) => [r.id, { ...r, createdAt: iso(r.createdAt), replies: [] }]));
          const roots = [];
          for (const item of byId.values()) (byId.get(item.parentId)?.replies ?? roots).push(item);
          return jsonResponse({ comments: roots.reverse(), totalCount: rows.length });
        }
        if (commentsMatch && request.method === "POST") {
          const { user, lesson } = await requireLessonAccess(request, parseInt(commentsMatch[1]));
          const body = await readJson(request);
          const content = text(body.content, 3000);
          if (!content || content.length < 2) return jsonResponse({ error: "Le message ne peut pas être vide." }, 400);
          const parentId = body.parentId ? parseInt(body.parentId) : null;
          let parent = null;
          if (parentId) {
            [parent] = await queryNeon("SELECT id, user_id FROM lesson_comments WHERE id = $1 AND lesson_id = $2 LIMIT 1;", [parentId, lesson.id]);
            if (!parent) return jsonResponse({ error: "Message d'origine introuvable." }, 404);
          }
          const [comment] = await queryNeon(
            "INSERT INTO lesson_comments (lesson_id, user_id, parent_id, content, created_at, updated_at) VALUES ($1, $2, $3, $4, NOW(), NOW()) RETURNING *;",
            [lesson.id, user.id, parentId, content]
          );
          const target = parent ? parent.user_id : lesson.coach_id;
          if (target !== user.id) {
            await notify(
              target, parent ? "Nouvelle réponse · رد جديد" : "Nouvelle question · سؤال جديد",
              `${user.name} — « ${lesson.title} »`, "info", `/student/learn/${lesson.course_id}?lessonId=${lesson.id}`
            );
          }
          return jsonResponse({
            id: comment.id, lessonId: lesson.id, userId: user.id, parentId, content, createdAt: iso(comment.created_at),
            userName: user.name, userAvatar: user.avatar_url ?? null, userRole: user.role, replies: [],
          }, 201);
        }

        // ==========================================
        // 4. STUDENT ENROLLMENTS
        // ==========================================

        // GET /api/enrollments & GET /api/enrollments/my
        if ((url.pathname === "/api/enrollments" || url.pathname === "/api/enrollments/my") && request.method === "GET") {
          const user = await requireUser(request);
          const rows = await queryNeon(
            `SELECT c.*, u.name AS coach_name, e.id AS enrollment_id, e.enrolled_at, true AS is_enrolled,
                    (SELECT COUNT(*)::int FROM enrollments x WHERE x.course_id = c.id) AS enrollment_count
             FROM enrollments e
             JOIN courses c ON e.course_id = c.id
             JOIN users u ON c.coach_id = u.id
             WHERE e.user_id = $1
             ORDER BY e.enrolled_at DESC;`,
            [user.id]
          );
          return jsonResponse(rows.map((r) => ({
            id: r.enrollment_id, userId: user.id, courseId: r.id, enrolledAt: iso(r.enrolled_at), course: formatCourse(r),
          })));
        }

        // POST /api/enrollments : inscription gratuite, accès immédiat.
        // Une seule instruction SQL : l'inscription, le journal et les notifications
        // réussissent ou échouent ensemble, et un double clic ne crée rien en double.
        if (url.pathname === "/api/enrollments" && request.method === "POST") {
          const user = await requireUser(request);
          const courseId = parseInt((await readJson(request)).courseId);
          if (!Number.isInteger(courseId)) return jsonResponse({ error: "Formation invalide." }, 400);
          const { course, manage } = await loadCourse(request, courseId);
          if (!course.is_published) return jsonResponse({ error: "Cette formation n'est pas ouverte aux inscriptions." }, 400);
          if (manage && user.role !== "admin") return jsonResponse({ error: "Vous êtes le formateur de cette formation." }, 400);

          const created = await queryNeon(
            `WITH enrolled AS (
               INSERT INTO enrollments (user_id, course_id, enrolled_at)
               SELECT $1::int, $2::int, NOW()
               WHERE NOT EXISTS (SELECT 1 FROM enrollments WHERE user_id = $1::int AND course_id = $2::int)
               ON CONFLICT DO NOTHING
               RETURNING id
             ), staff AS (
               INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
               SELECT u.id, 'Nouvelle inscription · تسجيل جديد', $3::text, 'success',
                      CASE WHEN u.role = 'admin' THEN '/admin/courses' ELSE '/coach/courses' END, false, NOW()
               FROM users u, enrolled
               WHERE (u.role = 'admin' OR u.id = $4::int) AND u.id <> $1::int
             ), student AS (
               INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
               SELECT $1::int, 'Inscription confirmée · تم تأكيد التسجيل', $5::text, 'success', $6::text, false, NOW() FROM enrolled
             ), log AS (
               INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip_address, created_at)
               SELECT $1::int, 'ENROLL', 'course', $2::int, $7::json, $8::text, NOW() FROM enrolled
             )
             SELECT id FROM enrolled;`,
            [
              user.id, courseId, `${user.name} — « ${course.title} »`, course.coach_id, `« ${course.title} »`,
              `/student/learn/${courseId}`, JSON.stringify({ courseTitle: course.title }), clientIp(request),
            ]
          );
          const isNew = created.length > 0;
          return jsonResponse(
            { success: true, courseId, alreadyEnrolled: !isNew, message: isNew ? "Inscription validée" : "Vous êtes déjà inscrit à cette formation" },
            isNew ? 201 : 200
          );
        }

        // GET /api/student/library (Student Learning Library & Resources)
        if (url.pathname === "/api/student/library" && request.method === "GET") {
          const user = await requireUser(request);
          const [enrollments, certificates] = await Promise.all([
            queryNeon(`
              SELECT e.id AS enrollment_id, e.enrolled_at,
                     c.id AS course_id, c.title, c.subtitle, c.category, c.country, c.level, c.image_url, c.duration_hours,
                     u.name AS coach_name,
                     (SELECT COUNT(*)::int FROM progress p JOIN lessons l ON l.id = p.lesson_id
                       WHERE p.user_id = $1 AND l.course_id = c.id AND p.is_completed = true) AS completed_lessons,
                     (SELECT COUNT(*)::int FROM lessons l WHERE l.course_id = c.id) AS total_lessons
              FROM enrollments e
              JOIN courses c ON e.course_id = c.id
              JOIN users u ON c.coach_id = u.id
              WHERE e.user_id = $1
              ORDER BY e.enrolled_at DESC;`, [user.id]),
            queryNeon(`${CERT_SELECT} WHERE c.user_id = $1 ORDER BY c.issued_at DESC;`, [user.id]),
          ]);
          return jsonResponse({
            courses: enrollments.map((e) => ({
              id: e.course_id,
              enrollmentId: e.enrollment_id,
              title: e.title,
              subtitle: e.subtitle,
              category: e.category,
              country: e.country ?? "dz",
              level: e.level,
              imageUrl: e.image_url,
              durationHours: e.duration_hours,
              coachName: e.coach_name,
              completedLessons: e.completed_lessons,
              totalLessons: e.total_lessons,
              progressPercent: e.total_lessons > 0 ? Math.round((e.completed_lessons / e.total_lessons) * 100) : 0,
              enrolledAt: e.enrolled_at,
            })),
            certificates: certificates.map(formatCertificate).map((c) => ({ ...c, courseTitle: c.courseName })),
          });
        }

        // ==========================================
        // 5. CERTIFICATES
        // ==========================================

        // GET /api/certificates/my
        if (url.pathname === "/api/certificates/my" && request.method === "GET") {
          const user = await requireUser(request);
          const certs = await queryNeon(`${CERT_SELECT} WHERE c.user_id = $1 ORDER BY c.issued_at DESC;`, [user.id]);
          return jsonResponse(certs.map(formatCertificate));
        }

        // GET /api/certificates/:code (vérification publique)
        const certMatch = url.pathname.match(/^\/api\/certificates\/([A-Za-z0-9-]{4,80})$/);
        if (certMatch && request.method === "GET") {
          const [cert] = await queryNeon(`${CERT_SELECT} WHERE c.certificate_code = $1 LIMIT 1;`, [certMatch[1]]);
          if (!cert) return jsonResponse({ error: "Certificat introuvable ou révoqué" }, 404);
          return jsonResponse(formatCertificate(cert));
        }

        // POST /api/certificates/generate (formations sans examen final)
        if (url.pathname === "/api/certificates/generate" && request.method === "POST") {
          const user = await requireUser(request);
          const course = await requireCompletedCourse(user, parseInt((await readJson(request)).courseId) || 0);
          if (course.final_exam) return jsonResponse({ error: "Réussissez l'examen final pour obtenir le certificat." }, 400);
          return jsonResponse(await issueCertificate(user, course, null), 201);
        }

        // ==========================================
        // 6. STUDENT PROGRESS & EXAMS
        // ==========================================

        // GET /api/progress/course/:courseId
        const progCourseMatch = url.pathname.match(/^\/api\/progress\/course\/(\d+)$/);
        if (progCourseMatch && request.method === "GET") {
          const user = await requireUser(request);
          const rows = await queryNeon(
            `SELECT l.id, COALESCE(p.is_completed, false) AS done
             FROM lessons l LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = $1
             WHERE l.course_id = $2;`,
            [user.id, parseInt(progCourseMatch[1])]
          );
          const completedLessonIds = rows.filter((r) => r.done).map((r) => r.id);
          const total = rows.length;
          return jsonResponse({
            completedLessons: completedLessonIds.length,
            totalLessons: total,
            progressPercent: total > 0 ? Math.round((completedLessonIds.length / total) * 100) : 0,
            isCompleted: total > 0 && completedLessonIds.length >= total,
            completedLessonIds,
          });
        }

        // POST /api/progress/lesson/:lessonId/complete
        const progCompleteMatch = url.pathname.match(/^\/api\/progress\/lesson\/(\d+)\/complete$/);
        if (progCompleteMatch && request.method === "POST") {
          const { user, lesson } = await requireLessonAccess(request, parseInt(progCompleteMatch[1]));
          await queryNeon(
            `INSERT INTO progress (user_id, lesson_id, is_completed, last_position_seconds, updated_at)
             VALUES ($1, $2, true, 0, NOW())
             ON CONFLICT (user_id, lesson_id) DO UPDATE SET is_completed = true, updated_at = NOW();`,
            [user.id, lesson.id]
          );
          return jsonResponse({ success: true, lessonId: lesson.id, isCompleted: true });
        }

        // POST /api/progress/lesson/:lessonId/timestamp
        const progTimestampMatch = url.pathname.match(/^\/api\/progress\/lesson\/(\d+)\/timestamp$/);
        if (progTimestampMatch && request.method === "POST") {
          const { user, lesson } = await requireLessonAccess(request, parseInt(progTimestampMatch[1]));
          const body = await readJson(request);
          const seconds = Math.min(86400, Math.max(0, parseInt(body.timestampSeconds ?? body.seconds) || 0));
          await queryNeon(
            `INSERT INTO progress (user_id, lesson_id, is_completed, last_position_seconds, updated_at)
             VALUES ($1, $2, false, $3, NOW())
             ON CONFLICT (user_id, lesson_id) DO UPDATE SET last_position_seconds = $3, updated_at = NOW();`,
            [user.id, lesson.id, seconds]
          );
          return jsonResponse({ success: true, lastPositionSeconds: seconds });
        }

        // GET /api/courses/:id/exam & POST /api/courses/:id/exam/submit
        // Les bonnes réponses ne quittent jamais le serveur avant la réussite.
        const examMatch = url.pathname.match(/^\/api\/courses\/(\d+)\/exam(\/submit)?$/);
        if (examMatch && request.method === (examMatch[2] ? "POST" : "GET")) {
          const user = await requireUser(request);
          const course = await requireCompletedCourse(user, parseInt(examMatch[1]));
          const questions = course.final_exam?.questions ?? [];
          if (questions.length === 0) return jsonResponse({ error: "Aucun examen n'est configuré pour cette formation." }, 404);
          const passingScore = course.final_exam.passingScore ?? 70;

          if (!examMatch[2]) {
            return jsonResponse({ passingScore, questions: questions.map((q) => ({ question: q.question, options: q.options })) });
          }

          const { answers } = await readJson(request);
          if (!Array.isArray(answers) || answers.length !== questions.length || !answers.every(Number.isInteger)) {
            return jsonResponse({ error: "Répondez à toutes les questions." }, 400);
          }
          const correctAnswers = questions.map((q) => q.answer ?? q.correctAnswer);
          const correct = correctAnswers.filter((answer, i) => answer === answers[i]).length;
          const score = Math.round((correct / questions.length) * 100);
          const passed = score >= passingScore;
          await queryNeon(
            "INSERT INTO exam_attempts (user_id, course_id, score, passed, attempted_at) VALUES ($1, $2, $3, $4, NOW());",
            [user.id, course.id, score, passed]
          );
          return jsonResponse({
            score, passed, passingScore,
            correctAnswers: passed ? correctAnswers : [],
            certificate: passed ? await issueCertificate(user, course, score) : null,
          });
        }

        // ==========================================
        // 7. TICKETS & SUPPORT
        // ==========================================

        // GET /api/tickets/my
        if (url.pathname === "/api/tickets/my" && request.method === "GET") {
          const user = await requireUser(request);
          const tickets = await queryNeon("SELECT * FROM tickets WHERE user_id = $1 ORDER BY created_at DESC;", [user.id]);
          return jsonResponse(tickets.map((t) => ({
            id: t.id,
            subject: t.subject,
            description: t.description,
            status: t.status,
            priority: t.priority,
            category: t.category,
            resolution: t.resolution ?? null,
            createdAt: iso(t.created_at),
            updatedAt: iso(t.updated_at),
            resolvedAt: t.resolved_at ? iso(t.resolved_at) : null,
          })));
        }

        // POST /api/tickets
        if (url.pathname === "/api/tickets" && request.method === "POST") {
          const user = await requireUser(request);
          const body = await readJson(request);
          const subject = text(body.subject, 200);
          const description = text(body.description, 5000);
          if (!subject || !description) return jsonResponse({ error: "Sujet et description requis" }, 400);
          const [ticket] = await queryNeon(
            `INSERT INTO tickets (user_id, subject, description, category, priority, status, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, 'open', NOW(), NOW()) RETURNING *;`,
            [user.id, subject, description, body.category || "other", body.priority || "medium"]
          );
          await queryNeon(
            `INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
             SELECT id, 'Nouveau ticket · تذكرة دعم جديدة', $1, 'info', '/admin/tickets', false, NOW() FROM users WHERE role = 'admin';`,
            [`${user.name} — ${subject}`]
          );
          return jsonResponse(ticket, 201);
        }

        // ==========================================
        // 9. ANNOUNCEMENTS
        // ==========================================
        if (url.pathname === "/api/announcements" && request.method === "GET") {
          const announcements = await queryNeon(
            `SELECT a.*, u.name AS author_name FROM announcements a JOIN users u ON a.author_id = u.id
             WHERE a.is_published = true AND (a.expires_at IS NULL OR a.expires_at > NOW())
             ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT 50;`
          );
          return jsonResponse(announcements.map((a) => ({
            id: a.id,
            title: a.title,
            content: a.content,
            type: a.type,
            imageUrl: a.image_url ?? null,
            authorName: a.author_name,
            isPublished: true,
            isApproved: true,
            pinned: a.is_pinned,
            isPinned: a.is_pinned,
            createdAt: iso(a.created_at),
          })), 200, cacheFor(60));
        }

        // ==========================================
        // 10. NOTIFICATIONS
        // ==========================================

        // GET /api/notifications
        if (url.pathname === "/api/notifications" && request.method === "GET") {
          const user = await requireUser(request);
          const notifs = await queryNeon("SELECT * FROM in_app_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50;", [user.id]);
          return jsonResponse({
            notifications: notifs.map((n) => ({
              id: n.id,
              title: n.title,
              message: n.message,
              type: n.type || "info",
              link: n.link ?? null,
              isRead: !!n.is_read,
              createdAt: iso(n.created_at),
            })),
            unreadCount: notifs.filter((n) => !n.is_read).length,
          });
        }

        // PATCH /api/notifications/mark-all-read
        if (url.pathname === "/api/notifications/mark-all-read" && request.method === "PATCH") {
          const user = await requireUser(request);
          await queryNeon("UPDATE in_app_notifications SET is_read = true WHERE user_id = $1 AND is_read = false;", [user.id]);
          return jsonResponse({ success: true, message: "Toutes les notifications ont été marquées comme lues" });
        }

        // PATCH /api/notifications/:id/read
        const notifReadMatch = url.pathname.match(/^\/api\/notifications\/(\d+)\/read$/);
        if (notifReadMatch && request.method === "PATCH") {
          const user = await requireUser(request);
          await queryNeon("UPDATE in_app_notifications SET is_read = true WHERE id = $1 AND user_id = $2;", [parseInt(notifReadMatch[1]), user.id]);
          return jsonResponse({ success: true, message: "Notification marquée comme lue" });
        }

        // ==========================================
        // 11. FILE UPLOADS & ASSET SERVING
        // ==========================================

        // POST /api/uploads
        // Ouvert sans compte car un formateur joint ses diplômes avant de s'inscrire,
        // d'où la limite par adresse IP et le contrôle du contenu réel du fichier.
        if (url.pathname === "/api/uploads" && request.method === "POST") {
          const user = await getAuthUser(request);
          if (Number(request.headers.get("content-length") || 0) > 16 * MB) {
            return jsonResponse({ error: "Fichier trop volumineux (15 Mo maximum). Pour une vidéo, collez plutôt un lien YouTube." }, 413);
          }
          if ((await countRecent(request, user ? "UPLOAD" : "UPLOAD_GUEST", 60)).byIp >= (user ? 120 : 15)) return jsonResponse({ error: TOO_MANY }, 429);

          let file;
          try { file = (await request.formData()).get("file"); } catch { throw new HttpError(400, "Envoi du fichier invalide."); }
          if (!file || typeof file === "string") return jsonResponse({ error: "Aucun fichier fourni" }, 400);

          const mimeType = resolveUploadMime(file.type, file.name);
          const rule = UPLOAD_TYPES[mimeType];
          if (!rule || (!user && mimeType.startsWith("video/"))) return jsonResponse({ error: "Format non accepté. Utilisez PNG, JPG, WebP, GIF, PDF, MP4, MOV ou WebM." }, 415);
          if (file.size > rule.max) return jsonResponse({ error: `Fichier trop volumineux (${rule.max / MB} Mo maximum).` }, 413);

          const bytes = new Uint8Array(await file.arrayBuffer());
          if (!rule.magic(bytes)) return jsonResponse({ error: "Le contenu du fichier ne correspond pas à son format." }, 415);

          const filename = `${crypto.randomUUID()}${rule.ext}`;
          const save = () => queryNeon("INSERT INTO uploaded_files (filename, mime_type, data, created_at) VALUES ($1, $2, $3, NOW());", [filename, mimeType, toBase64(bytes)]);
          try {
            await save();
          } catch (err) {
            await queryNeon("CREATE TABLE IF NOT EXISTS uploaded_files (id serial PRIMARY KEY, filename text UNIQUE, mime_type text, data text, created_at timestamptz DEFAULT now());");
            await save();
          }
          await audit(request, user?.id ?? null, user ? "UPLOAD" : "UPLOAD_GUEST", "file", null, { filename, size: bytes.length });
          return jsonResponse({ url: `/api/uploads/${filename}`, filename, size: bytes.length, mimetype: mimeType }, 201);
        }

        // GET /api/uploads/:filename
        const uploadGetMatch = url.pathname.match(/^\/api\/uploads\/([a-zA-Z0-9._-]+)$/);
        if (uploadGetMatch && request.method === "GET") {
          const [row] = await queryNeon("SELECT mime_type, data FROM uploaded_files WHERE filename = $1 LIMIT 1;", [uploadGetMatch[1]]);
          if (!row) return jsonResponse({ error: "Fichier introuvable" }, 404);
          const bytes = fromBase64(row.data);
          const known = Object.hasOwn(UPLOAD_TYPES, row.mime_type) || row.mime_type === "image/jpg";
          const headers = {
            ...corsHeaders,
            // Un ancien fichier d'un type non autorisé est téléchargé, jamais exécuté.
            "Content-Type": known ? row.mime_type : "application/octet-stream",
            "Content-Disposition": known ? "inline" : "attachment",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=31536000, immutable",
            "Accept-Ranges": "bytes",
          };
          // Safari exige les lectures partielles pour jouer une vidéo.
          const range = request.headers.get("Range")?.match(/^bytes=(\d*)-(\d*)$/);
          if (range && (range[1] || range[2])) {
            const start = range[1] ? parseInt(range[1]) : Math.max(0, bytes.length - parseInt(range[2]));
            const end = range[1] && range[2] ? Math.min(parseInt(range[2]), bytes.length - 1) : bytes.length - 1;
            if (start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${bytes.length}` } });
            return new Response(bytes.subarray(start, end + 1), {
              status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${bytes.length}` },
            });
          }
          return new Response(bytes, { status: 200, headers });
        }

        // ==========================================
        // 12. ADMIN & SUPERADMIN ROUTES
        // ==========================================

        // GET /api/admin/stats
        if (url.pathname === "/api/admin/stats" && request.method === "GET") {
          const [stats] = await queryNeon(`
            SELECT (SELECT COUNT(*)::int FROM users) AS "totalUsers",
                   (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS "totalStudents",
                   (SELECT COUNT(*)::int FROM users WHERE role = 'coach') AS "totalCoaches",
                   (SELECT COUNT(*)::int FROM users WHERE role = 'coach' AND is_approved IS NOT TRUE) AS "pendingCoaches",
                   (SELECT COUNT(*)::int FROM courses) AS "totalCourses",
                   (SELECT COUNT(*)::int FROM courses WHERE is_published = true) AS "publishedCourses",
                   (SELECT COUNT(*)::int FROM enrollments) AS "totalEnrollments",
                   (SELECT COUNT(*)::int FROM enrollments WHERE enrolled_at > NOW() - INTERVAL '7 days') AS "weekEnrollments",
                   (SELECT COUNT(*)::int FROM certificates) AS "totalCertificates",
                   (SELECT COUNT(*)::int FROM tickets WHERE status = 'open') AS "openTickets",
                   (SELECT COUNT(*)::int FROM announcements WHERE is_approved = false) AS "pendingAds";`);
          return jsonResponse(stats);
        }

        // GET /api/admin/enrollments : les dernières inscriptions reçues
        if (url.pathname === "/api/admin/enrollments" && request.method === "GET") {
          const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get("limit")) || 20));
          const rows = await queryNeon(`
            SELECT e.id, e.enrolled_at AS "enrolledAt", s.id AS "studentId", s.name AS "studentName", s.email AS "studentEmail", s.phone AS "studentPhone",
                   c.id AS "courseId", c.title AS "courseTitle", u.name AS "coachName"
            FROM enrollments e
            JOIN users s ON s.id = e.user_id
            JOIN courses c ON c.id = e.course_id
            JOIN users u ON u.id = c.coach_id
            ORDER BY e.enrolled_at DESC LIMIT $1;`, [limit]);
          return jsonResponse(rows.map((r) => ({ ...r, enrolledAt: iso(r.enrolledAt) })));
        }

        // GET /api/admin/reports
        if (url.pathname === "/api/admin/reports" && request.method === "GET") {
          const [enrollmentsByMonth, topCourses, categoryDistribution, userGrowth] = await Promise.all([
            queryNeon(`SELECT TO_CHAR(enrolled_at, 'YYYY-MM') AS month, COUNT(*)::int AS count FROM enrollments GROUP BY 1 ORDER BY 1;`),
            queryNeon(`
              SELECT c.id AS "courseId", c.title, COUNT(e.id)::int AS "enrollmentCount"
              FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
              GROUP BY c.id, c.title ORDER BY COUNT(e.id) DESC, c.id LIMIT 10;`),
            queryNeon(`SELECT category, COUNT(*)::int AS count FROM courses WHERE is_published = true GROUP BY category ORDER BY COUNT(*) DESC;`),
            queryNeon(`SELECT TO_CHAR(created_at, 'YYYY-MM') AS month, COUNT(*)::int AS count FROM users GROUP BY 1 ORDER BY 1;`),
          ]);
          return jsonResponse({ enrollmentsByMonth, topCourses, categoryDistribution, userGrowth });
        }

        // GET /api/admin/coaches
        if (url.pathname === "/api/admin/coaches" && request.method === "GET") {
          const coaches = await queryNeon(`
            SELECT u.*,
                   (SELECT COUNT(*)::int FROM courses c WHERE c.coach_id = u.id) AS total_courses,
                   (SELECT COUNT(*)::int FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE c.coach_id = u.id) AS total_students
            FROM users u WHERE u.role = 'coach' ORDER BY u.created_at DESC;`);
          return jsonResponse(coaches.map((c) => ({
            ...formatUser(c), centerId: c.center_id ?? null, totalCourses: c.total_courses, totalStudents: c.total_students,
          })));
        }

        // POST /api/admin/coaches
        if (url.pathname === "/api/admin/coaches" && request.method === "POST") {
          const user = await requireUser(request);
          const body = await readJson(request);
          const name = text(body.name, 120);
          const email = normalizeEmail(body.email);
          if (!name || !isEmail(email)) return jsonResponse({ error: "Nom et adresse email valides requis" }, 400);
          checkPassword(body.password);
          const existing = await queryNeon("SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1;", [email]);
          if (existing.length > 0) return jsonResponse({ error: "Cet email est déjà utilisé" }, 400);
          const [coach] = await queryNeon(`
            INSERT INTO users (name, email, password_hash, role, is_approved, bio, domain, phone, created_at)
            VALUES ($1, $2, $3, 'coach', true, $4, $5, $6, NOW())
            RETURNING *;
          `, [name, email, await hashPassword(body.password), text(body.bio, 5000), text(body.domain, 120), text(body.phone, 40)]);
          await audit(request, user.id, "CREATE_COACH", "user", coach.id, { email });
          return jsonResponse(formatUser(coach), 201);
        }

        // POST /api/admin/users/:id/reset-password : mot de passe provisoire, affiché une seule fois
        const resetPasswordMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/reset-password$/);
        if (resetPasswordMatch && request.method === "POST") {
          const admin = await requireUser(request);
          const targetId = parseInt(resetPasswordMatch[1]);
          const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
          const temporaryPassword = Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => alphabet[b % alphabet.length]).join("");
          const [updated] = await queryNeon(
            "UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2 RETURNING id, email;",
            [await hashPassword(temporaryPassword), targetId]
          );
          if (!updated) return jsonResponse({ error: "Utilisateur introuvable" }, 404);
          await audit(request, admin.id, "RESET_PASSWORD", "user", targetId, { email: updated.email });
          return jsonResponse({ email: updated.email, temporaryPassword });
        }

        // PATCH /api/admin/coaches/:id/diplomas/:index/verify
        const diplomaMatch = url.pathname.match(/^\/api\/admin\/coaches\/(\d+)\/diplomas\/(\d+)\/verify$/);
        if (diplomaMatch && request.method === "PATCH") {
          const admin = await requireUser(request);
          const { verified } = await readJson(request);
          if (typeof verified !== "boolean") return jsonResponse({ error: "Valeur « verified » requise" }, 400);
          const coachId = parseInt(diplomaMatch[1]);
          const index = parseInt(diplomaMatch[2]);
          const [coach] = await queryNeon("SELECT * FROM users WHERE id = $1 AND role = 'coach' LIMIT 1;", [coachId]);
          if (!coach) return jsonResponse({ error: "Formateur introuvable" }, 404);
          const diplomas = [...(coach.diplomas ?? [])];
          if (!diplomas[index]) return jsonResponse({ error: "Diplôme introuvable" }, 404);
          diplomas[index] = { ...diplomas[index], verified };
          const [updated] = await queryNeon("UPDATE users SET diplomas = $1 WHERE id = $2 RETURNING *;", [JSON.stringify(diplomas), coachId]);
          await audit(request, admin.id, verified ? "VERIFY_DIPLOMA" : "UNVERIFY_DIPLOMA", "user", coachId, { diplomaName: diplomas[index].name });
          return jsonResponse(formatUser(updated));
        }

        // POST /api/admin/coaches/:id/approve
        const coachApproveMatch = url.pathname.match(/^\/api\/admin\/coaches\/(\d+)\/approve$/);
        if (coachApproveMatch && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const coachId = parseInt(coachApproveMatch[1]);
          const updated = await queryNeon("UPDATE users SET is_approved = true WHERE id = $1 AND is_approved = false RETURNING *;", [coachId]);
          if (updated.length === 0) {
            const existing = await queryNeon("SELECT id, is_approved FROM users WHERE id = $1 LIMIT 1;", [coachId]);
            if (existing.length === 0) return jsonResponse({ error: "Coach introuvable" }, 404);
            return jsonResponse({ error: "L'adhésion de ce formateur a déjà été confirmée par un autre administrateur.", alreadyProcessed: true }, 409);
          }

          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, created_at) VALUES ($1, 'APPROVE_COACH', 'user', $2, NOW());", [user.id, coachId]);
          await queryNeon("INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at) VALUES ($1, 'Profil Coach Validé !', 'Félicitations, votre candidature coach a été validée par l''équipe Tamayyuz.', 'success', '/coach/dashboard', false, NOW());", [coachId]);
          return jsonResponse(formatUser(updated[0]));
        }

        // POST /api/admin/coaches/:id/reject
        const coachRejectMatch = url.pathname.match(/^\/api\/admin\/coaches\/(\d+)\/reject$/);
        if (coachRejectMatch && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const coachId = parseInt(coachRejectMatch[1]);
          let reason = "Informations complémentaires requises";
          try {
            const body = await readJson(request);
            if (body.reason) reason = body.reason;
          } catch {}
          const updated = await queryNeon("UPDATE users SET is_approved = false WHERE id = $1 RETURNING *;", [coachId]);
          if (updated.length === 0) return jsonResponse({ error: "Coach introuvable" }, 404);

          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, details, created_at) VALUES ($1, 'REJECT_COACH', 'user', $2, $3, NOW());", [user.id, coachId, JSON.stringify({ reason })]);
          return jsonResponse(formatUser(updated[0]));
        }

        // GET /api/admin/coaches/:id/dossier
        const coachDossierMatch = url.pathname.match(/^\/api\/admin\/coaches\/(\d+)\/dossier$/);
        if (coachDossierMatch && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const coachId = parseInt(coachDossierMatch[1]);

          const coachRows = await queryNeon("SELECT * FROM users WHERE id = $1 AND role = 'coach' LIMIT 1;", [coachId]);
          if (coachRows.length === 0) return jsonResponse({ error: "Formateur introuvable" }, 404);
          const coach = coachRows[0];

          // 1. Fetch courses uploaded by this coach
          const coursesRaw = await queryNeon(`
            SELECT c.*,
                   (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) as enrollment_count,
                   (SELECT COUNT(*)::int FROM lessons l WHERE l.course_id = c.id) as lessons_count,
                   (SELECT COUNT(*)::int FROM chapters ch WHERE ch.course_id = c.id) as chapters_count
            FROM courses c
            WHERE c.coach_id = $1
            ORDER BY c.created_at DESC;
          `, [coachId]);

          const courses = coursesRaw.map((c) => ({
            id: c.id,
            title: c.title,
            subtitle: c.subtitle || null,
            category: c.category,
            country: c.country ?? "dz",
            level: c.level,
            ...FREE,
            isPublished: c.is_published,
            imageUrl: c.image_url,
            durationHours: c.duration_hours,
            enrollmentCount: Number(c.enrollment_count || 0),
            lessonsCount: Number(c.lessons_count || 0),
            chaptersCount: Number(c.chapters_count || 0),
            createdAt: c.created_at ? new Date(c.created_at).toISOString() : null,
          }));

          // 2. Fetch full chronological activity log from audit_logs
          const auditLogs = await queryNeon(`
            SELECT al.id, al.action, al.entity, al.entity_id, al.details, al.created_at,
                   u.name as actor_name
            FROM audit_logs al
            LEFT JOIN users u ON u.id = al.user_id
            WHERE al.user_id = $1 OR (al.entity = 'user' AND al.entity_id = $1)
            ORDER BY al.created_at DESC
            LIMIT 50;
          `, [coachId]);

          // 5. Fetch announcements authored by this coach
          const announcementsRaw = await queryNeon(`
            SELECT * FROM announcements WHERE author_id = $1 ORDER BY created_at DESC;
          `, [coachId]);

          // 6. Fetch all lessons created across coach's courses
          const lessonsRaw = await queryNeon(`
            SELECT l.id, l.title, l.type, l.duration_minutes as "durationMinutes", l.created_at, c.title as course_title
            FROM lessons l
            JOIN courses c ON c.id = l.course_id
            WHERE c.coach_id = $1
            ORDER BY l.created_at DESC;
          `, [coachId]);

          // 7. Assemble 100% unified chronological activity timeline
          const activities = auditLogs.map((log) => ({
            id: `audit-${log.id}`,
            action: log.action,
            entity: log.entity,
            entityId: log.entity_id,
            details: log.details,
            actorName: log.actor_name,
            timestamp: log.created_at ? new Date(log.created_at).toISOString() : new Date().toISOString(),
          }));

          for (const c of courses) {
            if (c.createdAt) {
              activities.push({
                id: `course-${c.id}`,
                action: c.isPublished ? "PUBLISH_COURSE" : "CREATE_COURSE",
                entity: "course",
                entityId: c.id,
                details: { title: c.title, category: c.category },
                actorName: coach.name,
                timestamp: c.createdAt,
              });
            }
          }

          for (const an of announcementsRaw) {
            activities.push({
              id: `announcement-${an.id}`,
              action: "ANNOUNCEMENT_POSTED",
              entity: "announcement",
              entityId: an.id,
              details: { title: an.title, content: an.content?.slice(0, 120) },
              actorName: coach.name,
              timestamp: an.created_at ? new Date(an.created_at).toISOString() : new Date().toISOString(),
            });
          }

          for (const ls of lessonsRaw) {
            activities.push({
              id: `lesson-${ls.id}`,
              action: "LESSON_UPLOADED",
              entity: "lesson",
              entityId: ls.id,
              details: { title: ls.title, type: ls.type, courseTitle: ls.course_title, duration: `${ls.durationMinutes || 0} min` },
              actorName: coach.name,
              timestamp: ls.created_at ? new Date(ls.created_at).toISOString() : new Date().toISOString(),
            });
          }

          // Sort activities newest first
          activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

          // 3. Fetch students / cohorts taught
          const studentsTaught = await queryNeon(`
            SELECT DISTINCT ON (u.id, c.id)
              u.id as student_id,
              u.name as student_name,
              u.email as student_email,
              u.avatar_url as student_avatar,
              c.id as course_id,
              c.title as course_title,
              e.enrolled_at,
              COUNT(DISTINCT CASE WHEN p.is_completed = true THEN p.lesson_id END)::int as completed_lessons,
              (SELECT COUNT(*)::int FROM lessons WHERE course_id = c.id) as total_lessons
            FROM enrollments e
            JOIN courses c ON c.id = e.course_id
            JOIN users u ON u.id = e.user_id
            LEFT JOIN progress p ON p.lesson_id IN (SELECT id FROM lessons WHERE course_id = c.id) AND p.user_id = u.id
            WHERE c.coach_id = $1
            GROUP BY u.id, u.name, u.email, u.avatar_url, c.id, c.title, e.enrolled_at
            ORDER BY u.id, c.id, e.enrolled_at DESC;
          `, [coachId]);

          const cohorts = studentsTaught.map((s) => {
            const comp = Number(s.completed_lessons || 0);
            const tot = Number(s.total_lessons || 0);
            return {
              studentId: s.student_id,
              name: s.student_name,
              email: s.student_email,
              avatarUrl: s.student_avatar,
              courseId: s.course_id,
              courseTitle: s.course_title,
              enrolledAt: s.enrolled_at ? new Date(s.enrolled_at).toISOString() : null,
              completedLessons: comp,
              totalLessons: tot,
              progressPercent: tot > 0 ? Math.min(100, Math.round((comp / tot) * 100)) : 0,
              isCompleted: tot > 0 && comp >= tot,
            };
          });

          return jsonResponse({
            coach: {
              ...formatUser(coach),
              domain: coach.domain,
              teachingPlan: coach.teaching_plan,
              diplomas: coach.diplomas || [],
            },
            stats: {
              totalCourses: courses.length,
              publishedCourses: courses.filter(c => c.isPublished).length,
              totalLessons: courses.reduce((acc, c) => acc + c.lessonsCount, 0),
              totalStudents: cohorts.length,
            },
            courses,
            activities,
            cohorts,
            announcements: announcementsRaw.map((an) => ({
              id: an.id,
              title: an.title,
              content: an.content,
              isPinned: an.is_pinned,
              createdAt: an.created_at ? new Date(an.created_at).toISOString() : null,
            })),
            lessonsList: lessonsRaw.map((ls) => ({
              id: ls.id,
              title: ls.title,
              type: ls.type,
              durationMinutes: ls.durationMinutes,
              courseTitle: ls.course_title,
              createdAt: ls.created_at ? new Date(ls.created_at).toISOString() : null,
            })),
          });
        }

        // GET /api/admin/courses
        if (url.pathname === "/api/admin/courses" && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);

          const courses = await queryNeon(`
            SELECT c.*, u.name as coach_name, COUNT(e.id)::int as enrollment_count
            FROM courses c
            INNER JOIN users u ON c.coach_id = u.id
            LEFT JOIN enrollments e ON c.id = e.course_id
            GROUP BY c.id, u.name
            ORDER BY c.created_at DESC;
          `);
          return jsonResponse(courses.map((c) => ({
            id: c.id,
            coachId: c.coach_id,
            coachName: c.coach_name,
            title: c.title,
            description: c.description,
            shortDescription: c.short_description,
            thumbnailUrl: c.thumbnail_url,
            videoPreviewUrl: c.video_preview_url,
            ...FREE,
            isPublished: c.is_published,
            level: c.level,
            category: c.category,
            country: c.country ?? "dz",
            learningOutcomes: c.learning_outcomes ?? [],
            prerequisites: c.prerequisites ?? [],
            targetAudience: c.target_audience ?? [],
            tags: c.tags ?? [],
            enrollmentCount: Number(c.enrollment_count ?? 0),
            createdAt: c.created_at ? new Date(c.created_at).toISOString() : new Date().toISOString(),
          })));
        }

        // POST /api/admin/courses/:id/publish
        const coursePubMatch = url.pathname.match(/^\/api\/admin\/courses\/(\d+)\/publish$/);
        if (coursePubMatch && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const courseId = parseInt(coursePubMatch[1]);
          const updated = await queryNeon("UPDATE courses SET is_published = true WHERE id = $1 AND is_published = false RETURNING *;", [courseId]);
          if (updated.length === 0) {
            const existing = await queryNeon("SELECT id FROM courses WHERE id = $1 LIMIT 1;", [courseId]);
            if (existing.length === 0) return jsonResponse({ error: "Cours introuvable" }, 404);
            return jsonResponse({ error: "Ce cours a déjà été publié par un autre administrateur.", alreadyProcessed: true }, 409);
          }
          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, created_at) VALUES ($1, 'PUBLISH_COURSE', 'course', $2, NOW());", [user.id, courseId]);
          await queryNeon(
            `INSERT INTO in_app_notifications (user_id, title, message, type, link, is_read, created_at)
             VALUES ($1, 'Formation publiée · تم نشر دورتك', $2, 'success', '/coach/courses', false, NOW());`,
            [updated[0].coach_id, updated[0].title]
          );
          return jsonResponse(updated[0]);
        }

        // POST /api/admin/courses/:id/unpublish
        const courseUnpubMatch = url.pathname.match(/^\/api\/admin\/courses\/(\d+)\/unpublish$/);
        if (courseUnpubMatch && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const courseId = parseInt(courseUnpubMatch[1]);
          const updated = await queryNeon("UPDATE courses SET is_published = false WHERE id = $1 AND is_published = true RETURNING *;", [courseId]);
          if (updated.length === 0) {
            const existing = await queryNeon("SELECT id FROM courses WHERE id = $1 LIMIT 1;", [courseId]);
            if (existing.length === 0) return jsonResponse({ error: "Cours introuvable" }, 404);
            return jsonResponse({ error: "Ce cours a déjà été dépublié par un autre administrateur.", alreadyProcessed: true }, 409);
          }
          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, created_at) VALUES ($1, 'UNPUBLISH_COURSE', 'course', $2, NOW());", [user.id, courseId]);
          return jsonResponse(updated[0]);
        }

        // GET /api/admin/courses/:id/attendance
        const adminCourseAttMatch = url.pathname.match(/^\/api\/admin\/courses\/(\d+)\/attendance$/);
        if (adminCourseAttMatch && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const courseId = parseInt(adminCourseAttMatch[1]);

          // 1. Fetch course details with coach info
          const courseRows = await queryNeon(`
            SELECT c.*, u.id as coach_id, u.name as coach_name, u.email as coach_email, u.avatar_url as coach_avatar, u.phone as coach_phone
            FROM courses c
            INNER JOIN users u ON c.coach_id = u.id
            WHERE c.id = $1 LIMIT 1;
          `, [courseId]);
          if (courseRows.length === 0) return jsonResponse({ error: "Formation introuvable" }, 404);
          const c = courseRows[0];

          // 2. Fetch chapters and lessons
          const chapters = await queryNeon(`
            SELECT id, title, description, "order"
            FROM chapters
            WHERE course_id = $1
            ORDER BY "order" ASC, id ASC;
          `, [courseId]);

          const lessons = await queryNeon(`
            SELECT id, chapter_id as "chapterId", title, description, "order", duration_minutes as "durationMinutes",
                   type, video_url as "videoUrl", pdf_url as "pdfUrl", quiz_data as "quizData"
            FROM lessons
            WHERE course_id = $1
            ORDER BY "order" ASC, id ASC;
          `, [courseId]);

          const totalLessonsCount = lessons.length;

          // 3. Fetch all enrolled students with progress
          const studentsRaw = await queryNeon(`
            SELECT 
              u.id as user_id,
              u.name,
              u.email,
              u.phone,
              u.avatar_url as avatar_url,
              e.enrolled_at,
              COUNT(DISTINCT CASE WHEN p.is_completed = true THEN p.lesson_id END)::int as completed_lessons,
              MAX(p.updated_at) as last_activity_at,
              ARRAY_AGG(DISTINCT CASE WHEN p.is_completed = true THEN p.lesson_id END) FILTER (WHERE p.is_completed = true) as completed_lesson_ids
            FROM enrollments e
            JOIN users u ON e.user_id = u.id
            LEFT JOIN lessons l ON l.course_id = e.course_id
            LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = e.user_id
            WHERE e.course_id = $1
            GROUP BY u.id, u.name, u.email, u.phone, u.avatar_url, e.enrolled_at
            ORDER BY completed_lessons DESC, e.enrolled_at ASC;
          `, [courseId]);

          // 4. Fetch exam attempts
          const examAttempts = await queryNeon(`
            SELECT user_id, score, passed, attempted_at
            FROM exam_attempts
            WHERE course_id = $1
            ORDER BY attempted_at DESC;
          `, [courseId]);

          // 5. Fetch certificates
          const certificates = await queryNeon(`
            SELECT user_id, certificate_code, issued_at, exam_score
            FROM certificates
            WHERE course_id = $1;
          `, [courseId]);

          const now = new Date();
          const students = studentsRaw.map((s) => {
            const completedCount = Number(s.completed_lessons || 0);
            const progressPercent = totalLessonsCount > 0 ? Math.min(100, Math.round((completedCount / totalLessonsCount) * 100)) : 0;
            const lastActive = s.last_activity_at ? new Date(s.last_activity_at) : null;
            const daysSinceActive = lastActive ? Math.floor((now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24)) : null;

            const exam = examAttempts.find((ea) => ea.user_id === s.user_id) || null;
            const cert = certificates.find((cr) => cr.user_id === s.user_id) || null;

            let attendanceStatus = "never_started";
            if (completedCount >= totalLessonsCount && totalLessonsCount > 0) {
              attendanceStatus = "completed";
            } else if (completedCount > 0) {
              if (daysSinceActive !== null && daysSinceActive > 14) {
                attendanceStatus = "at_risk";
              } else {
                attendanceStatus = "active";
              }
            }

            return {
              userId: s.user_id,
              name: s.name,
              email: s.email,
              phone: s.phone || null,
              avatarUrl: s.avatar_url || null,
              enrolledAt: s.enrolled_at ? new Date(s.enrolled_at).toISOString() : null,
              completedLessonsCount: completedCount,
              totalLessonsCount,
              progressPercent,
              attendanceStatus,
              lastActivityAt: lastActive ? lastActive.toISOString() : null,
              completedLessonIds: s.completed_lesson_ids || [],
              examAttempt: exam ? {
                score: exam.score,
                passed: exam.passed,
                attemptedAt: exam.attempted_at ? new Date(exam.attempted_at).toISOString() : null
              } : null,
              certificate: cert ? {
                certificateCode: cert.certificate_code,
                issuedAt: cert.issued_at ? new Date(cert.issued_at).toISOString() : null,
                examScore: cert.exam_score
              } : null
            };
          });

          const totalEnrolled = students.length;
          const completedCount = students.filter(s => s.attendanceStatus === "completed").length;
          const activeCount = students.filter(s => s.attendanceStatus === "active").length;
          const atRiskCount = students.filter(s => s.attendanceStatus === "at_risk").length;
          const neverStartedCount = students.filter(s => s.attendanceStatus === "never_started").length;
          const attendedCount = totalEnrolled - neverStartedCount;
          const certifiedCount = students.filter(s => !!s.certificate).length;
          const avgProgress = totalEnrolled > 0
            ? Math.round(students.reduce((acc, s) => acc + s.progressPercent, 0) / totalEnrolled)
            : 0;

          return jsonResponse({
            course: {
              id: c.id,
              title: c.title,
              subtitle: c.subtitle || null,
              description: c.description || null,
              category: c.category,
            country: c.country ?? "dz",
              level: c.level,
              ...FREE,
              isPublished: c.is_published,
              durationHours: c.duration_hours,
              imageUrl: c.image_url,
              promoVideoUrl: c.promo_video_url || null,
              faq: c.faq || [],
              learningObjectives: c.learning_objectives || [],
              requirements: c.requirements || [],
              targetAudience: c.target_audience || [],
              tags: c.tags || [],
              hasFinalExam: !!c.final_exam,
              finalExam: c.final_exam || null,
              coach: {
                id: c.coach_id,
                name: c.coach_name,
                email: c.coach_email,
                avatarUrl: c.coach_avatar,
                phone: c.coach_phone
              }
            },
            curriculum: {
              chapters,
              lessons,
              totalChaptersCount: chapters.length,
              totalLessonsCount
            },
            analytics: {
              totalEnrolled,
              attendedCount,
              neverStartedCount,
              activeCount,
              atRiskCount,
              completedCount,
              certifiedCount,
              averageProgressPercent: avgProgress,
              attendanceRatePercent: totalEnrolled > 0 ? Math.round((attendedCount / totalEnrolled) * 100) : 0
            },
            students
          });
        }

        // GET /api/admin/users
        if (url.pathname === "/api/admin/users" && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const users = await queryNeon("SELECT * FROM users ORDER BY created_at DESC;");
          return jsonResponse(users.map(formatUser));
        }

        // DELETE /api/admin/users/:id
        const userDeleteMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)$/);
        if (userDeleteMatch && request.method === "DELETE") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const targetId = parseInt(userDeleteMatch[1]);
          if (user.id === targetId) return jsonResponse({ error: "Impossible de supprimer votre propre compte superadmin." }, 400);
          await queryNeon("DELETE FROM users WHERE id = $1;", [targetId]);
          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, created_at) VALUES ($1, 'DELETE_USER', 'user', $2, NOW());", [user.id, targetId]);
          return jsonResponse({ success: true, message: "Utilisateur supprimé" });
        }

        // PATCH /api/admin/users/:id/role
        const userRoleMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
        if (userRoleMatch && request.method === "PATCH") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const targetId = parseInt(userRoleMatch[1]);
          if (user.id === targetId) return jsonResponse({ error: "Impossible de modifier votre propre rôle." }, 400);
          const body = await readJson(request);
          if (!["student", "coach", "admin"].includes(body.role)) return jsonResponse({ error: "Rôle invalide" }, 400);
          const updated = await queryNeon("UPDATE users SET role = $1 WHERE id = $2 RETURNING *;", [body.role, targetId]);
          if (updated.length === 0) return jsonResponse({ error: "Utilisateur introuvable" }, 404);
          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, details, created_at) VALUES ($1, 'CHANGE_ROLE', 'user', $2, $3, NOW());", [user.id, targetId, JSON.stringify({ newRole: body.role })]);
          return jsonResponse(formatUser(updated[0]));
        }

        // GET /api/admin/users/:id/activities
        const userActivitiesMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/activities$/);
        if (userActivitiesMatch && request.method === "GET") {
          const admin = await getAuthUser(request);
          if (!admin || admin.role !== "admin") return jsonResponse({ error: "Non autorisé. Accès superadmin requis." }, 403);
          const targetId = parseInt(userActivitiesMatch[1]);

          const userRows = await queryNeon(`
            SELECT u.*, c.name as center_name, c.address as center_address
            FROM users u
            LEFT JOIN centers c ON u.center_id = c.id
            WHERE u.id = $1;
          `, [targetId]);

          if (userRows.length === 0) return jsonResponse({ error: "Utilisateur introuvable" }, 404);
          const targetUser = userRows[0];

          // 2. Enrollments with progress
          const enrollments = await queryNeon(`
            SELECT e.*, c.title as course_title, c.category, c.level, c.image_url,
                   count(DISTINCT l.id)::int as total_lessons,
                   count(DISTINCT pr.id) FILTER (WHERE pr.is_completed = true)::int as completed_lessons
            FROM enrollments e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN lessons l ON c.id = l.course_id
            LEFT JOIN progress pr ON l.id = pr.lesson_id AND pr.user_id = e.user_id
            WHERE e.user_id = $1
            GROUP BY e.id, c.id
            ORDER BY e.enrolled_at DESC;
          `, [targetId]);

          // 3. Progress
          const progressRows = await queryNeon(`
            SELECT pr.*, l.title as lesson_title, l.type as lesson_type, c.title as course_title
            FROM progress pr
            JOIN lessons l ON pr.lesson_id = l.id
            JOIN courses c ON l.course_id = c.id
            WHERE pr.user_id = $1
            ORDER BY pr.updated_at DESC
            LIMIT 60;
          `, [targetId]);

          // 4. Exam attempts
          const examAttempts = await queryNeon(`
            SELECT ea.*, c.title as course_title
            FROM exam_attempts ea
            JOIN courses c ON ea.course_id = c.id
            WHERE ea.user_id = $1
            ORDER BY ea.attempted_at DESC;
          `, [targetId]);

          // 5. Certificates
          const certificates = await queryNeon(`
            SELECT *
            FROM certificates
            WHERE user_id = $1
            ORDER BY issued_at DESC;
          `, [targetId]);

          // 6. Tickets
          const tickets = await queryNeon(`
            SELECT *
            FROM tickets
            WHERE user_id = $1
            ORDER BY created_at DESC;
          `, [targetId]);

          // 7. Course reviews
          const reviews = await queryNeon(`
            SELECT cr.*, c.title as course_title
            FROM course_reviews cr
            JOIN courses c ON cr.course_id = c.id
            WHERE cr.user_id = $1
            ORDER BY cr.created_at DESC;
          `, [targetId]);

          // 8. Lesson comments
          const comments = await queryNeon(`
            SELECT lc.*, l.title as lesson_title, c.title as course_title
            FROM lesson_comments lc
            JOIN lessons l ON lc.lesson_id = l.id
            JOIN courses c ON l.course_id = c.id
            WHERE lc.user_id = $1
            ORDER BY lc.created_at DESC
            LIMIT 40;
          `, [targetId]);

          // 9. Audit logs (actions done by or targeting this user)
          const auditLogs = await queryNeon(`
            SELECT al.*, actor.name as actor_name, actor.email as actor_email
            FROM audit_logs al
            LEFT JOIN users actor ON al.user_id = actor.id
            WHERE al.user_id = $1 OR (al.entity = 'user' AND al.entity_id = $1)
            ORDER BY al.created_at DESC
            LIMIT 100;
          `, [targetId]);

          // 10. Coach specific data
          let coachCourses = [];
          if (targetUser.role === "coach") {
            coachCourses = await queryNeon(`
              SELECT c.*, count(DISTINCT e.id)::int as student_count
              FROM courses c
              LEFT JOIN enrollments e ON c.id = e.course_id
              WHERE c.coach_id = $1
              GROUP BY c.id
              ORDER BY c.created_at DESC;
            `, [targetId]);

          }

          // Generate Unified Chronological Timeline
          const timeline = [];

          // Add registration
          if (targetUser.created_at) {
            timeline.push({
              id: `user-registered-${targetUser.id}`,
              type: "ACCOUNT",
              title: "Création du compte",
              description: `Compte ${targetUser.role} créé avec l'adresse ${targetUser.email}`,
              badge: "Inscription",
              status: "success",
              timestamp: new Date(targetUser.created_at).toISOString(),
            });
          }

          // Enrollments
          enrollments.forEach((e) => {
            timeline.push({
              id: `enrollment-${e.id}`,
              type: "ENROLLMENT",
              title: `Inscription confirmée : ${e.course_title}`,
              description: `Niveau : ${e.level || "Tous niveaux"} · Progression actuelle : ${e.completed_lessons}/${e.total_lessons} leçons`,
              badge: "Formation",
              status: "success",
              timestamp: new Date(e.enrolled_at).toISOString(),
              metadata: { courseId: e.course_id, completed: e.completed_lessons, total: e.total_lessons }
            });
          });

          // Exam attempts
          examAttempts.forEach((ea) => {
            timeline.push({
              id: `exam-${ea.id}`,
              type: "EXAM",
              title: `Tentative d'examen final : ${ea.course_title}`,
              description: `Score obtenu : ${ea.score}% · Résultat : ${ea.passed ? "Admis(e) avec succès" : "Ajourné(e)"}`,
              badge: "Examen",
              status: ea.passed ? "success" : "error",
              timestamp: new Date(ea.attempted_at).toISOString(),
              metadata: { examId: ea.id, score: ea.score, passed: ea.passed }
            });
          });

          // Certificates
          certificates.forEach((c) => {
            timeline.push({
              id: `cert-${c.id}`,
              type: "CERTIFICATE",
              title: `Certificat officiel délivré : ${c.course_name}`,
              description: `Code d'authentification unique : ${c.certificate_code} · Note : ${c.exam_score ? `${c.exam_score}%` : "Validé"}`,
              badge: "Certification",
              status: "success",
              timestamp: new Date(c.issued_at).toISOString(),
              metadata: { certId: c.id, code: c.certificate_code }
            });
          });

          // Tickets
          tickets.forEach((t) => {
            timeline.push({
              id: `ticket-${t.id}`,
              type: "TICKET",
              title: `Ticket / Litige #${t.id} : ${t.subject}`,
              description: `Catégorie : ${t.category} · Priorité : ${t.priority} · Statut : ${t.status}${t.resolution ? ` · Résolution : ${t.resolution}` : ""}`,
              badge: "Support / Litige",
              status: t.status === "resolved" || t.status === "closed" ? "success" : t.status === "in_progress" ? "warning" : "default",
              timestamp: new Date(t.created_at).toISOString(),
              metadata: { ticketId: t.id, status: t.status, priority: t.priority }
            });
          });

          // Reviews
          reviews.forEach((r) => {
            timeline.push({
              id: `review-${r.id}`,
              type: "REVIEW",
              title: `Avis publié (${r.rating}/5) sur ${r.course_title}`,
              description: `Commentaire : "${r.comment}"`,
              badge: "Évaluation",
              status: "info",
              timestamp: new Date(r.created_at).toISOString(),
              metadata: { reviewId: r.id, rating: r.rating }
            });
          });

          // Lesson comments
          comments.forEach((lc) => {
            timeline.push({
              id: `comment-${lc.id}`,
              type: "COMMENT",
              title: `Commentaire sur ${lc.lesson_title} (${lc.course_title})`,
              description: `"${lc.content}"`,
              badge: "Discussion",
              status: "info",
              timestamp: new Date(lc.created_at).toISOString(),
              metadata: { commentId: lc.id }
            });
          });

          // Audit logs
          auditLogs.forEach((al) => {
            timeline.push({
              id: `audit-${al.id}`,
              type: "AUDIT",
              title: `Action système : ${al.action}`,
              description: `Entité : ${al.entity} #${al.entity_id || ""} ${al.actor_name ? `par ${al.actor_name}` : ""} ${al.ip_address ? `(IP : ${al.ip_address})` : ""}`,
              badge: "Audit Système",
              status: "default",
              timestamp: new Date(al.created_at).toISOString(),
              metadata: al.details || {}
            });
          });

          // Coach courses
          coachCourses.forEach((cc) => {
            timeline.push({
              id: `coach-course-${cc.id}`,
              type: "COACH_COURSE",
              title: `Formation publiée : ${cc.title}`,
              description: `Catégorie : ${cc.category} · Apprenants inscrits : ${cc.student_count}`,
              badge: "Pédagogie",
              status: "success",
              timestamp: new Date(cc.created_at).toISOString(),
              metadata: { courseId: cc.id, studentCount: cc.student_count }
            });
          });

          // Sort timeline chronologically (latest first)
          timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

          return jsonResponse({
            user: {
              id: targetUser.id,
              name: targetUser.name,
              email: targetUser.email,
              role: targetUser.role,
              isApproved: targetUser.is_approved,
              phone: targetUser.phone,
              bio: targetUser.bio,
              domain: targetUser.domain,
              avatarUrl: targetUser.avatar_url,
              centerId: targetUser.center_id,
              centerName: targetUser.center_name,
              centerAddress: targetUser.center_address,
              diplomas: targetUser.diplomas || [],
              priorTrainings: targetUser.prior_trainings || [],
              interests: targetUser.interests || [],
              teachingPlan: targetUser.teaching_plan,
              createdAt: targetUser.created_at ? new Date(targetUser.created_at).toISOString() : new Date().toISOString(),
            },
            stats: {
              totalEnrollments: enrollments.length,
              completedLessons: progressRows.filter(p => p.is_completed).length,
              totalExamAttempts: examAttempts.length,
              certificatesEarned: certificates.length,
              ticketsCount: tickets.length,
              reviewsCount: reviews.length,
              commentsCount: comments.length,
              auditLogsCount: auditLogs.length,
              coursesCreated: coachCourses.length,
            },
            timeline,
            enrollments,
            progress: progressRows,
            examAttempts,
            certificates,
            tickets,
            reviews,
            comments,
            auditLogs,
            coachData: {
              courses: coachCourses,
            }
          });
        }

        // GET /api/admin/tickets
        if (url.pathname === "/api/admin/tickets" && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const tickets = await queryNeon(`
            SELECT t.*, u.name as user_name
            FROM tickets t
            INNER JOIN users u ON t.user_id = u.id
            ORDER BY t.created_at DESC;
          `);
          return jsonResponse(tickets.map((t) => ({
            id: t.id,
            userId: t.user_id,
            userName: t.user_name,
            assignedToId: t.assigned_to_id,
            subject: t.subject,
            description: t.description,
            status: t.status,
            priority: t.priority,
            category: t.category,
            resolution: t.resolution,
            createdAt: t.created_at ? new Date(t.created_at).toISOString() : new Date().toISOString(),
            updatedAt: t.updated_at ? new Date(t.updated_at).toISOString() : new Date().toISOString(),
            resolvedAt: t.resolved_at ? new Date(t.resolved_at).toISOString() : null,
          })));
        }

        // PATCH /api/admin/tickets/:id
        const ticketUpdateMatch = url.pathname.match(/^\/api\/admin\/tickets\/(\d+)$/);
        if (ticketUpdateMatch && request.method === "PATCH") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const ticketId = parseInt(ticketUpdateMatch[1]);
          const body = await readJson(request);
          const status = body.status;
          const resolution = body.resolution ?? null;
          const updated = await queryNeon(`
            UPDATE tickets 
            SET status = COALESCE($1, status),
                resolution = COALESCE($2, resolution),
                resolved_at = CASE WHEN $1 = 'resolved' THEN NOW() ELSE resolved_at END,
                updated_at = NOW()
            WHERE id = $3 RETURNING *;
          `, [status, resolution, ticketId]);
          if (updated.length === 0) return jsonResponse({ error: "Ticket introuvable" }, 404);
          await queryNeon("INSERT INTO audit_logs (user_id, action, entity, entity_id, details, created_at) VALUES ($1, 'UPDATE_TICKET', 'ticket', $2, $3, NOW());", [user.id, ticketId, JSON.stringify(body)]);
          if (body.resolution || status) {
            await notify(updated[0].user_id, "Réponse à votre demande · رد على طلبك", updated[0].subject, "info", "/student/support");
          }
          return jsonResponse(updated[0]);
        }

        // GET /api/admin/audit-logs
        if (url.pathname === "/api/admin/audit-logs" && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const limit = Math.min(500, Math.max(1, parseInt(url.searchParams.get("limit")) || 100));
          const logs = await queryNeon(`
            SELECT a.*, u.name as user_name
            FROM audit_logs a
            LEFT JOIN users u ON a.user_id = u.id
            ORDER BY a.created_at DESC
            LIMIT $1;
          `, [limit]);
          return jsonResponse(logs.map((l) => ({
            id: l.id,
            action: l.action,
            entity: l.entity,
            entityId: l.entity_id,
            details: l.details,
            ipAddress: l.ip_address,
            userAgent: l.user_agent,
            userId: l.user_id,
            userName: l.user_name ?? "Système",
            createdAt: l.created_at ? new Date(l.created_at).toISOString() : new Date().toISOString(),
          })));
        }

        // GET /api/categories
        if (url.pathname === "/api/categories" && request.method === "GET") {
          const cats = await queryNeon('SELECT id, name, description, created_at as "createdAt" FROM categories ORDER BY id ASC;');
          return jsonResponse(cats.map((c) => ({
            id: c.id,
            name: c.name,
            description: c.description ?? null,
            createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString(),
          })));
        }

        // POST /api/categories
        if (url.pathname === "/api/categories" && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const { name, description } = await readJson(request);
          if (!name?.trim()) return jsonResponse({ error: "Nom requis" }, 400);
          const inserted = await queryNeon(
            'INSERT INTO categories (name, description, created_at) VALUES ($1, $2, NOW()) RETURNING id, name, description, created_at as "createdAt";',
            [name.trim(), description?.trim() || null]
          );
          return jsonResponse(inserted[0], 201);
        }

        // DELETE /api/categories/:id
        const catDelMatch = url.pathname.match(/^\/api\/categories\/(\d+)$/);
        if (catDelMatch && request.method === "DELETE") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const catId = parseInt(catDelMatch[1]);
          await queryNeon("DELETE FROM categories WHERE id = $1;", [catId]);
          return jsonResponse({ success: true, message: "Catégorie supprimée" });
        }

        // GET /api/admin/settings
        if (url.pathname === "/api/admin/settings" && request.method === "GET") {
          const settings = await queryNeon("SELECT * FROM platform_settings LIMIT 1;");
          if (settings.length === 0) {
            return jsonResponse({
              platformName: "Tamayuz",
              platformEmail: "contact@tamayuz.dz",
              defaultCurrency: "DZD",
              maxCoursesPerCoach: "10",
              requireCoachApproval: true,
              requireAdApproval: true,
              allowFreeCoachRegistration: true,
              maintenanceMode: false,
            });
          }
          const s = settings[0];
          return jsonResponse({
            id: s.id,
            platformName: s.platform_name,
            platformEmail: s.platform_email,
            defaultCurrency: s.default_currency,
            maxCoursesPerCoach: s.max_courses_per_coach,
            requireCoachApproval: s.require_coach_approval,
            requireAdApproval: s.require_ad_approval,
            allowFreeCoachRegistration: s.allow_free_coach_registration,
            maintenanceMode: s.maintenance_mode,
          });
        }

        // PATCH /api/admin/settings & PUT /api/admin/settings
        if (url.pathname === "/api/admin/settings" && (request.method === "PATCH" || request.method === "PUT")) {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const body = await readJson(request);
          await queryNeon("INSERT INTO platform_settings (updated_at) SELECT NOW() WHERE NOT EXISTS (SELECT 1 FROM platform_settings);");
          const updated = await queryNeon(`
            UPDATE platform_settings
            SET platform_name = COALESCE($1, platform_name),
                platform_email = COALESCE($2, platform_email),
                default_currency = COALESCE($3, default_currency),
                default_commission_rate = COALESCE($4, default_commission_rate),
                max_courses_per_coach = COALESCE($5, max_courses_per_coach),
                require_coach_approval = COALESCE($6, require_coach_approval),
                require_ad_approval = COALESCE($7, require_ad_approval),
                allow_free_coach_registration = COALESCE($8, allow_free_coach_registration),
                maintenance_mode = COALESCE($9, maintenance_mode),
                updated_at = NOW()
            WHERE id = (SELECT id FROM platform_settings LIMIT 1)
            RETURNING *;
          `, [
            body.platformName,
            body.platformEmail,
            body.defaultCurrency,
            body.defaultCommissionRate,
            body.maxCoursesPerCoach,
            body.requireCoachApproval,
            body.requireAdApproval,
            body.allowFreeCoachRegistration,
            body.maintenanceMode,
          ]);
          return jsonResponse(updated[0]);
        }

        // GET /api/admin/announcements
        if (url.pathname === "/api/admin/announcements" && request.method === "GET") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const ads = await queryNeon(`
            SELECT a.id, a.title, a.content, a.type, a.image_url as "imageUrl",
                   a.is_published as "isPublished", a.is_pinned as "isPinned", a.is_approved as "isApproved",
                   a.author_id as "authorId", COALESCE(u.name, 'Admin') as "authorName",
                   a.created_at as "createdAt", a.expires_at as "expiresAt"
            FROM announcements a
            LEFT JOIN users u ON a.author_id = u.id
            ORDER BY a.created_at DESC;
          `);
          return jsonResponse(ads.map((a) => ({
            id: a.id,
            title: a.title,
            content: a.content,
            type: a.type,
            imageUrl: a.imageUrl,
            isPublished: !!a.isPublished,
            isPinned: !!a.isPinned,
            isApproved: !!a.isApproved,
            authorId: a.authorId,
            authorName: a.authorName,
            createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : new Date().toISOString(),
            expiresAt: a.expiresAt ? new Date(a.expiresAt).toISOString() : null,
          })));
        }

        // POST /api/announcements
        if (url.pathname === "/api/announcements" && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role === "student") return jsonResponse({ error: "Non autorisé" }, 403);
          const body = await readJson(request);
          const { title, content, imageUrl, type, isPinned, isPublished, isApproved, expiresAt } = body;
          if (!title?.trim() || !content?.trim()) return jsonResponse({ error: "Titre et contenu requis" }, 400);

          const inserted = await queryNeon(`
            INSERT INTO announcements (author_id, title, content, image_url, type, is_pinned, is_published, is_approved, expires_at, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
            RETURNING *;
          `, [
            user.id,
            title.trim(),
            content.trim(),
            safeUrl(imageUrl),
            type || "announcement",
            !!isPinned,
            user.role === "admin" ? (isPublished !== false) : false,
            user.role === "admin" ? (isApproved !== false) : false,
            expiresAt ? new Date(expiresAt) : null,
          ]);
          return jsonResponse(inserted[0], 201);
        }

        // PATCH /api/admin/announcements/:id/approve
        const adApproveMatch = url.pathname.match(/^\/api\/admin\/announcements\/(\d+)\/approve$/);
        if (adApproveMatch && request.method === "PATCH") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(adApproveMatch[1]);
          await queryNeon("UPDATE announcements SET is_approved = true, is_published = true, updated_at = NOW() WHERE id = $1;", [id]);
          return jsonResponse({ success: true, message: "Annonce approuvée" });
        }

        // PATCH / PUT /api/admin/announcements/:id
        const adUpdateMatch = url.pathname.match(/^\/api\/admin\/announcements\/(\d+)$/);
        if (adUpdateMatch && (request.method === "PATCH" || request.method === "PUT")) {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(adUpdateMatch[1]);
          const body = await readJson(request);
          const updated = await queryNeon(`
            UPDATE announcements
            SET title = COALESCE($1, title),
                content = COALESCE($2, content),
                type = COALESCE($3, type),
                is_pinned = COALESCE($4, is_pinned),
                is_published = COALESCE($5, is_published),
                is_approved = COALESCE($6, is_approved),
                updated_at = NOW()
            WHERE id = $7
            RETURNING *;
          `, [body.title, body.content, body.type, body.isPinned, body.isPublished, body.isApproved, id]);
          return jsonResponse(updated[0]);
        }

        // DELETE /api/admin/announcements/:id
        if (adUpdateMatch && request.method === "DELETE") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(adUpdateMatch[1]);
          await queryNeon("DELETE FROM announcements WHERE id = $1;", [id]);
          return jsonResponse({ success: true, message: "Annonce supprimée" });
        }

        // GET /api/admin/certificate-templates & GET /api/certificate-templates
        if ((url.pathname === "/api/admin/certificate-templates" || url.pathname === "/api/certificate-templates") && request.method === "GET") {
          const templates = await queryNeon("SELECT * FROM certificate_templates ORDER BY is_default DESC, id ASC;");
          return jsonResponse(templates.map((t) => ({
            id: t.id,
            name: t.name,
            description: t.description,
            primaryColor: t.primary_color,
            accentColor: t.accent_color,
            logoUrl: t.logo_url,
            backgroundUrl: t.background_url,
            layout: t.layout,
            customTitleText: t.custom_title_text,
            signatureTitle: t.signature_title,
            fontFamily: t.font_family,
            isDefault: t.is_default,
            isActive: t.is_active,
          })));
        }

        // POST /api/admin/certificate-templates
        if ((url.pathname === "/api/admin/certificate-templates" || url.pathname === "/api/certificate-templates") && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const body = await readJson(request);
          const inserted = await queryNeon(`
            INSERT INTO certificate_templates (name, description, primary_color, accent_color, logo_url, background_url, layout, custom_title_text, signature_title, font_family, is_default, is_active, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, NOW())
            RETURNING *;
          `, [
            body.name, body.description || null, body.primaryColor || "#1e293b",
            body.accentColor || "#3b82f6", safeUrl(body.logoUrl), safeUrl(body.backgroundUrl),
            JSON.stringify(body.layout ?? "classic"), body.customTitleText || "Certificat de Réussite",
            body.signatureTitle || "Directrice Pédagogique", body.fontFamily || "Inter",
            !!body.isDefault
          ]);
          return jsonResponse(inserted[0], 201);
        }

        // PUT /api/admin/certificate-templates/:id
        const certTplMatch = url.pathname.match(/^\/api\/admin\/certificate-templates\/(\d+)$/);
        if (certTplMatch && request.method === "PUT") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(certTplMatch[1]);
          const body = await readJson(request);
          const updated = await queryNeon(`
            UPDATE certificate_templates
            SET name = COALESCE($1, name), description = COALESCE($2, description),
                primary_color = COALESCE($3, primary_color), accent_color = COALESCE($4, accent_color),
                logo_url = COALESCE($5, logo_url), background_url = COALESCE($6, background_url),
                layout = COALESCE($7, layout), custom_title_text = COALESCE($8, custom_title_text),
                signature_title = COALESCE($9, signature_title), font_family = COALESCE($10, font_family),
                is_default = COALESCE($11, is_default)
            WHERE id = $12
            RETURNING *;
          `, [body.name, body.description, body.primaryColor, body.accentColor, safeUrl(body.logoUrl), safeUrl(body.backgroundUrl), body.layout == null ? null : JSON.stringify(body.layout), body.customTitleText, body.signatureTitle, body.fontFamily, body.isDefault, id]);
          return jsonResponse(updated[0]);
        }

        // DELETE /api/admin/certificate-templates/:id
        if (certTplMatch && request.method === "DELETE") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(certTplMatch[1]);
          await queryNeon("DELETE FROM certificate_templates WHERE id = $1;", [id]);
          return jsonResponse({ success: true, message: "Modèle supprimé" });
        }

        // GET /api/admin/knowledge-base
        if (url.pathname === "/api/admin/knowledge-base" && request.method === "GET") {
          const kb = await queryNeon("SELECT * FROM knowledge_base ORDER BY \"order\" ASC, created_at DESC;");
          return jsonResponse(kb);
        }

        // POST /api/admin/knowledge-base
        if (url.pathname === "/api/admin/knowledge-base" && request.method === "POST") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const body = await readJson(request);
          const inserted = await queryNeon(`
            INSERT INTO knowledge_base (title, content, category, author_id, is_published, "order", created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
            RETURNING *;
          `, [body.title, body.content, body.category || "general", user.id, body.isPublished !== false, body.order || 0]);
          return jsonResponse(inserted[0], 201);
        }

        // PUT /api/admin/knowledge-base/:id
        const kbAdminMatch = url.pathname.match(/^\/api\/admin\/knowledge-base\/(\d+)$/);
        if (kbAdminMatch && request.method === "PUT") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(kbAdminMatch[1]);
          const body = await readJson(request);
          const updated = await queryNeon(`
            UPDATE knowledge_base
            SET title = COALESCE($1, title), content = COALESCE($2, content),
                category = COALESCE($3, category), is_published = COALESCE($4, is_published),
                "order" = COALESCE($5, "order"), updated_at = NOW()
            WHERE id = $6
            RETURNING *;
          `, [body.title, body.content, body.category, body.isPublished, body.order, id]);
          return jsonResponse(updated[0]);
        }

        // DELETE /api/admin/knowledge-base/:id
        if (kbAdminMatch && request.method === "DELETE") {
          const user = await getAuthUser(request);
          if (!user || user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);
          const id = parseInt(kbAdminMatch[1]);
          await queryNeon("DELETE FROM knowledge_base WHERE id = $1;", [id]);
          return jsonResponse({ success: true, message: "Article supprimé" });
        }

        // GET /api/knowledge-base (Public Help Center)
        if (url.pathname === "/api/knowledge-base" && request.method === "GET") {
          const category = url.searchParams.get("category");
          const search = url.searchParams.get("search");

          let query = "SELECT kb.*, u.name as \"authorName\" FROM knowledge_base kb LEFT JOIN users u ON kb.author_id = u.id WHERE kb.is_published = true";
          const params = [];

          if (category && category !== "all") {
            params.push(category);
            query += ` AND kb.category = $${params.length}`;
          }

          if (search && search.trim()) {
            params.push(`%${search.trim().toLowerCase()}%`);
            query += ` AND (LOWER(kb.title) LIKE $${params.length} OR LOWER(kb.content) LIKE $${params.length})`;
          }

          query += ' ORDER BY kb."order" ASC, kb.created_at DESC;';
          const kb = await queryNeon(query, params);
          return jsonResponse(kb.map((a) => ({
            id: a.id,
            authorName: a.authorName,
            title: a.title,
            content: a.content,
            category: a.category,
            viewCount: a.view_count ?? 0,
            createdAt: a.created_at ? new Date(a.created_at).toISOString() : new Date().toISOString(),
          })));
        }

        // GET /api/knowledge-base/:id
        const kbSingleMatch = url.pathname.match(/^\/api\/knowledge-base\/(\d+)$/);
        if (kbSingleMatch && request.method === "GET") {
          const id = parseInt(kbSingleMatch[1]);
          await queryNeon("UPDATE knowledge_base SET view_count = COALESCE(view_count, 0) + 1 WHERE id = $1;", [id]);
          const rows = await queryNeon("SELECT kb.*, u.name as \"authorName\" FROM knowledge_base kb LEFT JOIN users u ON kb.author_id = u.id WHERE kb.id = $1 AND kb.is_published = true LIMIT 1;", [id]);
          if (rows.length === 0) return jsonResponse({ error: "Article introuvable" }, 404);
          const a = rows[0];
          return jsonResponse({
            id: a.id,
            authorName: a.authorName,
            title: a.title,
            content: a.content,
            category: a.category,
            viewCount: a.view_count ?? 0,
            createdAt: a.created_at ? new Date(a.created_at).toISOString() : new Date().toISOString(),
          });
        }

        // ==========================================
        // CENTRES
        // ==========================================
        const CENTER_COLUMNS = 'c.id, c.name, c.description, c.address, c.phone, c.email, c.is_active AS "isActive", c.created_at AS "createdAt"';

        // GET /api/admin/centers & GET /api/centers
        if ((url.pathname === "/api/admin/centers" || url.pathname === "/api/centers") && request.method === "GET") {
          const centers = await queryNeon(`
            SELECT ${CENTER_COLUMNS},
                   (SELECT COUNT(*)::int FROM users u WHERE u.center_id = c.id AND u.role = 'coach') AS "coachCount",
                   (SELECT COUNT(*)::int FROM courses co JOIN users u ON u.id = co.coach_id WHERE u.center_id = c.id) AS "courseCount",
                   (SELECT COUNT(*)::int FROM courses co JOIN users u ON u.id = co.coach_id WHERE u.center_id = c.id AND co.is_published = true) AS "publishedCourseCount",
                   (SELECT COUNT(DISTINCT e.user_id)::int FROM enrollments e JOIN courses co ON co.id = e.course_id JOIN users u ON u.id = co.coach_id WHERE u.center_id = c.id) AS "studentCount"
            FROM centers c ORDER BY c.name ASC;`);
          return jsonResponse(centers.map(({ coachCount, courseCount, publishedCourseCount, studentCount, ...center }) => ({
            ...center, stats: { coachCount, courseCount, publishedCourseCount, studentCount },
          })));
        }

        const centerMatch = url.pathname.match(/^\/api\/centers\/(\d+)(\/analysis)?$/);
        const centerAssignMatch = url.pathname.match(/^\/api\/centers\/coaches\/(\d+)\/assign$/);
        if (centerMatch || centerAssignMatch || (url.pathname === "/api/centers" && request.method === "POST")) {
          const user = await requireUser(request);
          if (user.role !== "admin") return jsonResponse({ error: "Non autorisé" }, 403);

          // GET /api/centers/:id/analysis
          if (centerMatch?.[2] && request.method === "GET") {
            const id = parseInt(centerMatch[1]);
            const [[center], coaches] = await Promise.all([
              queryNeon(`SELECT ${CENTER_COLUMNS} FROM centers c WHERE c.id = $1 LIMIT 1;`, [id]),
              queryNeon(`
                SELECT u.id, u.name, u.email, u.is_approved AS "isApproved", u.avatar_url AS "avatarUrl",
                       (SELECT COUNT(*)::int FROM courses co WHERE co.coach_id = u.id) AS "courseCount",
                       (SELECT COUNT(*)::int FROM courses co WHERE co.coach_id = u.id AND co.is_published = true) AS "publishedCourseCount",
                       (SELECT COUNT(DISTINCT e.user_id)::int FROM enrollments e JOIN courses co ON co.id = e.course_id WHERE co.coach_id = u.id) AS "studentCount"
                FROM users u WHERE u.center_id = $1 AND u.role = 'coach' ORDER BY u.name;`, [id]),
            ]);
            if (!center) return jsonResponse({ error: "Centre introuvable" }, 404);
            const sum = (key) => coaches.reduce((total, coach) => total + coach[key], 0);
            return jsonResponse({
              center,
              stats: { coachCount: coaches.length, courseCount: sum("courseCount"), publishedCourseCount: sum("publishedCourseCount"), studentCount: sum("studentCount") },
              coaches,
            });
          }

          // PATCH /api/centers/coaches/:id/assign
          if (centerAssignMatch && request.method === "PATCH") {
            const coachId = parseInt(centerAssignMatch[1]);
            const { centerId = null } = await readJson(request);
            const [updated] = await queryNeon(
              `UPDATE users SET center_id = $1::int
               WHERE id = $2 AND role = 'coach' AND ($1::int IS NULL OR EXISTS (SELECT 1 FROM centers WHERE id = $1::int))
               RETURNING id, name, center_id AS "centerId";`, [centerId, coachId]);
            if (!updated) return jsonResponse({ error: "Formateur ou centre introuvable" }, 404);
            await audit(request, user.id, "ASSIGN_COACH_CENTER", "user", coachId, { centerId });
            return jsonResponse(updated);
          }

          // POST /api/centers
          if (!centerMatch && !centerAssignMatch) {
            const body = await readJson(request);
            if (!text(body.name, 200)) return jsonResponse({ error: "Nom du centre requis" }, 400);
            const [center] = await queryNeon(
              `INSERT INTO centers AS c (name, description, address, phone, email, is_active, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) RETURNING ${CENTER_COLUMNS};`,
              [text(body.name, 200), text(body.description, 5000), text(body.address, 500), text(body.phone, 40), text(body.email, 254), body.isActive !== false]);
            return jsonResponse(center, 201);
          }

          // PUT /api/centers/:id
          if (centerMatch && !centerMatch[2] && request.method === "PUT") {
            const body = await readJson(request);
            const [center] = await queryNeon(
              `UPDATE centers c
               SET name = COALESCE($1, name), description = COALESCE($2, description), address = COALESCE($3, address),
                   phone = COALESCE($4, phone), email = COALESCE($5, email), is_active = COALESCE($6, is_active), updated_at = NOW()
               WHERE c.id = $7 RETURNING ${CENTER_COLUMNS};`,
              [text(body.name, 200), text(body.description, 5000), text(body.address, 500), text(body.phone, 40), text(body.email, 254),
               typeof body.isActive === "boolean" ? body.isActive : null, parseInt(centerMatch[1])]);
            if (!center) return jsonResponse({ error: "Centre introuvable" }, 404);
            return jsonResponse(center);
          }

          // DELETE /api/centers/:id
          if (centerMatch && !centerMatch[2] && request.method === "DELETE") {
            await queryNeon("DELETE FROM centers WHERE id = $1;", [parseInt(centerMatch[1])]);
            return jsonResponse({ success: true, message: "Centre supprimé" });
          }
        }

        // Default 404 for any other API endpoint (Prevents returning object that breaks frontend Array.map)
        return jsonResponse({ error: `Route API non trouvée : ${url.pathname}` }, 404);
      } catch (err) {
        if (err instanceof HttpError) return jsonResponse({ error: err.message }, err.status);
        // Le détail technique reste dans les journaux, jamais dans la réponse.
        console.error(`${request.method} ${url.pathname} :`, err.message);
        if (err.code === "23505") return jsonResponse({ error: "Cet élément existe déjà." }, 409);
        if (/^(22|23)/.test(err.code ?? "")) return jsonResponse({ error: "Données invalides." }, 400);
        return jsonResponse({ error: "Une erreur est survenue. Réessayez dans un instant." }, 500);
      }
    }

    // 2. Static Asset Delivery via Cloudflare Assets
    return env.ASSETS.fetch(request);
  },
};
