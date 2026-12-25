const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const enums = await pool.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname IN ('ticket_status', 'ticket_priority', 'ticket_category', 'user_role')
    ORDER BY t.typname, e.enumsortorder;
  `);
  console.log('Enums:', enums.rows);
  await pool.end();
}

main().catch(console.error);
