import { ReactNode } from "react";
import {
  LayoutDashboard, BarChart3, Users, Ticket, BookOpen, Tag, Award, Shield, BarChart2,
  ClipboardList, Settings, GraduationCap, Building2, HelpCircle, Megaphone,
} from "lucide-react";
import { useI18n } from "@/i18n";
import { SidebarShell, type NavSection } from "@/components/shared/SidebarShell";

interface AdminLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  stats?: Record<string, number>;
}

const icon = "w-4 h-4";

export function AdminLayout({ children, title, subtitle, stats }: AdminLayoutProps) {
  const { t, lang } = useI18n();

  const sections: NavSection[] = [
    {
      key: "principal",
      label: t("admin.section.principal"),
      items: [
        { key: "dashboard", label: t("nav.dashboard"), href: "/admin/dashboard", icon: <LayoutDashboard className={icon} /> },
        { key: "analytics", label: t("admin.analytics"), href: "/admin/analytics", icon: <BarChart3 className={icon} /> },
        { key: "users", label: t("admin.users"), href: "/admin/users", icon: <Users className={icon} /> },
        { key: "tickets", label: t("admin.tickets"), href: "/admin/tickets", icon: <Ticket className={icon} />, badge: stats?.openTickets },
      ],
    },
    {
      key: "catalogue",
      label: t("admin.section.catalogue"),
      items: [
        { key: "courses", label: t("admin.courses"), href: "/admin/courses", icon: <BookOpen className={icon} /> },
        { key: "coaches", label: t("admin.coaches"), href: "/admin/coaches", icon: <GraduationCap className={icon} />, badge: stats?.pendingCoaches },
        { key: "categories", label: t("admin.categories"), href: "/admin/categories", icon: <Tag className={icon} /> },
        { key: "centers", label: t("admin.centers"), href: "/admin/centers", icon: <Building2 className={icon} /> },
      ],
    },
    {
      key: "gestion",
      label: t("admin.section.gestion"),
      items: [
        { key: "knowledge_base", label: t("admin.knowledge_base"), href: "/admin/knowledge-base", icon: <HelpCircle className={icon} /> },
        { key: "announcements", label: t("admin.announcements"), href: "/admin/announcements", icon: <Megaphone className={icon} />, badge: stats?.pendingAds },
        { key: "cert_templates", label: t("admin.cert_templates"), href: "/admin/certificate-templates", icon: <Award className={icon} /> },
      ],
    },
    {
      key: "system",
      label: t("admin.section.system"),
      items: [
        { key: "permissions", label: t("admin.permissions"), href: "/admin/permissions", icon: <Shield className={icon} /> },
        { key: "reports", label: t("admin.reports"), href: "/admin/reports", icon: <BarChart2 className={icon} /> },
        { key: "audit_log", label: t("admin.audit_log"), href: "/admin/audit-log", icon: <ClipboardList className={icon} /> },
        { key: "settings", label: t("admin.settings"), href: "/admin/settings", icon: <Settings className={icon} /> },
      ],
    },
  ];

  return (
    <SidebarShell sections={sections} homeHref="/admin/dashboard" roleLabel={{ ar: "الإدارة", fr: "Administration", en: "Administration" }[lang]} title={title} subtitle={subtitle}>
      {children}
    </SidebarShell>
  );
}
