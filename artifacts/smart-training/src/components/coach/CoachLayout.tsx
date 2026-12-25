import { ReactNode } from "react";
import { Link } from "wouter";
import { LayoutDashboard, BookOpen, Users, Megaphone, UserCircle, HelpCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { SidebarShell, type NavSection } from "@/components/shared/SidebarShell";

interface CoachLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  stats?: { pendingAnnouncements?: number };
}

const icon = "w-4 h-4";

export function CoachLayout({ children, title, subtitle, stats }: CoachLayoutProps) {
  const { user } = useAuth();
  const { t, lang } = useI18n();

  const sections: NavSection[] = [
    {
      key: "principal",
      label: t("coach.section.principal"),
      items: [
        { key: "dashboard", label: t("coach.dashboard"), href: "/coach/dashboard", icon: <LayoutDashboard className={icon} /> },
        { key: "courses", label: t("coach.courses"), href: "/coach/courses", icon: <BookOpen className={icon} /> },
        { key: "students", label: t("coach.students"), href: "/coach/students", icon: <Users className={icon} /> },
      ],
    },
    {
      key: "content",
      label: t("coach.section.content"),
      items: [
        { key: "announcements", label: t("coach.announcements"), href: "/coach/announcements", icon: <Megaphone className={icon} />, badge: stats?.pendingAnnouncements },
      ],
    },
    {
      key: "account",
      label: t("coach.section.account"),
      items: [
        { key: "profile", label: t("coach.profile"), href: "/coach/profile", icon: <UserCircle className={icon} /> },
        { key: "help", label: t("nav.help_center"), href: "/help", icon: <HelpCircle className={icon} /> },
      ],
    },
  ];

  const banner = user?.isApproved === false && (
    <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-amber-900 text-sm">
      <p className="flex items-start gap-2.5 min-w-0 flex-1 basis-64">
        <ShieldCheck className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
        {{
          ar: "حسابك كمدرب قيد المراجعة من طرف فريقنا (24-48 ساعة). ستتمكن من نشر دوراتك فور اعتماد شهاداتك.",
          fr: "Votre profil de formateur est en cours de validation (24-48 h). Vous pourrez publier vos formations dès son approbation.",
          en: "Your coach profile is under review (24-48h). You can publish your courses as soon as it is approved.",
        }[lang]}
      </p>
      <Link href="/coach/profile" className="font-semibold underline">
        {{ ar: "معاينة الملف", fr: "Vérifier mon profil", en: "View profile" }[lang]}
      </Link>
    </div>
  );

  return (
    <SidebarShell sections={sections} homeHref="/coach/dashboard" roleLabel={{ ar: "فضاء المدرب", fr: "Espace formateur", en: "Coach space" }[lang]} title={title} subtitle={subtitle} banner={banner}>
      {children}
    </SidebarShell>
  );
}
