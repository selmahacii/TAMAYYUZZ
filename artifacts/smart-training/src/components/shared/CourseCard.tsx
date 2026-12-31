import { Link } from "wouter";
import { useI18n } from "@/i18n";
import { Clock, Users, Star, CheckCircle2, Briefcase, Megaphone, Wallet, Laptop, MessageCircle, Rocket, BarChart3, Palette, Sprout, BookOpen, Globe, type LucideIcon } from "lucide-react";
import { FlagDZ, FlagSA, FlagEG, FlagMA, FlagTN, FlagKW, FlagJO } from "@/components/student/PortalIllustrations";

interface Course {
  id: number;
  title: string;
  description: string;
  category: string;
  country?: string | null;
  imageUrl?: string | null;
  coachName: string;
  isPublished: boolean;
  enrollmentCount: number;
  durationHours?: number | null;
  level: string;
  avgRating?: number | null;
  reviewCount?: number | null;
  isEnrolled?: boolean;
}

const countryFlagMap: Record<string, React.ReactNode> = {
  dz: <FlagDZ className="w-4 h-3 rounded-[2px]" />,
  sa: <FlagSA className="w-4 h-3 rounded-[2px]" />,
  eg: <FlagEG className="w-4 h-3 rounded-[2px]" />,
  ma: <FlagMA className="w-4 h-3 rounded-[2px]" />,
  tn: <FlagTN className="w-4 h-3 rounded-[2px]" />,
  kw: <FlagKW className="w-4 h-3 rounded-[2px]" />,
  jo: <FlagJO className="w-4 h-3 rounded-[2px]" />,
  all: <Globe className="w-3.5 h-3.5 text-white" />,
};

interface CourseCardProps {
  course: Course;
  href?: string;
  showPurchaseState?: boolean;
}

const categoryConfig: Record<string, { color: string; bg: string; icon: LucideIcon }> = {
  Business:             { color: "text-emerald-700", bg: "bg-emerald-100",  icon: Briefcase },
  Marketing:            { color: "text-pink-700",   bg: "bg-pink-100",    icon: Megaphone },
  Finance:              { color: "text-emerald-700", bg: "bg-emerald-100", icon: Wallet },
  Technology:           { color: "text-blue-700",   bg: "bg-blue-100",    icon: Laptop },
  Communication:        { color: "text-orange-700", bg: "bg-orange-100",  icon: MessageCircle },
  Entrepreneuriat:      { color: "text-amber-700",  bg: "bg-amber-100",   icon: Rocket },
  Management:           { color: "text-teal-700",   bg: "bg-teal-100",    icon: BarChart3 },
  Design:               { color: "text-emerald-700", bg: "bg-emerald-100",  icon: Palette },
  "Personal Development": { color: "text-rose-700", bg: "bg-rose-100",   icon: Sprout },
};

const levelLabel: Record<string, { ar: string; fr: string; en: string }> = {
  beginner:     { ar: "مبتدئ", fr: "Débutant", en: "Beginner" },
  intermediate: { ar: "متوسط", fr: "Intermédiaire", en: "Intermediate" },
  advanced:     { ar: "متقدم", fr: "Avancé", en: "Advanced" },
};

const levelColors: Record<string, string> = {
  beginner:     "bg-emerald-100 text-emerald-700",
  intermediate: "bg-amber-100 text-amber-700",
  advanced:     "bg-red-100 text-red-700",
};

const gradients = [
  "from-emerald-800 via-teal-900 to-slate-900",
  "from-slate-800 via-emerald-950 to-neutral-900",
  "from-neutral-800 via-stone-900 to-emerald-950",
  "from-emerald-900 via-teal-950 to-neutral-950",
  "from-slate-900 via-neutral-900 to-emerald-950",
];

function getGradient(id: number) { return gradients[id % gradients.length]; }

function EnrolmentBadge({ enrolled, lang }: { enrolled?: boolean; lang: "ar" | "fr" | "en" }) {
  return (
    <span className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100 shadow-2xs">
      {enrolled && <CheckCircle2 className="w-3 h-3" />}
      {enrolled
        ? { ar: "مسجّلة", fr: "Inscrite", en: "Enrolled" }[lang]
        : { ar: "مجاني", fr: "Gratuit", en: "Free" }[lang]}
    </span>
  );
}

export function CourseCard({ course, href, showPurchaseState }: CourseCardProps) {
  const { lang } = useI18n();
  const cat = categoryConfig[course.category];
  const CatIcon = cat?.icon ?? BookOpen;
  const flag = course.country ? countryFlagMap[course.country.toLowerCase()] : null;

  const cardContent = (
    <div
      className="group bg-card rounded-2xl border border-card-border overflow-hidden hover:shadow-xl transition-all duration-300 motion-safe:hover:-translate-y-1 cursor-pointer flex flex-col h-full"
      data-testid={`card-course-${course.id}`}
    >
      <div className={`relative aspect-video bg-gradient-to-br ${getGradient(course.id)} overflow-hidden`}>
        {course.imageUrl ? (
          <img src={course.imageUrl} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2">
            <CatIcon className="w-12 h-12 text-white/90" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

        <div className="absolute top-3 start-3 flex items-center gap-1.5">
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cat?.bg ?? "bg-gray-100"} ${cat?.color ?? "text-gray-700"} shadow-sm`}>
            {course.category}
          </span>
          {flag && (
            <span className="text-xs bg-black/60 px-2 py-0.5 rounded-full text-white backdrop-blur-xs">
              {flag}
            </span>
          )}
        </div>

        <div className="absolute top-3 end-3">
          <EnrolmentBadge enrolled={showPurchaseState && course.isEnrolled} lang={lang} />
        </div>

        <div className="absolute bottom-3 start-3 end-3 flex items-center justify-between">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${levelColors[course.level] ?? "bg-gray-100 text-gray-700"}`}>
            {levelLabel[course.level]?.[lang] ?? course.level}
          </span>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-bold text-base sm:text-lg text-foreground line-clamp-2 mb-1.5 group-hover:text-primary transition-colors leading-snug">
          {course.title}
        </h3>
        <p className="text-muted-foreground text-xs mb-2 font-medium">
          {{ ar: "بواسطة", fr: "par", en: "by" }[lang]} <span className="text-foreground/80">{course.coachName}</span>
        </p>
        {course.avgRating != null ? (
          <div className="flex items-center gap-1.5 mb-2 text-xs" aria-label={`${course.avgRating} / 5`}>
            <span className="font-bold text-amber-700">{course.avgRating.toFixed(1)}</span>
            <span className="flex text-amber-500">
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${n <= Math.round(course.avgRating!) ? "fill-current" : "opacity-30"}`} />)}
            </span>
            {!!course.reviewCount && <span className="text-muted-foreground">({course.reviewCount})</span>}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground mb-2">{{ ar: "لا تقييم بعد", fr: "Pas encore notée", en: "Not rated yet" }[lang]}</p>
        )}
        <p className="text-sm text-muted-foreground line-clamp-2 mb-4 leading-relaxed flex-1">{course.description}</p>

        <div className="flex items-center justify-between pt-3 border-t border-card-border">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {course.durationHours && (
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{course.durationHours}h</span>
            )}
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {course.enrollmentCount > 0
                ? `${course.enrollmentCount} ${{ ar: "طالبة", fr: course.enrollmentCount > 1 ? "apprenantes" : "apprenante", en: course.enrollmentCount > 1 ? "students" : "student" }[lang]}`
                : { ar: "جديد", fr: "Nouveau", en: "New" }[lang]}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-primary">
            {showPurchaseState && course.isEnrolled
              ? { ar: "متابعة ←", fr: "Continuer →", en: "Continue →" }[lang]
              : { ar: "ابدئي ←", fr: "Commencer →", en: "Start →" }[lang]}
          </div>
        </div>
      </div>
    </div>
  );

  if (href) return <Link href={href}>{cardContent}</Link>;
  return cardContent;
}
