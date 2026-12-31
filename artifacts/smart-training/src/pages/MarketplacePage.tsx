import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useGetMarketplace, useGetCategories, getGetMarketplaceQueryKey } from "@workspace/api-client-react";
import { useI18n } from "@/i18n";
import { t } from "@/i18n/translations";
import { useAuth } from "@/context/AuthContext";
import { RoleAwareShell } from "@/components/shared/RoleAwareShell";
import { CourseCard } from "@/components/shared/CourseCard";
import { Button } from "@/components/ui/button";
import { Search, X, Megaphone, UserPlus, GraduationCap, SlidersHorizontal } from "lucide-react";

interface Announcement {
  id: number; authorId: number; authorName: string; title: string;
  content: string; imageUrl: string | null; type: string;
  isPublished: boolean; isPinned: boolean; isApproved: boolean;
  expiresAt: string | null; createdAt: string;
}

const LEVELS = ["beginner", "intermediate", "advanced"] as const;
const LEVEL_NAMES = {
  beginner: { ar: "مبتدئ", fr: "Débutant", en: "Beginner" },
  intermediate: { ar: "متوسط", fr: "Intermédiaire", en: "Intermediate" },
  advanced: { ar: "متقدم", fr: "Avancé", en: "Advanced" },
};
const COURSE_LANGUAGES = { ar: "العربية", fr: "Français", en: "English" };
const COUNTRIES: Record<string, { ar: string; fr: string; en: string }> = {
  dz: { ar: "الجزائر", fr: "Algérie", en: "Algeria" },
  ma: { ar: "المغرب", fr: "Maroc", en: "Morocco" },
  tn: { ar: "تونس", fr: "Tunisie", en: "Tunisia" },
  eg: { ar: "مصر", fr: "Égypte", en: "Egypt" },
  sa: { ar: "السعودية", fr: "Arabie saoudite", en: "Saudi Arabia" },
  kw: { ar: "الكويت", fr: "Koweït", en: "Kuwait" },
  jo: { ar: "الأردن", fr: "Jordanie", en: "Jordan" },
};

/** Une ligne de choix ; la valeur vide veut dire « tout ». */
function FilterGroup({ title, value, options, onChange }: { title: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <fieldset className="border-b border-border pb-4 last:border-0">
      <legend className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">{title}</legend>
      <div className="space-y-0.5">
        {options.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2.5 min-h-10 lg:min-h-8 text-sm text-foreground/80 cursor-pointer">
            <input type="radio" name={title} checked={value === key} onChange={() => onChange(key)} className="accent-[#0c3b2e] w-4 h-4" />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function MarketplacePage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [, setLocation] = useLocation();
  const [ads, setAds] = useState<Announcement[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [level, setLevel] = useState<string>("");
  const [sortBy, setSortBy] = useState<"newest" | "popular" | "rating">("newest");
  const [courseLang, setCourseLang] = useState("");
  const [country, setCountry] = useState("");
  const [minRating, setMinRating] = useState("");
  const query = useSearch();
  useEffect(() => {
    const p = new URLSearchParams(query);
    if (p.get("search") !== null) { setSearch(p.get("search")!); setDebouncedSearch(p.get("search")!); }
    if (p.get("category")) setCategory(p.get("category"));
    if (p.get("country")) setCountry(p.get("country") === "all" ? "" : p.get("country")!);
    else if (p.get("filter") === "country") setCountry("dz");
  }, [query]);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const { data: rawCategories } = useGetCategories();
  const categories = Array.isArray(rawCategories) ? rawCategories : [
    "Business", "Marketing", "Finance", "Technology", 
    "Communication", "Personal Development", "Design", 
    "Entrepreneuriat", "Management", "Other"
  ];

  useEffect(() => {
    fetch("/api/announcements")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setAds(data.filter((a: Announcement) => a.type === "ad" && a.isApproved)); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const params = {
    search: debouncedSearch || undefined,
    category: category || undefined,
    level: (level || undefined) as "beginner" | "intermediate" | "advanced" | undefined,
    sortBy: sortBy === "popular" ? "popular" as const : "newest" as const,
  };
  const { data: rawCourses, isLoading } = useGetMarketplace(params, {
    query: { queryKey: getGetMarketplaceQueryKey(params) },
  });
  const matching = (Array.isArray(rawCourses) ? rawCourses : []).filter((c: any) =>
    (!courseLang || c.language === courseLang) &&
    (!country || [country, "all"].includes((c.country || "dz").toLowerCase())) &&
    (!minRating || (c.avgRating ?? 0) >= Number(minRating)));
  const courses = sortBy === "rating" ? [...matching].sort((a: any, b: any) => (b.avgRating ?? 0) - (a.avgRating ?? 0)) : matching;

  const courseHref = (course: { id: number; isEnrolled?: boolean }) =>
    user?.role === "student" && course.isEnrolled ? `/student/learn/${course.id}` : `/course/${course.id}`;

  const activeCount = [category, level, courseLang, country, minRating].filter(Boolean).length;
  const hasActiveFilters = search || activeCount > 0;
  const resetFilters = () => { setSearch(""); setCategory(null); setLevel(""); setCourseLang(""); setCountry(""); setMinRating(""); };
  const all = { ar: "الكل", fr: "Toutes", en: "All" }[lang];

  const filters = (
    <div className="space-y-4">
      <FilterGroup title={{ ar: "الفئة", fr: "Catégorie", en: "Category" }[lang]} value={category ?? ""} onChange={(v) => setCategory(v || null)}
        options={[["", all], ...categories.map((c): [string, string] => [c, c])]} />
      <FilterGroup title={{ ar: "المستوى", fr: "Niveau", en: "Level" }[lang]} value={level} onChange={setLevel}
        options={[["", all], ...LEVELS.map((l): [string, string] => [l, LEVEL_NAMES[l][lang]])]} />
      <FilterGroup title={{ ar: "اللغة", fr: "Langue", en: "Language" }[lang]} value={courseLang} onChange={setCourseLang}
        options={[["", all], ...Object.entries(COURSE_LANGUAGES) as [string, string][]]} />
      <FilterGroup title={{ ar: "التقييم", fr: "Note", en: "Rating" }[lang]} value={minRating} onChange={setMinRating}
        options={[["", all], ["4", "4 ★ +"], ["3", "3 ★ +"]]} />
      <FilterGroup title={{ ar: "البلد", fr: "Pays", en: "Country" }[lang]} value={country} onChange={setCountry}
        options={[["", all], ...Object.entries(COUNTRIES).map(([k, v]): [string, string] => [k, v[lang]])]} />
    </div>
  );

  return (
    <RoleAwareShell
      title={{ ar: "الدورات", fr: "Formations", en: "Courses" }[lang]}
      subtitle={{ ar: "استكشفي الدورات المتاحة", fr: "Explorez les formations disponibles", en: "Explore available courses" }[lang]}
    >
      {/* Hero — minimal, airy, mostly whitespace */}
      <section className="max-w-3xl mx-auto px-2 pt-4 sm:pt-8 pb-10 text-center">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-foreground mb-4 leading-tight text-balance">
          {{ ar: "طوّري مهاراتك", fr: "Développez vos compétences", en: "Grow your skills" }[lang]}
        </h1>
        <p className="text-base md:text-lg text-muted-foreground mb-7 max-w-xl mx-auto">{t("marketplace.subtitle", lang)}</p>

        <div className="relative max-w-xl mx-auto">
          <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            aria-label={{ ar: "بحث", fr: "Rechercher", en: "Search" }[lang]}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={{ ar: "ابحثي عن دورة...", fr: "Rechercher une formation...", en: "Search a course..." }[lang]}
            className="w-full ps-11 pe-4 h-12 rounded-full text-base sm:text-sm outline-none bg-white text-foreground placeholder:text-muted-foreground border border-border focus:border-foreground transition-colors shadow-sm"
          />
        </div>

      </section>

      {/* Coach Ads Section */}
      {ads.length > 0 && (
        <section className="pb-10">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="w-3.5 h-3.5 text-muted-foreground" />
            <h2 className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
              {{ ar: "إعلانات المدربات", fr: "Annonces des coachs", en: "Coach announcements" }[lang]}
            </h2>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-thin">
            {ads.map((ad) => (
              <div key={ad.id} className="shrink-0 w-64 bg-white border border-border rounded-2xl overflow-hidden hover:border-foreground/20 transition-colors">
                {ad.imageUrl && (
                  <div className="h-24 relative overflow-hidden">
                    <img src={ad.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-4">
                  <p className="text-xs text-muted-foreground font-semibold mb-1 uppercase tracking-wider">{ad.authorName}</p>
                  <h3 className="font-bold text-foreground text-sm mb-1 leading-snug">{ad.title}</h3>
                  <p className="text-muted-foreground text-xs line-clamp-2">{ad.content}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Results */}
      <div className="py-4 lg:flex lg:items-start lg:gap-8">
        <aside className="hidden lg:block w-60 shrink-0 bg-white border border-border rounded-2xl p-4" aria-label={{ ar: "التصفية", fr: "Filtres", en: "Filters" }[lang]}>
          {filters}
        </aside>
        <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="lg:hidden h-10 gap-2 rounded-full font-bold" data-testid="button-filters">
                <SlidersHorizontal className="w-4 h-4" />{{ ar: "تصفية", fr: "Filtres", en: "Filters" }[lang]}{activeCount > 0 && ` (${activeCount})`}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white">
              <SheetHeader><SheetTitle>{{ ar: "تصفية الدورات", fr: "Filtrer les formations", en: "Filter courses" }[lang]}</SheetTitle></SheetHeader>
              <div className="mt-4">{filters}</div>
            </SheetContent>
          </Sheet>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} aria-label={{ ar: "ترتيب", fr: "Trier", en: "Sort" }[lang]}
            className="ms-auto text-xs font-medium px-3 h-10 rounded-full outline-none text-foreground bg-white border border-border">
            <option value="newest">{{ ar: "الأحدث", fr: "Plus récent", en: "Newest" }[lang]}</option>
            <option value="popular">{{ ar: "الأكثر شعبية", fr: "Plus populaire", en: "Most popular" }[lang]}</option>
            <option value="rating">{{ ar: "الأعلى تقييمًا", fr: "Mieux notées", en: "Top rated" }[lang]}</option>
          </select>
        </div>
        <div className="flex items-center justify-between mb-4">
          <p className="text-muted-foreground text-sm">
            {isLoading
              ? { ar: "جاري التحميل...", fr: "Chargement...", en: "Loading..." }[lang]
              : `${courses?.length ?? 0} ${{ ar: "دورة", fr: `formation${(courses?.length ?? 0) !== 1 ? "s" : ""}`, en: `course${(courses?.length ?? 0) !== 1 ? "s" : ""}` }[lang]}`}
          </p>
          {hasActiveFilters && (
            <button onClick={resetFilters}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-3.5 h-3.5" /> {{ ar: "إعادة تعيين", fr: "Réinitialiser", en: "Reset" }[lang]}
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-muted/60 rounded-2xl h-72 animate-pulse" />
            ))}
          </div>
        ) : !courses || courses.length === 0 ? (
          <div className="text-center py-24">
            <Search className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-foreground mb-2">{{ ar: "لا توجد دورات", fr: "Aucune formation trouvée", en: "No courses found" }[lang]}</h3>
            <p className="text-muted-foreground text-sm">{{ ar: "لا توجد دورات مطابقة لمعاييرك", fr: "Aucune formation ne correspond à vos critères", en: "No courses match your criteria" }[lang]}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} href={courseHref(course)} showPurchaseState />
            ))}
          </div>
        )}

        {/* Signup CTA — minimal, still the strongest conversion point on the page */}
        {!user && !isLoading && courses && courses.length > 0 && (
          <div className="mt-16 py-14 text-center border-t border-border">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-5">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-2xl font-black text-foreground mb-2">
              {{ ar: "ابدئي رحلة التعلم اليوم", fr: "Commencez votre parcours dès aujourd'hui", en: "Start your learning journey today" }[lang]}
            </h3>
            <p className="text-muted-foreground text-sm mb-7 max-w-md mx-auto">{t("marketplace.signup_cta_body", lang)}</p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Button className="font-bold px-6 bg-primary hover:bg-primary/90 text-white gap-2 rounded-full"
                onClick={() => setLocation("/register")}>
                <UserPlus className="w-4 h-4" />
                {{ ar: "إنشاء حساب مجاني", fr: "Créer un compte gratuit", en: "Create a free account" }[lang]}
              </Button>
              <Button variant="outline" className="border-border text-foreground hover:bg-muted rounded-full"
                onClick={() => setLocation("/login")}>
                {{ ar: "تسجيل الدخول", fr: "Se connecter", en: "Log in" }[lang]}
              </Button>
            </div>
          </div>
        )}
        </div>
      </div>
    </RoleAwareShell>
  );
}
