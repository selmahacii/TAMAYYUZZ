import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { StudentLayout } from "@/components/student/StudentLayout";
import { useI18n } from "@/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users, Search, BookOpen, Star, Award, ShieldCheck, Mail, ArrowRight, ArrowLeft, Filter, User
} from "lucide-react";

interface CoachItem {
  id: number;
  name: string;
  email: string;
  domain: string;
  bio: string;
  avatarUrl: string | null;
  phone: string | null;
  coursesCount: number;
  studentsCount: number;
  rating: string;
  createdAt: string;
}

export default function CoachesPage() {
  const { lang, isRTL } = useI18n();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [selectedDomain, setSelectedDomain] = useState("all");

  const { data: coaches = [], isLoading } = useQuery<CoachItem[]>({
    queryKey: ["public-coaches"],
    queryFn: async () => {
      const res = await fetch("/api/coaches");
      if (!res.ok) throw new Error("Erreur de chargement des formateurs");
      return res.json();
    },
  });

  const domains = useMemo(() => {
    const set = new Set<string>();
    coaches.forEach((c) => {
      if (c.domain) set.add(c.domain);
    });
    return Array.from(set);
  }, [coaches]);

  const filteredCoaches = useMemo(() => {
    return coaches.filter((c) => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const mName = c.name?.toLowerCase().includes(q);
        const mBio = c.bio?.toLowerCase().includes(q);
        const mDomain = c.domain?.toLowerCase().includes(q);
        if (!mName && !mBio && !mDomain) return false;
      }
      if (selectedDomain !== "all" && c.domain !== selectedDomain) {
        return false;
      }
      return true;
    });
  }, [coaches, search, selectedDomain]);

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <StudentLayout
      title={{ ar: "المدربون والخبراء المعتمدون", fr: "Formateurs & Experts Agréés", en: "Accredited Coaches & Experts" }[lang]}
      subtitle={{
        ar: "نخبة من الأساتذة والخبراء الميدانيين لمرافقتك نحو التميز الأكاديمي والمهني",
        fr: "Une sélection rigoureuse d'enseignants et d'experts de terrain pour vous guider vers l'excellence",
        en: "A rigorous selection of educators and industry experts to guide your path to excellence",
      }[lang]}
    >
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl mb-8 p-6 sm:p-8 border border-[#1b3d2b] shadow-md bg-gradient-to-r from-[#0d2818] via-[#163824] to-[#1d4730] text-white">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-xs font-semibold mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>{{ ar: "أعضاء هيئة التدريس والتأطير المعتمدون", fr: "Corps professoral & experts certifiés", en: "Accredited faculty & expert mentors" }[lang]}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-2" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{
              ar: "تعلّم مباشرة مع أفضل الكفاءات الأكاديمية والمهنية",
              fr: "Apprenez auprès des meilleures compétences académiques et professionnelles",
              en: "Learn directly from top academic and industry professionals",
            }[lang]}
          </h1>

          <p className="text-emerald-100/85 text-xs sm:text-sm leading-relaxed mb-5">
            {{
              ar: "مدربون مؤهلون، ممارسون ميدانيون، وأساتذة جامعيون ذوو خبرة مثبتة في نقل المعرفة والتوجيه العملي.",
              fr: "Enseignants universitaires et praticiens de renom engagés dans le mentorat et l'accompagnement de vos compétences.",
              en: "Certified instructors and seasoned professionals committed to mentoring and elevating your skills.",
            }[lang]}
          </p>

          {/* Search bar */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-emerald-200/60 absolute left-3.5 z-10 pointer-events-none" />
            <Input
              type="text"
              placeholder={{
                ar: "ابحث بالاسم، التخصص، أو مجال الخبرة...",
                fr: "Rechercher par nom, spécialité ou domaine...",
                en: "Search by instructor name or specialty...",
              }[lang]}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 h-11 rounded-xl bg-white/10 border-white/20 text-white placeholder:text-emerald-100/50 text-xs sm:text-sm focus:bg-white/15 focus:border-white/40 transition-all shadow-inner"
              style={{ fontFamily: "Cairo, sans-serif" }}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3.5 text-xs font-semibold text-white/70 hover:text-white"
              >
                {{ ar: "مسح", fr: "Effacer", en: "Clear" }[lang]}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Domain Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 scrollbar-none">
        <Button
          onClick={() => setSelectedDomain("all")}
          variant={selectedDomain === "all" ? "default" : "outline"}
          size="sm"
          className={`rounded-full px-4 text-xs font-bold shrink-0 transition-all ${
            selectedDomain === "all" ? "bg-neutral-900 text-white hover:bg-neutral-800" : "bg-white text-neutral-700 hover:bg-neutral-100 border-neutral-200"
          }`}
        >
          {{ ar: "جميع التخصصات", fr: "Tous les domaines", en: "All Domains" }[lang]} ({coaches.length})
        </Button>
        {domains.map((dom) => {
          const count = coaches.filter((c) => c.domain === dom).length;
          return (
            <Button
              key={dom}
              onClick={() => setSelectedDomain(dom)}
              variant={selectedDomain === dom ? "default" : "outline"}
              size="sm"
              className={`rounded-full px-4 text-xs font-bold shrink-0 transition-all ${
                selectedDomain === dom ? "bg-neutral-900 text-white hover:bg-neutral-800" : "bg-white text-neutral-700 hover:bg-neutral-100 border-neutral-200"
              }`}
            >
              {dom} ({count})
            </Button>
          );
        })}
      </div>

      {/* Coaches Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 bg-white border border-neutral-200 rounded-2xl animate-pulse p-6" />
          ))}
        </div>
      ) : filteredCoaches.length === 0 ? (
        <div className="text-center py-20 bg-white border border-neutral-200 rounded-2xl p-8">
          <Users className="w-14 h-14 text-neutral-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-neutral-800 mb-1" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{ ar: "لم يتم العثور على مدربين مطابقين للبحث", fr: "Aucun formateur trouvé", en: "No instructors found" }[lang]}
          </h3>
          <p className="text-neutral-500 text-xs mb-5">
            {{ ar: "جرب تغيير كلمات البحث أو اختيار تخصص آخر.", fr: "Essayez de modifier votre recherche ou de réinitialiser les filtres.", en: "Try adjusting your search criteria." }[lang]}
          </p>
          <Button onClick={() => { setSearch(""); setSelectedDomain("all"); }} variant="outline" size="sm" className="font-bold text-xs">
            {{ ar: "إعادة ضبط", fr: "Réinitialiser", en: "Reset" }[lang]}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCoaches.map((coach) => (
            <div
              key={coach.id}
              className="bg-white border border-neutral-200 hover:border-neutral-400 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-3.5 mb-3.5">
                  {coach.avatarUrl ? (
                    <img
                      src={coach.avatarUrl}
                      alt={coach.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-emerald-800/20 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-[#0c3b2e] text-[#d4af37] border-2 border-[#d4af37]/40 flex items-center justify-center font-bold text-lg shrink-0 shadow-2xs">
                      {coach.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-bold text-neutral-900 text-sm leading-snug truncate" style={{ fontFamily: "Cairo, sans-serif" }}>
                        {coach.name}
                      </h3>
                      <span title="Formateur Agréé">
                        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      </span>
                    </div>

                    <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {coach.domain}
                    </span>
                  </div>
                </div>

                <p className="text-neutral-600 text-xs leading-relaxed line-clamp-3 mb-4">
                  {coach.bio}
                </p>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-neutral-50 border border-neutral-200/60 mb-4 text-center">
                  <div>
                    <span className="text-[10px] text-neutral-500 block font-semibold">
                      {{ ar: "الدورات", fr: "Formations", en: "Courses" }[lang]}
                    </span>
                    <span className="text-xs font-bold text-neutral-900">{coach.coursesCount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-500 block font-semibold">
                      {{ ar: "الطلاب", fr: "Étudiants", en: "Students" }[lang]}
                    </span>
                    <span className="text-xs font-bold text-neutral-900">{coach.studentsCount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-500 block font-semibold">
                      {{ ar: "التقييم", fr: "Note", en: "Rating" }[lang]}
                    </span>
                    <span className="text-xs font-bold text-amber-600 flex items-center justify-center gap-0.5">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {coach.rating}
                    </span>
                  </div>
                </div>
              </div>

              <Button
                onClick={() => setLocation(`/student/courses?search=${encodeURIComponent(coach.name)}`)}
                size="sm"
                className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs gap-1.5 h-9 rounded-xl shadow-xs"
              >
                <span>{{ ar: "استكشف دورات المدرب", fr: "Voir les formations", en: "View Courses" }[lang]}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </StudentLayout>
  );
}
