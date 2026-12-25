import bcrypt from "bcrypt";
import { createHash, pbkdf2 as pbkdf2Cb, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Même format que worker.js : pbkdf2$itérations$sel$empreinte
const ITERATIONS = 20000;
const pbkdf2 = promisify(pbkdf2Cb);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await pbkdf2(password, salt, ITERATIONS, 32, "sha256");
  return `pbkdf2$${ITERATIONS}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (stored.startsWith("pbkdf2$")) {
    const [, iterations, salt, expected] = stored.split("$");
    const b = Buffer.from(expected, "base64");
    const a = await pbkdf2(password, Buffer.from(salt, "base64"), Number(iterations), b.length, "sha256");
    return timingSafeEqual(a, b);
  }
  if (stored.startsWith("sha256$")) return stored === `sha256$${createHash("sha256").update(password).digest("hex")}`;
  return bcrypt.compare(password, stored).catch(() => false);
}
