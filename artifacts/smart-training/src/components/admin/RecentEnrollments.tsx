import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Mail, Phone } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";

interface Enrollment {
  id: number;
  enrolledAt: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string | null;
  courseId: number;
  courseTitle: string;
  coachName: string | null;
}

/** Les dernières inscriptions reçues, avec de quoi recontacter chaque étudiante. */
export function RecentEnrollments({ limit = 8 }: { limit?: number }) {
  const { token } = useAuth();
  const { lang } = useI18n();
  const { data, isLoading, isError } = useQuery<Enrollment[]>({
    queryKey: ["admin", "enrollments", limit],
    queryFn: async () => {
      const res = await fetch(`/api/admin/enrollments?limit=${limit}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("enrollments");
      return res.json();
    },
  });

  const when = (iso: string) =>
    new Date(iso).toLocaleString(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section className="bg-white border border-border rounded-xl shadow-2xs mb-6 overflow-hidden">
      <h2 className="flex items-center gap-2 px-4 sm:px-5 py-4 border-b border-border text-base font-bold">
        <GraduationCap className="w-5 h-5 text-primary" />
        {{ ar: "آخر التسجيلات", fr: "Dernières inscriptions", en: "Latest enrolments" }[lang]}
      </h2>
      {isLoading ? (
        <div className="p-4 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-lg bg-muted animate-pulse" />)}</div>
      ) : isError || !data ? (
        <p className="p-6 text-sm text-muted-foreground">{{ ar: "تعذّر تحميل التسجيلات", fr: "Impossible de charger les inscriptions", en: "Could not load enrolments" }[lang]}</p>
      ) : data.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">{{ ar: "لا توجد تسجيلات بعد", fr: "Aucune inscription pour le moment", en: "No enrolments yet" }[lang]}</p>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((e) => (
            <li key={e.id} className="px-4 sm:px-5 py-3 grid sm:grid-cols-[1fr_1.4fr_auto] gap-x-4 gap-y-1 sm:items-center">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{e.studentName}</p>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <a href={`mailto:${e.studentEmail}`} className="inline-flex items-center gap-1 hover:text-primary min-w-0"><Mail className="w-3 h-3 shrink-0" /><span className="truncate" dir="ltr">{e.studentEmail}</span></a>
                  {e.studentPhone && <a href={`tel:${e.studentPhone}`} className="inline-flex items-center gap-1 hover:text-primary"><Phone className="w-3 h-3" /><span dir="ltr">{e.studentPhone}</span></a>}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm truncate">{e.courseTitle}</p>
                {e.coachName && <p className="text-xs text-muted-foreground truncate">{e.coachName}</p>}
              </div>
              <time dateTime={e.enrolledAt} className="text-xs text-muted-foreground whitespace-nowrap">{when(e.enrolledAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
