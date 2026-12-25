if (!process.env.DATABASE_URL) {
  console.error("Définissez DATABASE_URL avant de lancer ce script.");
  process.exit(1);
}

const NEON_HOST = new URL(process.env.DATABASE_URL).hostname.replace("-pooler", "");
const NEON_CONN = process.env.DATABASE_URL;

async function queryNeon(sql, params = []) {
  const res = await fetch(`https://${NEON_HOST}/sql`, {
    method: "POST",
    headers: {
      "Neon-Connection-String": NEON_CONN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql, params }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Neon error (${res.status}): ${err}`);
  }
  const data = await res.json();
  return data.rows ?? [];
}

async function check() {
  const rows = await queryNeon(`SELECT column_name FROM information_schema.columns WHERE table_name = 'announcements';`);
  console.log('announcements columns:', rows.map(r => r.column_name));
}

check().catch(console.error);
