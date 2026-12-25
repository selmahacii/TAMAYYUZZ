// Définit un nouveau mot de passe pour un compte.
// Utilisation : DATABASE_URL, ACCOUNT_EMAIL et ACCOUNT_PASSWORD dans l'environnement, puis
//   node scripts/set-password.mjs
import bcrypt from "bcryptjs";

const { DATABASE_URL, ACCOUNT_EMAIL, ACCOUNT_PASSWORD } = process.env;
if (!DATABASE_URL || !ACCOUNT_EMAIL || !ACCOUNT_PASSWORD) {
  console.error("Définissez DATABASE_URL, ACCOUNT_EMAIL et ACCOUNT_PASSWORD.");
  process.exit(1);
}
if (ACCOUNT_PASSWORD.length < 8) {
  console.error("Le mot de passe doit contenir au moins 8 caractères.");
  process.exit(1);
}

const host = new URL(DATABASE_URL).hostname.replace("-pooler", "");
const res = await fetch(`https://${host}/sql`, {
  method: "POST",
  headers: { "Neon-Connection-String": DATABASE_URL, "Content-Type": "application/json" },
  body: JSON.stringify({
    query: "UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE LOWER(email) = LOWER($2) RETURNING name, role;",
    params: [await bcrypt.hash(ACCOUNT_PASSWORD, 10), ACCOUNT_EMAIL.trim()],
  }),
});
if (!res.ok) {
  console.error(`Échec de la base (${res.status}).`);
  process.exit(1);
}
const { rows } = await res.json();
if (rows.length === 0) {
  console.error("Aucun compte avec cette adresse email.");
  process.exit(1);
}
console.log(`Mot de passe mis à jour pour ${rows[0].name} (${rows[0].role}).`);
