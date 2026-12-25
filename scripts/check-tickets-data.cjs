const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const existing = await pool.query('SELECT * FROM tickets;');
  console.log('Existing tickets count:', existing.rows.length);
  console.log('Existing tickets:', existing.rows);

  const users = await pool.query('SELECT id, name, email, role FROM users LIMIT 10;');
  console.log('Available users for tickets:', users.rows);

  await pool.end();
}

main().catch(console.error);
