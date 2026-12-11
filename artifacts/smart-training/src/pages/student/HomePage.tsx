import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useGetMarketplace,
  useGetCategories,
  getGetMarketplaceQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { StudentLayout } from "@/components/student/StudentLayout";
import { TamayuzDigitalLogo } from "@/components/shared/TamayuzDigitalLogo";
import {
  FlagDZ, FlagSA, FlagEG, FlagMA, FlagTN, FlagKW, FlagJO,
  EducationalPillarIcon, HumanPillarIcon, ProfessionalPillarIcon, LibraryPillarIcon,
  HeroAcademicGraphic
} from "@/components/student/PortalIllustrations";
import {
  Home, Globe, Users, Briefcase, BookOpen, Star, UserCheck, Headphones,
  GraduationCap, TrendingUp, ChevronRight, CheckCircle2, ArrowLeft, ArrowRight
} from "lucide-react";

interface CountryOption {
  id: string;
  name: { ar: string; fr: string; en: string };
  flag: React.ReactNode;
}

export default function StudentHomePage() {
  const { user } = useAuth();
  const { lang, isRTL } = useI18n();
  const [, setLocation] = useLocation();

  const [selectedCountry, setSelectedCountry] = useState("dz");
  const [activeSidebarKey, setActiveSidebarKey] = useState("home");
  const [activeSlide, setActiveSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);

  const heroSlides = [
    {
      title: {
        ar: "مرحباً بك في منصة التميز الرقمي",
        fr: "Bienvenue sur la Plateforme Numérique Tamayuz",
        en: "Welcome to the Digital Tamayuz Platform",
      },
      subtitle: {
        ar: "منصة عربية رائدة في المعرفة والتعلم والتوجيه،\nلنبني معاً مستقبلاً أكثر تميزاً",
        fr: "Une plateforme d'excellence dédiée au savoir, à l'apprentissage et au mentorat,\npour bâtir ensemble un avenir plus prometteur.",
        en: "A leading platform dedicated to knowledge, learning and guidance,\nbuilding a distinguished future together.",
      },
      cta: {
        ar: "ابدأ رحلتك الآن",
        fr: "Commencer maintenant",
        en: "Start your journey",
      },
      href: "/student/courses",
    },
    {
      title: {
        ar: "مناهج مخصصة حسب بلدك وتخصصك",
        fr: "Des parcours adaptés à votre pays et spécialité",
        en: "Tailored tracks by country and specialty",
      },
      subtitle: {
        ar: "محتوى أكاديمي ومهني مصمم ليلبي متطلبات السوق\nفي الجزائر والعالم العربي",
        fr: "Un contenu académique et professionnel conçu pour les réalités\ndu marché en Algérie et dans le monde arabe.",
        en: "Academic and professional content built for real-world\ndemands in Algeria and across the Arab world.",
      },
      cta: {
        ar: "استكشف الدورات",
        fr: "Explorer le catalogue",
        en: "Explore courses",
      },
      href: `/student/courses?country=${selectedCountry}`,
    },
    {
      title: {
        ar: "تعلّم على يد نخبة من المدربين المعتمدين",
        fr: "Apprenez auprès de formateurs et experts certifiés",
        en: "Learn from certified coaches and industry experts",
      },
      subtitle: {
        ar: "توجيه مباشر، متابعة مستمرة، وشهادات إتمام موثقة\nتعزز مسارك المهني",
        fr: "Mentorat direct, suivi continu et certificats vérifiables\npour valoriser votre parcours professionnel.",
        en: "Direct mentorship, continuous tracking, and verifiable certificates\nto boost your career path.",
      },
      cta: {
        ar: "تعرّف على الخبراء",
        fr: "Découvrir les formateurs",
        en: "Meet the coaches",
      },
      href: "/student/coaches",
    },
    {
      title: {
        ar: "مكتبة رقمية ثرية بالكتب والمراجع",
        fr: "Une bibliothèque numérique riche en ouvrages",
        en: "A rich digital library of books and guides",
      },
      subtitle: {
        ar: "مراجع أكاديمية وكتب رقمية قابلة للتحميل الفوري\nلدعم تعلّمك في أي وقت",
        fr: "Manuels académiques et guides pratiques téléchargeables\npour accompagner votre progression à tout moment.",
        en: "Downloadable academic manuals and practical guides\nto support your learning anytime.",
      },
      cta: {
        ar: "تصفح المكتبة الرقمية",
        fr: "Parcourir les livres",
        en: "Browse digital books",
      },
      href: "/student/books",
    },
  ];

  useEffect(() => {
    if (isCarouselPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [isCarouselPaused, heroSlides.length]);

  const { data: rawCourses, isLoading } = useGetMarketplace(
    { limit: 30, sortBy: "popular" },
    { query: { queryKey: getGetMarketplaceQueryKey({ limit: 30, sortBy: "popular" }) } }
  );
  const allCourses = Array.isArray(rawCourses) ? rawCourses : [];

  const { data: rawCategories } = useGetCategories();
  const categories = Array.isArray(rawCategories) ? rawCategories : [];

  // Countries for selector bar with full dynamic i18n support
  const countries: CountryOption[] = [
    { id: "dz", name: { ar: "الجزائر", fr: "Algérie", en: "Algeria" }, flag: <FlagDZ className="w-4 h-3 rounded-[2px]" /> },
    { id: "sa", name: { ar: "السعودية", fr: "Arabie Saoudite", en: "Saudi Arabia" }, flag: <FlagSA className="w-4 h-3 rounded-[2px]" /> },
    { id: "eg", name: { ar: "مصر", fr: "Égypte", en: "Egypt" }, flag: <FlagEG className="w-4 h-3 rounded-[2px]" /> },
    { id: "ma", name: { ar: "المغرب", fr: "Maroc", en: "Morocco" }, flag: <FlagMA className="w-4 h-3 rounded-[2px]" /> },
    { id: "tn", name: { ar: "تونس", fr: "Tunisie", en: "Tunisia" }, flag: <FlagTN className="w-4 h-3 rounded-[2px]" /> },
    { id: "kw", name: { ar: "الكويت", fr: "Koweït", en: "Kuwait" }, flag: <FlagKW className="w-4 h-3 rounded-[2px]" /> },
    { id: "jo", name: { ar: "الأردن", fr: "Jordanie", en: "Jordan" }, flag: <FlagJO className="w-4 h-3 rounded-[2px]" /> },
    { id: "other", name: { ar: "بلد آخر", fr: "Autre pays", en: "Other country" }, flag: <Globe className="w-3.5 h-3.5 text-neutral-500" /> },
  ];

  // Sidebar items matching the exact reference UI
  const sidebarItems = [
    { key: "home", label: { ar: "الرئيسية", fr: "Accueil", en: "Home" }[lang], icon: Home, href: "/student/home" },
    { key: "country_edu", label: { ar: "التعليم حسب البلد", fr: "Enseignement par pays", en: "Education by Country" }[lang], icon: Globe, href: "/student/courses?filter=country" },
    { key: "human_dev", label: { ar: "التنمية البشرية", fr: "Développement personnel", en: "Human Development" }[lang], icon: Users, href: "/student/courses?category=Personal%20Development" },
    { key: "career_dev", label: { ar: "التطوير المهني", fr: "Évolution professionnelle", en: "Career Development" }[lang], icon: Briefcase, href: "/student/courses?category=Entrepreneuriat" },
    { key: "digital_lib", label: { ar: "المكتبة الرقمية", fr: "Bibliothèque numérique", en: "Digital Library" }[lang], icon: BookOpen, href: "/student/books" },
    { key: "featured", label: { ar: "الدورات المميزة", fr: "Formations vedettes", en: "Featured Courses" }[lang], icon: Star, href: "/student/courses?filter=featured" },
    { key: "coaches", label: { ar: "الخبراء والمدربون", fr: "Formateurs & Experts", en: "Coaches & Experts" }[lang], icon: UserCheck, href: "/student/coaches" },
    { key: "help", label: { ar: "مركز المساعدة", fr: "Centre d'aide", en: "Help Center" }[lang], icon: Headphones, href: "/help" },
  ];

  const countryFlagMap: Record<string, React.ReactNode> = {
    dz: <FlagDZ className="w-3.5 h-2.5 rounded-[1px]" />,
    sa: <FlagSA className="w-3.5 h-2.5 rounded-[1px]" />,
    eg: <FlagEG className="w-3.5 h-2.5 rounded-[1px]" />,
    ma: <FlagMA className="w-3.5 h-2.5 rounded-[1px]" />,
    tn: <FlagTN className="w-3.5 h-2.5 rounded-[1px]" />,
    kw: <FlagKW className="w-3.5 h-2.5 rounded-[1px]" />,
    jo: <FlagJO className="w-3.5 h-2.5 rounded-[1px]" />,
    all: <Globe className="w-3.5 h-2.5 text-neutral-500" />,
  };

  const countryNameMap: Record<string, { ar: string; fr: string; en: string }> = {
    dz: { ar: "الجزائر", fr: "Algérie", en: "Algeria" },
    sa: { ar: "السعودية", fr: "Arabie Saoudite", en: "Saudi Arabia" },
    eg: { ar: "مصر", fr: "Égypte", en: "Egypt" },
    ma: { ar: "المغرب", fr: "Maroc", en: "Morocco" },
    tn: { ar: "تونس", fr: "Tunisie", en: "Tunisia" },
    kw: { ar: "الكويت", fr: "Koweït", en: "Kuwait" },
    jo: { ar: "الأردن", fr: "Jordanie", en: "Jordan" },
    all: { ar: "دولي", fr: "International", en: "Global" },
  };

  const levelLabels: Record<string, { ar: string; fr: string; en: string }> = {
    beginner: { ar: "مستوى مبتدئ", fr: "Niveau débutant", en: "Beginner" },
    intermediate: { ar: "مستوى متوسط", fr: "Niveau intermédiaire", en: "Intermediate" },
    advanced: { ar: "مستوى متقدم", fr: "Niveau avancé", en: "Advanced" },
  };

  // Translations for reference courses
  const canonicalTitles: Record<number, { ar: string; fr: string; en: string }> = {
    24: {
      ar: "أساسيات التربية الحديثة",
      fr: "Fondamentaux de la Pédagogie Moderne",
      en: "Fundamentals of Modern Parenting & Education",
    },
    25: {
      ar: "مهارات الكتابة الأكاديمية",
      fr: "Méthodologie de la Rédaction Académique",
      en: "Academic Writing & Research Skills",
    },
    26: {
      ar: "مهارات التحليل الإحصائي",
      fr: "Maîtrise de l'Analyse Statistique de Données",
      en: "Statistical Data Analysis Mastery",
    },
    27: {
      ar: "منهجية البحث العلمي",
      fr: "Méthodologie de la Recherche Scientifique",
      en: "Scientific Research Methodology",
    },
  };

  // Dynamically filter courses based on the user's active selected country
  const displayedCourses = useMemo(() => {
    return allCourses.filter((course: any) => {
      const c = (course.country || "dz").toLowerCase();
      if (selectedCountry === "other" || selectedCountry === "all") return true;
      return c === selectedCountry.toLowerCase() || c === "all";
    });
  }, [allCourses, selectedCountry]);

  const handleCourseClick = (id: number) => {
    setLocation(`/course/${id}`);
  };

  return (
    <StudentLayout>
      <div className="space-y-6">
        {/* 1. Academic Hero Banner: Dark forest green academic atmosphere */}
        <section
          onMouseEnter={() => setIsCarouselPaused(true)}
          onMouseLeave={() => setIsCarouselPaused(false)}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07241c] via-[#0c3b2e] to-[#0a2e23] border border-emerald-900/40 shadow-lg text-white"
        >
          {/* Subtle architectural grid */}
          <div
            className="absolute inset-0 opacity-5 pointer-events-none"
            style={{
              backgroundImage: `linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(to right, #ffffff 1px, transparent 1px)`,
              backgroundSize: "32px 32px",
            }}
          />

          <div className="relative z-10 px-4 sm:px-6 py-6 sm:py-8 lg:py-10 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8">
            {/* Academic Cap, Stack of Books & Diploma Certificate Graphic */}
            <div className={`w-full lg:w-auto flex justify-center shrink-0 ${isRTL ? "order-2 lg:order-1" : "order-2 lg:order-1"}`}>
              <div className="relative group transition-transform duration-300 hover:scale-102 w-full max-w-[230px] sm:max-w-[300px] lg:max-w-[360px]">
                <HeroAcademicGraphic className="w-full h-auto drop-shadow-2xl" />
              </div>
            </div>

            {/* Center: Main Institutional Welcome & CTA */}
            <div key={activeSlide} className="flex-1 text-center max-w-xl mx-auto order-1 lg:order-2 animate-in fade-in duration-300">
              <h1
                className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight mb-3"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                {heroSlides[activeSlide].title[lang]}
              </h1>
              <p
                className="text-white/85 text-xs sm:text-sm lg:text-base leading-relaxed mb-6 font-medium max-w-lg mx-auto whitespace-pre-line"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                {heroSlides[activeSlide].subtitle[lang]}
              </p>

              <button
                onClick={() => setLocation(heroSlides[activeSlide].href)}
                className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-[#c59336] hover:bg-[#b5832a] active:bg-[#a07221] text-white font-bold text-sm sm:text-base shadow-md transition-all hover:scale-103 cursor-pointer"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                <span>{heroSlides[activeSlide].cta[lang]}</span>
                <span className="text-base font-mono">{isRTL ? "←" : "→"}</span>
              </button>

              {/* 4 Interactive Carousel Pagination Indicator Dots */}
              <div className="flex items-center justify-center gap-2 mt-6">
                {heroSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      activeSlide === idx
                        ? "w-6 bg-white shadow-xs"
                        : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right Side: Institutional Calligraphy Motto */}
            <div className={`hidden xl:flex flex-col items-center justify-center text-center px-6 py-4 rounded-xl bg-black/20 border border-[#d4af37]/30 shrink-0 ${isRTL ? "order-3" : "order-3"}`}>
              <p
                className="text-[#e5b858] font-black text-xl lg:text-2xl leading-relaxed"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                {{
                  ar: "معرفة اليوم ..",
                  fr: "Le savoir d'aujourd'hui ..",
                  en: "Today's knowledge ..",
                }[lang]}
              </p>
              <p
                className="text-[#e5b858] font-black text-xl lg:text-2xl leading-relaxed mt-0.5"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                {{
                  ar: "تصنع نجاح الغد",
                  fr: "forge le succès de demain",
                  en: "shapes tomorrow's success",
                }[lang]}
              </p>
              {/* Elegant curve divider */}
              <div className="w-32 h-0.5 bg-gradient-to-r from-transparent via-[#d4af37]/60 to-transparent my-3" />
              <div className="w-12 h-12 rounded-full bg-white/10 border border-[#d4af37]/40 flex items-center justify-center p-1.5 shadow-inner">
                <TamayuzDigitalLogo showText={false} light={true} className="w-8 h-8" />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Country Selector Bar */}
        <section className="bg-white border border-neutral-200/90 rounded-2xl p-3 sm:p-4 shadow-2xs w-full overflow-hidden">
          <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-3 min-w-0">
            {/* Title with Globe Icon */}
            <div className="flex items-center gap-2 text-neutral-800 font-bold text-xs sm:text-sm min-w-0">
              <Globe className="w-4 h-4 text-[#0c3b2e] shrink-0" />
              <span className="leading-snug" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                {{
                  ar: "اختر بلدك لعرض المحتوى المناسب",
                  fr: "Sélectionnez votre pays pour afficher le contenu adapté",
                  en: "Select your country to view tailored content",
                }[lang]}
              </span>
            </div>

            {/* Country Pills List */}
            <div className="flex items-center gap-2 overflow-x-auto w-full xl:w-auto pb-1 xl:pb-0 scrollbar-none justify-start">
              {countries.map((c) => {
                const isActive = selectedCountry === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCountry(c.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer select-none whitespace-nowrap ${
                      isActive
                        ? "bg-[#0c3b2e] text-white shadow-xs border border-[#0c3b2e]"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200/70 border border-neutral-200/60"
                    }`}
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span>{c.name[lang]}</span>
                    {c.flag}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Main 2-Column Section (Desktop: Sidebar + Main Content / Mobile: Main Content + Sidebar) */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Main Area: 4 Pillar Cards + Featured Courses Grid */}
          <main className={`flex-1 w-full space-y-6 ${isRTL ? "order-1 lg:order-2" : "order-1 lg:order-1"}`}>
            {/* Top 4 3D Pillar Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: التميز التعليمي (Sky Blue Gradient) */}
              <div className="bg-gradient-to-b from-[#eaf4ff] to-[#d6ebff] border border-[#bfe0fc] rounded-2xl p-4 flex flex-col justify-between shadow-2xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#1c75c8] text-white flex items-center justify-center shadow-xs">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#0c3b2e] text-base mb-1" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "التميز التعليمي", fr: "Excellence Académique", en: "Educational Excellence" }[lang]}
                  </h3>
                  <p className="text-neutral-600 text-xs font-medium mb-3" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "دروس ومحاضرات حسب بلدك", fr: "Cours et conférences selon votre pays", en: "Lectures tailored to your country" }[lang]}
                  </p>
                </div>

                <div className="flex items-end justify-between mt-2 pt-2 border-t border-[#bfe0fc]/60">
                  <button
                    onClick={() => setLocation("/student/courses?category=Technology")}
                    className="px-3 py-1.5 rounded-xl bg-[#1c75c8] hover:bg-[#165ea3] text-white text-xs font-bold shadow-2xs transition-transform hover:scale-102 flex items-center gap-1 cursor-pointer"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span>{{ ar: "استكشف الدورات", fr: "Explorer les cours", en: "Explore courses" }[lang]}</span>
                    <span>{isRTL ? "←" : "→"}</span>
                  </button>
                  <EducationalPillarIcon className="w-16 h-12 shrink-0 drop-shadow-xs" />
                </div>
              </div>

              {/* Card 2: التميز الإنساني (Warm Amber Gradient) */}
              <div className="bg-gradient-to-b from-[#fff7ed] to-[#fde8c8] border border-[#fbd398] rounded-2xl p-4 flex flex-col justify-between shadow-2xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#b06f24] text-white flex items-center justify-center shadow-xs">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#5c3710] text-base mb-1" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "التميز الإنساني", fr: "Excellence Humaine", en: "Human Excellence" }[lang]}
                  </h3>
                  <p className="text-neutral-600 text-xs font-medium mb-3" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "تطوير الذات وبناء علاقات أفضل", fr: "Développement personnel et relations", en: "Self-growth & better relations" }[lang]}
                  </p>
                </div>

                <div className="flex items-end justify-between mt-2 pt-2 border-t border-[#fbd398]/60">
                  <button
                    onClick={() => setLocation("/student/courses?category=Personal%20Development")}
                    className="px-3 py-1.5 rounded-xl bg-[#b06f24] hover:bg-[#945c1c] text-white text-xs font-bold shadow-2xs transition-transform hover:scale-102 flex items-center gap-1 cursor-pointer"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span>{{ ar: "استكشف الدورات", fr: "Explorer les cours", en: "Explore courses" }[lang]}</span>
                    <span>{isRTL ? "←" : "→"}</span>
                  </button>
                  <HumanPillarIcon className="w-16 h-12 shrink-0 drop-shadow-xs" />
                </div>
              </div>

              {/* Card 3: التميز المهني (Sage Green Gradient) */}
              <div className="bg-gradient-to-b from-[#effcf6] to-[#d8f5e7] border border-[#b4eed2] rounded-2xl p-4 flex flex-col justify-between shadow-2xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#1a7f4f] text-white flex items-center justify-center shadow-xs">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#0c3b2e] text-base mb-1" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "التميز المهني", fr: "Excellence Professionnelle", en: "Career Excellence" }[lang]}
                  </h3>
                  <p className="text-neutral-600 text-xs font-medium mb-3" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "مهارات مهنية وتطوير مسار حياتك", fr: "Compétences et évolution de carrière", en: "Professional skills & career path" }[lang]}
                  </p>
                </div>

                <div className="flex items-end justify-between mt-2 pt-2 border-t border-[#b4eed2]/60">
                  <button
                    onClick={() => setLocation("/student/courses?category=Entrepreneuriat")}
                    className="px-3 py-1.5 rounded-xl bg-[#1a7f4f] hover:bg-[#156a42] text-white text-xs font-bold shadow-2xs transition-transform hover:scale-102 flex items-center gap-1 cursor-pointer"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span>{{ ar: "استكشف الدورات", fr: "Explorer les cours", en: "Explore courses" }[lang]}</span>
                    <span>{isRTL ? "←" : "→"}</span>
                  </button>
                  <ProfessionalPillarIcon className="w-16 h-12 shrink-0 drop-shadow-xs" />
                </div>
              </div>

              {/* Card 4: المكتبة الرقمية (Soft Violet Gradient) */}
              <div className="bg-gradient-to-b from-[#fbf5ff] to-[#f1e2ff] border border-[#e4ccfc] rounded-2xl p-4 flex flex-col justify-between shadow-2xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#6b3ca5] text-white flex items-center justify-center shadow-xs">
                      <BookOpen className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#3f1969] text-base mb-1" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "المكتبة الرقمية", fr: "Bibliothèque Numérique", en: "Digital Library" }[lang]}
                  </h3>
                  <p className="text-neutral-600 text-xs font-medium mb-3" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{ ar: "كتب ومصادر معرفية مختارة", fr: "Livres et ressources sélectionnées", en: "Selected books & knowledge resources" }[lang]}
                  </p>
                </div>

                <div className="flex items-end justify-between mt-2 pt-2 border-t border-[#e4ccfc]/60">
                  <button
                    onClick={() => setLocation("/student/courses?type=ebooks")}
                    className="px-3 py-1.5 rounded-xl bg-[#6b3ca5] hover:bg-[#582f8a] text-white text-xs font-bold shadow-2xs transition-transform hover:scale-102 flex items-center gap-1 cursor-pointer"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span>{{ ar: "تصفح المكتبة", fr: "Parcourir la bibliothèque", en: "Browse library" }[lang]}</span>
                    <span>{isRTL ? "←" : "→"}</span>
                  </button>
                  <LibraryPillarIcon className="w-16 h-12 shrink-0 drop-shadow-xs" />
                </div>
              </div>
            </section>

            {/* Bottom Section: "محتوى مميز حسب بلدك" (Featured Content by Country) */}
            <section className="space-y-4">
              {/* Header row with Star & View All button */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-[#d4af37] fill-[#d4af37]" />
                  <h2
                    className="text-base sm:text-lg font-black text-neutral-900"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    {{
                      ar: "محتوى مميز حسب بلدك",
                      fr: "Contenu recommandé selon votre pays",
                      en: "Featured Content for Your Country",
                    }[lang]}
                  </h2>
                </div>

                <button
                  onClick={() => setLocation("/student/courses")}
                  className="px-3.5 py-1 rounded-full bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                  style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                >
                  <span>{{ ar: "عرض الكل", fr: "Voir tout", en: "View all" }[lang]}</span>
                  <span>{isRTL ? "←" : "→"}</span>
                </button>
              </div>

              {/* Dynamic Course Cards Grid Filtered by Selected Country */}
              {displayedCourses.length === 0 ? (
                <div className="bg-white border border-neutral-200/90 rounded-2xl p-8 text-center shadow-2xs">
                  <Globe className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                  <h3 className="text-sm font-bold text-neutral-800 mb-1" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{
                      ar: "لا توجد دورات مخصصة لهذا البلد حالياً",
                      fr: "Aucune formation spécifique à ce pays pour le moment",
                      en: "No courses currently available specifically for this country",
                    }[lang]}
                  </h3>
                  <p className="text-xs text-neutral-500 mb-4 max-w-md mx-auto" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                    {{
                      ar: "يمكنك استكشاف الدورات المتاحة لجميع البلدان أو اختيار الجزائر لتصفح الكتالوج الكامل.",
                      fr: "Vous pouvez explorer nos formations internationales ou sélectionner l'Algérie pour voir le catalogue complet.",
                      en: "You can explore international courses or select Algeria to browse the full catalogue.",
                    }[lang]}
                  </p>
                  <button
                    onClick={() => setSelectedCountry("dz")}
                    className="px-4 py-2 rounded-xl bg-[#0c3b2e] text-white text-xs font-bold hover:bg-[#144f3e] transition-colors cursor-pointer shadow-2xs"
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    {{ ar: "عرض دورات الجزائر (الكتالوج الكامل)", fr: "Voir les cours (Algérie)", en: "View Algeria Courses" }[lang]}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {displayedCourses.slice(0, 4).map((course: any) => {
                    const cCountry = (course.country || "dz").toLowerCase();
                    const flag = countryFlagMap[cCountry] ?? countryFlagMap["dz"];
                    const countryLabel = countryNameMap[cCountry]?.[lang] ?? countryNameMap["dz"][lang];
                    const levelLabel = levelLabels[course.level]?.[lang] ?? course.level;
                    const isPaid = !course.isFree && parseFloat(course.price || "0") > 0;
                    const title = canonicalTitles[course.id]?.[lang] ?? course.title;

                    return (
                      <div
                        key={course.id}
                        onClick={() => handleCourseClick(course.id)}
                        className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col"
                      >
                        {/* Course Thumbnail with Tag Badge */}
                        <div className="relative aspect-video w-full overflow-hidden bg-neutral-100">
                          {course.imageUrl ? (
                            <img
                              src={course.imageUrl}
                              alt={title}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0c3b2e] to-[#144f3e]">
                              <GraduationCap className="w-10 h-10 text-white/40" />
                            </div>
                          )}
                          {/* Paid / Free badge */}
                          <div className={`absolute top-2.5 z-10 ${isRTL ? "right-2.5" : "left-2.5"}`}>
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-black shadow-xs ${
                                isPaid
                                  ? "bg-[#c59336] text-white"
                                  : "bg-[#1b7348] text-white"
                              }`}
                              style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                            >
                              {isPaid ? { ar: "مدفوع", fr: "Payant", en: "Paid" }[lang] : { ar: "مجاني", fr: "Gratuit", en: "Free" }[lang]}
                            </span>
                          </div>
                        </div>

                        {/* Course Information */}
                        <div className="p-3.5 flex-1 flex flex-col justify-between">
                          <h4
                            className="font-bold text-neutral-900 text-xs sm:text-sm line-clamp-2 leading-snug mb-3 group-hover:text-[#0c3b2e] transition-colors"
                            style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                          >
                            {title}
                          </h4>

                          {/* Bottom Row: Rating, Level & Country Flag */}
                          <div className="flex items-center justify-between text-xs text-neutral-600 pt-2 border-t border-neutral-100">
                            {/* Rating */}
                            <div className="flex items-center gap-1 font-bold text-neutral-800">
                              <Star className="w-3.5 h-3.5 fill-[#d4af37] text-[#d4af37] shrink-0" />
                              <span>{course.avgRating ? Number(course.avgRating).toFixed(1) : "4.8"}</span>
                            </div>

                            {/* Country Flag & Level Sub-badge */}
                            <div className="flex items-center gap-1.5 font-medium text-neutral-500 text-[11px]">
                              <span>{levelLabel}</span>
                              {flag}
                              <span className="text-neutral-700 font-bold">{countryLabel}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </main>

          {/* Institutional Sidebar: Dark Green Container + Support Card */}
          <aside className={`w-full lg:w-64 shrink-0 flex flex-col gap-4 ${isRTL ? "order-2 lg:order-1" : "order-2 lg:order-2"}`}>
            {/* Dark Green Institutional Navigation Card */}
            <div className="bg-[#0c3b2e] text-white rounded-2xl p-2.5 shadow-md flex flex-col gap-1">
              {sidebarItems.map((item) => {
                const active = activeSidebarKey === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveSidebarKey(item.key);
                      if (item.href) setLocation(item.href);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#144f3e] text-white shadow-2xs border border-emerald-500/20"
                        : "text-white/80 hover:bg-[#144f3e]/60 hover:text-white"
                    } ${isRTL ? "text-right" : "text-left"}`}
                    style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
                  >
                    <span className="truncate">{item.label}</span>
                    <item.icon className="w-4 h-4 shrink-0 text-white/90" />
                  </button>
                );
              })}
            </div>

            {/* Support Callout Card */}
            <div className="bg-gradient-to-b from-[#0e4839] to-[#072a21] border border-emerald-500/20 rounded-2xl p-4 text-center text-white shadow-md flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-2.5 shadow-inner">
                <Headphones className="w-6 h-6 text-[#e5b858]" />
              </div>
              <h4 className="font-bold text-sm mb-0.5 text-white" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                {{ ar: "هل تحتاج إلى مساعدة؟", fr: "Besoin d'aide ?", en: "Need help?" }[lang]}
              </h4>
              <p className="text-white/70 text-xs mb-3 font-medium" style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}>
                {{ ar: "فريق الدعم في خدمتكم", fr: "Notre équipe est à votre écoute", en: "Support team at your service" }[lang]}
              </p>
              <button
                onClick={() => setLocation("/student/support")}
                className="w-full py-2 px-3 rounded-xl bg-[#c59336] hover:bg-[#b5832a] active:bg-[#a07221] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                style={{ fontFamily: isRTL ? "Cairo, sans-serif" : "inherit" }}
              >
                <span>{{ ar: "تواصل معنا", fr: "Nous contacter", en: "Contact us" }[lang]}</span>
                <span>{isRTL ? "←" : "→"}</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </StudentLayout>
  );
}
