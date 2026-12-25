const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const catCols = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'categories' ORDER BY ordinal_position"
  );
  console.log("Categories columns:", catCols.rows);

  const cats = await pool.query("SELECT * FROM categories ORDER BY id ASC");
  console.log("Categories rows:", cats.rows);

  await pool.end();
}

main().catch(err => {
  console.error(err);
  pool.end();
});
