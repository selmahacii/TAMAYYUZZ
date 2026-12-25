const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  const p = await pool.query('SELECT DISTINCT user_id FROM purchases;');
  const e = await pool.query('SELECT DISTINCT user_id FROM enrollments;');
  const t = await pool.query('SELECT DISTINCT user_id FROM tickets;');
  console.log('Users with purchases:', p.rows.map(r => r.user_id));
  console.log('Users with enrollments:', e.rows.map(r => r.user_id));
  console.log('Users with tickets:', t.rows.map(r => r.user_id));
  await pool.end();
}
run().catch(console.error);
