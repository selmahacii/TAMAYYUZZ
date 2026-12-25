import worker from "../worker.js";
if (!process.env.ACCOUNT_PASSWORD) {
  console.error("Définissez ACCOUNT_PASSWORD (mot de passe du compte) avant de lancer ce script.");
  process.exit(1);
}


async function simulateRequest(path, method = "GET", headers = {}, body = null) {
  const req = new Request(`https://tamayyuzz.selmahacijob.workers.dev${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const res = await worker.fetch(req, {});
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
}

let passed = 0;
let failed = 0;

function assert(condition, name, details = "") {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} - Details: ${details}`);
    failed++;
  }
}

async function run() {
  console.log("================================================================");
  console.log("TEST E2E DE LA NAVIGATION ET DES ROUTES API CORRESPONDANTES");
  console.log("================================================================\n");

  // 1. Authentification d'un etudiant
  console.log("--- 1. Authentification Etudiant ---");
  const loginRes = await simulateRequest("/api/auth/login", "POST", {}, {
    email: "student@tamayuz.dz",
    password: process.env.ACCOUNT_PASSWORD,
  });
  assert(loginRes.status === 200 && !!loginRes.data.token, "Connexion de l'etudiant reussie");
  const token = loginRes.data.token;
  const authHeaders = { Authorization: `Bearer ${token}` };

  // 2. Navigation "Accueil" & Catalogue
  console.log("\n--- 2. Route Navigation : Accueil & Cours ---");
  const coursesRes = await simulateRequest("/api/courses", "GET");
  assert(coursesRes.status === 200, "API Catalogue public retourne HTTP 200");
  assert(Array.isArray(coursesRes.data) && coursesRes.data.length > 0, "Le catalogue contient des cours actifs");

  // 3. Navigation "Sections" (Categories dynamiques)
  console.log("\n--- 3. Route Navigation : Sections / Categories ---");
  const catRes = await simulateRequest("/api/courses/categories", "GET");
  assert(catRes.status === 200, "API Sections/Categories retourne HTTP 200");
  assert(Array.isArray(catRes.data) && catRes.data.length >= 8, `Categories dynamiques completes (${catRes.data.length} categories)`);
  assert(catRes.data.includes("Technology") && catRes.data.includes("Finance") && catRes.data.includes("Marketing"), "Categories fondamentales presentes");

  // 4. Navigation "Formateurs & Experts"
  console.log("\n--- 4. Route Navigation : Formateurs & Experts (/api/coaches) ---");
  const coachesRes = await simulateRequest("/api/coaches", "GET");
  assert(coachesRes.status === 200, "API Formateurs & Experts (/api/coaches) retourne HTTP 200");
  assert(Array.isArray(coachesRes.data) && coachesRes.data.length > 0, `Liste des formateurs agreés retournee (${coachesRes.data.length} formateurs)`);
  const firstCoach = coachesRes.data[0];
  assert(!!firstCoach.name && !!firstCoach.domain && firstCoach.coursesCount !== undefined, "Structure du profil formateur conforme (nom, domaine, nb cours)");

  // 4.b Detail d'un formateur
  const coachDetailRes = await simulateRequest(`/api/coaches/${firstCoach.id}`, "GET");
  assert(coachDetailRes.status === 200, `Consultation profil detaille du formateur #${firstCoach.id} retourne HTTP 200`);
  assert(Array.isArray(coachDetailRes.data.courses), "Les formations de ce formateur sont listees");

  // 5. Navigation "Livres Numeriques" (/api/books)
  console.log("\n--- 5. Route Navigation : Livres Numeriques (/api/books) ---");
  const booksRes = await simulateRequest("/api/books", "GET");
  assert(booksRes.status === 200, "API Livres Numeriques (/api/books) retourne HTTP 200");
  assert(Array.isArray(booksRes.data) && booksRes.data.length >= 5, `Catalogue de manuels et guides disponible (${booksRes.data.length} ouvrages)`);
  const firstBook = booksRes.data[0];
  assert(!!firstBook.title && !!firstBook.author && !!firstBook.pdfUrl, "Attributs essentiels du livre presents (titre, auteur, pdfUrl)");

  // 5.b Telechargement / Consultation du livre
  const downloadRes = await simulateRequest(`/api/books/${firstBook.id}/download`, "POST");
  assert(downloadRes.status === 200 && downloadRes.data.success === true, "Enregistrement du telechargement et acces au PDF valide");

  // 6. Navigation "Bibliotheque" personnelle de l'etudiant (/api/student/library)
  console.log("\n--- 6. Route Navigation : Bibliotheque Personnelle (/api/student/library) ---");
  const libRes = await simulateRequest("/api/student/library", "GET", authHeaders);
  console.log("libRes status:", libRes.status, "data:", JSON.stringify(libRes.data));
  assert(libRes.status === 200, "API Bibliotheque Etudiant (/api/student/library) retourne HTTP 200");
  assert(Array.isArray(libRes.data.courses), "La liste des formations suivies de l'etudiant est retournee");
  assert(Array.isArray(libRes.data.certificates), "La liste des certificats de l'etudiant est retournee");

  // 7. Navigation "Support & Aide" (/api/tickets/my)
  console.log("\n--- 7. Route Navigation : Support & Aide (/api/tickets/my) ---");
  const ticketsRes = await simulateRequest("/api/tickets/my", "GET", authHeaders);
  assert(ticketsRes.status === 200, "API Support & Tickets (/api/tickets/my) retourne HTTP 200");
  assert(Array.isArray(ticketsRes.data), "Historique des demandes de support valide");

  // 8. Cloche des Notifications (/api/notifications)
  console.log("\n--- 8. Route Navigation : Notifications (/api/notifications) ---");
  const notifRes = await simulateRequest("/api/notifications", "GET", authHeaders);
  assert(notifRes.status === 200, "API Notifications (/api/notifications) retourne HTTP 200");
  assert(notifRes.data.unreadCount !== undefined, `Compteur de notifications non lues present (${notifRes.data.unreadCount})`);

  // ----------------------------------------------------------------
  // BILAN
  // ----------------------------------------------------------------
  console.log("\n================================================================");
  console.log(`TOTAL TESTS NAVIGATION : ${passed} VALIDES / ${failed} REJETES`);
  console.log("================================================================");

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Erreur inattendue :", err);
  process.exit(1);
});
