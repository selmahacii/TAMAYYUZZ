const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  await pool.query(
    "UPDATE courses SET image_url = $1 WHERE id = 24",
    ["https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80"]
  );
  console.log("Course 24 image updated successfully");
  await pool.end();
}

main().catch(err => {
  console.error(err);
  pool.end();
});
