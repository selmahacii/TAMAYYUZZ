import { StudentLayout } from "@/components/student/StudentLayout";
import { useI18n } from "@/i18n";
import {
  GraduationCap, Award, Users, BookOpen, ShieldCheck, CheckCircle2,
  Globe, Compass, Target, Sparkles, Building2
} from "lucide-react";
import { TamayuzDigitalLogo } from "@/components/shared/TamayuzDigitalLogo";

export default function AboutPage() {
  const { lang, isRTL } = useI18n();

  const pillars = [
    {
      title: { ar: "المعرفة (Savoir)", fr: "Le Savoir", en: "Knowledge" }[lang],
      desc: {
        ar: "محتوى أكاديمي وتطبيقي متميز صممه كبار الأساتذة والخبراء الجزائريين والعرب وفق معايير الجودة العلمية.",
        fr: "Des programmes académiques et pratiques rigoureux conçus par des enseignants et spécialistes reconnus.",
        en: "Rigorous academic and practical programs designed by recognized educators and domain specialists.",
      }[lang],
      icon: BookOpen,
      color: "bg-[#eaf4ff] text-[#1c75c8] border-[#bfe0fc]",
    },
    {
      title: { ar: "التقدم (Progrès)", fr: "Le Progrès", en: "Progress" }[lang],
      desc: {
        ar: "مرافقة دقيقة تركز على اكتساب المهارات الحقيقية والملموسة التي تلبي متطلبات الاقتصاد الرقمي وسوق العمل.",
        fr: "Un accompagnement axé sur l'acquisition de compétences concrètes répondant aux besoins du marché contemporain.",
        en: "Mentoring focused on acquiring tangible skills matching modern professional demands.",
      }[lang],
      icon: GraduationCap,
      color: "bg-[#ebfbf3] text-[#1b8a5a] border-[#bbf3d6]",
    },
    {
      title: { ar: "التوجيه (Mentorat)", fr: "Le Mentorat", en: "Mentorship" }[lang],
      desc: {
        ar: "تواصل مباشر مع المؤطرين، تصحيح التقييمات، وتبادل الخبرات الميدانية لضمان النجاح المهني لكل طالبة وطالب.",
        fr: "Un lien direct avec les formateurs, évaluation continue et partage d'expérience pour garantir votre réussite.",
        en: "Direct connection with mentors, ongoing assessment and experience sharing to guarantee success.",
      }[lang],
      icon: Users,
      color: "bg-[#fff7ed] text-[#c25e00] border-[#fed7aa]",
    },
  ];

  return (
    <StudentLayout
      title={{ ar: "عن منصة التميز الرقمي", fr: "À Propos de Tamayuz", en: "About Tamayuz Platform" }[lang]}
      subtitle={{
        ar: "منصة أكاديمية وتدريبية رائدة في نشر المعرفة، التميز المهني، والشهادات المعتمدة",
        fr: "Plateforme académique et professionnelle d'excellence dédiée au savoir et aux compétences de pointe",
        en: "Leading academic and training platform dedicated to knowledge and verified skills",
      }[lang]}
    >
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl mb-10 p-6 sm:p-10 border border-[#1b3d2b] shadow-md bg-gradient-to-r from-[#0d2818] via-[#163824] to-[#1d4730] text-white text-center">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>{{ ar: "رسالة المنصة وقيمها الأكاديمية", fr: "Charte Pédagogique & Valeurs Institutionnelles", en: "Pedagogical Charter & Values" }[lang]}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{
              ar: "منصة التميز الرقمي: معرفة اليوم.. تصنع نجاح الغد",
              fr: "Plateforme Numérique Tamayuz : Savoir · Progrès · Mentorat",
              en: "Tamayuz Digital Platform: Knowledge · Progress · Mentorship",
            }[lang]}
          </h1>

          <p className="text-emerald-100/85 text-sm sm:text-base leading-relaxed">
            {{
              ar: "تأسست منصة التميز الرقمي لتوفير بيئة تعليمية وأكاديمية متكاملة تدمج بين المحاضرات التطبيقية، المراجع العلمية الموثقة، والشهادات الرسمية المعتمدة لتمكين جيل من المتميزين في الجزائر والعالم العربي.",
              fr: "Tamayuz est une plateforme numérique d'apprentissage certifiant réunissant formateurs experts, bibliothèques scientifiques et évaluations d'excellence pour valoriser les compétences professionnelles.",
              en: "Tamayuz is an accredited learning platform bringing together expert instructors, digital resources, and rigorous certification.",
            }[lang]}
          </p>
        </div>
      </div>

      {/* 3 Pillars */}
      <div className="mb-12">
        <div className="text-center max-w-xl mx-auto mb-8">
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 mb-2" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{ ar: "ركائز التميز الأكاديمي", fr: "Les Trois Piliers Fondamentaux", en: "Three Foundational Pillars" }[lang]}
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600">
            {{
              ar: "نهج منهجي متكامل يربط بين العلم النظري والممارسة المهنية",
              fr: "Une approche pédagogique structurée qui allie rigueur scientifique et impact professionnel direct",
              en: "A structured educational approach combining scientific rigor and direct career impact",
            }[lang]}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <div
                key={idx}
                className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center border mb-4 ${p.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-neutral-900 text-lg mb-2" style={{ fontFamily: "Cairo, sans-serif" }}>
                    {p.title}
                  </h3>
                  <p className="text-neutral-600 text-xs sm:text-sm leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quality Commitments */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-xs mb-10">
        <h3 className="text-lg sm:text-xl font-bold text-neutral-900 mb-5" style={{ fontFamily: "Cairo, sans-serif" }}>
          {{ ar: "التزامات الجودة والاعتماد", fr: "Engagements de Qualité & Certification", en: "Quality Commitments & Certification" }[lang]}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-neutral-700">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/60">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-neutral-900 mb-0.5 font-bold">
                {{ ar: "مدربون معتمدون ومراجعون", fr: "Formateurs Experts Vérifiés", en: "Verified Expert Instructors" }[lang]}
              </strong>
              <span>{{ ar: "تدقيق السير الذاتية، الشهادات الجامعية، والخبرات الميدانية لكل مدرب قبل اعتماد مساقاته.", fr: "Validation rigoureuse des diplômes universitaires et compétences de terrain avant publication.", en: "Rigorous verification of diplomas and real-world experience before course publishing." }[lang]}</span>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/60">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-neutral-900 mb-0.5 font-bold">
                {{ ar: "شهادات رسمية برمز تحقق فوري", fr: "Certificats Authentifiés par QR Code", en: "QR-Verified Official Certificates" }[lang]}
              </strong>
              <span>{{ ar: "شهادات قابلة للتحقق الفوري من قبل أرباب العمل والمؤسسات الأكاديمية عبر رمز الاستجابة السريع.", fr: "Authentification publique instantanée auprès des recruteurs et institutions partenaires.", en: "Instant public verification by employers and academic partner institutions." }[lang]}</span>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/60">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-neutral-900 mb-0.5 font-bold">
                {{ ar: "امتحانات تقييمية دقيقة", fr: "Examens & Évaluations Rigoureuses", en: "Rigorous Exams & Assessments" }[lang]}
              </strong>
              <span>{{ ar: "اختبارات نهائية متعددة الخيارات وتمارين تطبيقية تشترط نسبة نجاح أدنى لضمان كفاءة الطالب.", fr: "Validation des acquis par des quiz et projets pratiques avec seuil d'admissibilité obligatoire.", en: "Knowledge validation through structured quizzes with mandatory passing grade." }[lang]}</span>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/60">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-neutral-900 mb-0.5 font-bold">
                {{ ar: "مكتبة رقمية مجانية ومفتوحة", fr: "Ressources & Guides Téléchargeables", en: "Downloadable Resources & Guides" }[lang]}
              </strong>
              <span>{{ ar: "إتاحة ملفات PDF ومراجع تطبيقية للتحميل الحر لمرافقة مسار التعلم والبحث العلمي.", fr: "Accès libre aux manuels méthodologiques et fiches de synthèse pour consolider vos acquis.", en: "Open access to methodological handbooks and study summaries to boost your learning." }[lang]}</span>
            </div>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}
