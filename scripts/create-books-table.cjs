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

async function run() {
  console.log("Creation de la table books si necessaire...");
  await queryNeon(`
    CREATE TABLE IF NOT EXISTS books (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      title_ar TEXT,
      author TEXT NOT NULL,
      author_ar TEXT,
      category TEXT NOT NULL,
      description TEXT,
      description_ar TEXT,
      cover_url TEXT,
      pdf_url TEXT,
      pages_count INT DEFAULT 100,
      file_size_mb NUMERIC(5,2) DEFAULT 2.50,
      is_free BOOLEAN DEFAULT true,
      price NUMERIC(10,2) DEFAULT 0.00,
      download_count INT DEFAULT 0,
      country TEXT DEFAULT 'all',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  console.log("Insertion des livres numeriques de reference...");
  const existing = await queryNeon(`SELECT COUNT(*)::int as count FROM books;`);
  if (existing[0]?.count === 0) {
    const sampleBooks = [
      {
        title: "Méthodologie de la Recherche Académique et Thèse Universitaire",
        title_ar: "منهجية البحث الأكاديمي وإعداد الأطروحة الجامعية",
        author: "Pr. Belkacem Mostefaoui",
        author_ar: "أ.د. بلقاسم مصطفاوي",
        category: "Academic Research",
        description: "Guide méthodologique complet pour la rédaction des mémoires de master et thèses de doctorat.",
        description_ar: "دليل منهجي شامل لإعداد وكتابة مذكرات الماستر وأطروحات الدكتوراه وفق المعايير الأكاديمية.",
        cover_url: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&auto=format&fit=crop&q=80",
        pdf_url: "/docs/recherche_academique.pdf",
        pages_count: 240,
        file_size_mb: 4.8,
        is_free: true,
        price: 0,
        download_count: 342,
        country: "dz"
      },
      {
        title: "Fondamentaux de la Pédagogie Moderne et Sciences de l'Éducation",
        title_ar: "أسس التربية والتعليم الحديث في العصر الرقمي",
        author: "Dr. Fatima Zohra Mansouri",
        author_ar: "د. فاطمة الزهراء منصوري",
        category: "Personal Development",
        description: "Principes directeurs de l'accompagnement pédagogique contemporain et de la transmission du savoir.",
        description_ar: "المبادئ التوجيهية للتدريس الفعال والمرافقة التربوية المعاصرة في المؤسسات التعليمية.",
        cover_url: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80",
        pdf_url: "/docs/pedagogie_moderne.pdf",
        pages_count: 185,
        file_size_mb: 3.2,
        is_free: true,
        price: 0,
        download_count: 512,
        country: "all"
      },
      {
        title: "Analyse Statistique de Données Appliquée avec R et SPSS",
        title_ar: "التحليل الإحصائي التطبيقي للبيانات باستخدام البرمجيات الحديثة",
        author: "Dr. Ahmed Benalia",
        author_ar: "د. أحمد بن علية",
        category: "Technology",
        description: "Manuel pratique pour chercheurs : tests d'hypothèses, régressions et modélisations multivariées.",
        description_ar: "مرجع عملي للباحثين والمهنيين لاختبار الفرضيات والنمذجة الإحصائية المتقدمة للبيانات.",
        cover_url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80",
        pdf_url: "/docs/analyse_statistique.pdf",
        pages_count: 310,
        file_size_mb: 6.5,
        is_free: true,
        price: 0,
        download_count: 289,
        country: "dz"
      },
      {
        title: "Management Stratégique et Pilotage des Organisations en Algérie",
        title_ar: "الإدارة الاستراتيجية وقيادة المؤسسات الاقتصادية",
        author: "Mme Radia Renane",
        author_ar: "أ. راضية رنان",
        category: "Management",
        description: "Outils de gouvernance, tableaux de bord de gestion et pilotage de la croissance des PME.",
        description_ar: "أدوات التسيير الحديث ولوحات القيادة الاستراتيجية لنمو المؤسسات في السوق المحلي.",
        cover_url: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80",
        pdf_url: "/docs/management_strategique.pdf",
        pages_count: 220,
        file_size_mb: 4.1,
        is_free: true,
        price: 0,
        download_count: 420,
        country: "dz"
      },
      {
        title: "Intelligence Artificielle et Ingénierie des Prompts pour la Recherche",
        title_ar: "الذكاء الاصطناعي وهندسة الأوامر في البحث العلمي",
        author: "Ing. Selma Haci",
        author_ar: "م. سلمى حاسي",
        category: "Technology",
        description: "Méthodes éthiques et pratiques pour intégrer les modèles de langage dans le travail académique.",
        description_ar: "الطرق الأخلاقية والتطبيقية لتوظيف نماذج الذكاء الاصطناعي في تسريع البحث العلمي والابتكار.",
        cover_url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
        pdf_url: "/docs/ia_recherche.pdf",
        pages_count: 160,
        file_size_mb: 2.9,
        is_free: true,
        price: 0,
        download_count: 678,
        country: "all"
      }
    ];

    for (const b of sampleBooks) {
      await queryNeon(`
        INSERT INTO books (title, title_ar, author, author_ar, category, description, description_ar, cover_url, pdf_url, pages_count, file_size_mb, is_free, price, download_count, country)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);
      `, [
        b.title, b.title_ar, b.author, b.author_ar, b.category, b.description, b.description_ar,
        b.cover_url, b.pdf_url, b.pages_count, b.file_size_mb, b.is_free, b.price, b.download_count, b.country
      ]);
    }
    console.log("5 livres numeriques inseres avec succes !");
  } else {
    console.log(`Table books contient deja ${existing[0].count} livres.`);
  }
}

run().catch(console.error);
