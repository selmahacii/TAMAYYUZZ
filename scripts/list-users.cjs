const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const users = await pool.query('SELECT id, name, email, role FROM users ORDER BY id ASC;');
  console.log(users.rows);
  await pool.end();
}

main().catch(console.error);
