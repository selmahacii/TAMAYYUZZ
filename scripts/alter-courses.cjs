const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  console.log('Altering courses table...');
  await pool.query(`
    ALTER TABLE courses 
    ADD COLUMN IF NOT EXISTS faq json DEFAULT '[]'::json,
    ADD COLUMN IF NOT EXISTS promo_video_url text;
  `);
  console.log('Columns added successfully.');
  
  // Verify
  const res = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'courses' AND column_name IN ('faq', 'promo_video_url');
  `);
  console.log('Verified columns:', res.rows);
  await pool.end();
}

main().catch(console.error);
