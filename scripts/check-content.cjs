const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const ch = await pool.query('SELECT count(*) FROM chapters;');
  const ls = await pool.query('SELECT count(*) FROM lessons;');
  console.log('Chapters count:', ch.rows[0].count);
  console.log('Lessons count:', ls.rows[0].count);

  const sampleLessons = await pool.query('SELECT id, course_id, chapter_id, title, type, duration_minutes FROM lessons LIMIT 5;');
  console.log('Sample lessons:', sampleLessons.rows);
  await pool.end();
}

main().catch(console.error);
