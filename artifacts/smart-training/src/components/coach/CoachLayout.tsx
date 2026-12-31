import { ReactNode } from "react";
import { LayoutDashboard, BookOpen, Users, Megaphone, UserCircle, HelpCircle } from "lucide-react";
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


  return (
    <SidebarShell sections={sections} homeHref="/coach/dashboard" roleLabel={{ ar: "فضاء المدرب", fr: "Espace formateur", en: "Coach space" }[lang]} title={title} subtitle={subtitle}>
      {children}
    </SidebarShell>
  );
}
