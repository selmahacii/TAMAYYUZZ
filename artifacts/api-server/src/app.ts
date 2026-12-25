import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import router from "./routes";
import { logger } from "./lib/logger";
import { UPLOADS_DIR } from "./routes/uploads";
import { getPlatformSettings } from "./lib/settingsCache";
import { JWT_SECRET } from "./middlewares/auth";

const MAINTENANCE_ALLOWLIST = ["/api/healthz", "/api/auth/login", "/api/admin/settings"];

async function maintenanceGate(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (MAINTENANCE_ALLOWLIST.some((p) => (req.baseUrl + req.path).startsWith(p))) { next(); return; }

  const settings = await getPlatformSettings();
  if (!settings.maintenanceMode) { next(); return; }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(authHeader.slice(7), JWT_SECRET, { algorithms: ["HS256"] }) as unknown as { sub: number };
      const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, payload.sub));
      if (user?.role === "admin") { next(); return; }
    } catch { /* fall through to maintenance response */ }
  }

  res.status(503).json({ error: "La plateforme est actuellement en maintenance. Veuillez réessayer plus tard." });
}

const app: Express = express();
app.disable("x-powered-by");
// Un seul proxy (l'hébergeur) devant nous : req.ip devient fiable et non falsifiable.
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// Même origine par défaut ; CORS_ORIGINS autorise d'autres sites (séparés par des virgules).
const allowedOrigins = (process.env.CORS_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : false }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use(
  express.json({ limit: "1mb" }),
);
app.use(express.urlencoded({ extended: true }));

app.use("/api/uploads", express.static(UPLOADS_DIR));
// Pas de paiement pour le moment : les routes financières restantes sont fermées.
app.use(/^\/api\/(admin|coach)\/(purchases|invoices|commissions|price-requests)(\/|$)/, (_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use("/api", maintenanceGate, router);

export default app;
