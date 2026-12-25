import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { CoachLayout } from "@/components/coach/CoachLayout";
import { StudentLayout } from "@/components/student/StudentLayout";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";

/**
 * Wraps a page that's reachable by any role AND by logged-out visitors
 * (course detail, certificate view, ...) in that role's real sidebar shell.
 * Logged-out visitors get the same minimal header used on the marketplace —
 * never the old flat NavBar, per the "sidebar everywhere, no navbar" direction.
 */
export function RoleAwareShell({ children, title, subtitle }: { children: ReactNode; title?: string; subtitle?: string }) {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [, setLocation] = useLocation();

  if (user?.role === "admin") return <AdminLayout title={title} subtitle={subtitle}>{children}</AdminLayout>;
  if (user?.role === "coach") return <CoachLayout title={title} subtitle={subtitle}>{children}</CoachLayout>;
  if (user?.role === "student") return <StudentLayout title={title} subtitle={subtitle}>{children}</StudentLayout>;

  return (
    <div className="min-h-dvh bg-background">
      <header className="max-w-6xl mx-auto px-4 h-20 flex items-center justify-between gap-3">
        <Link href="/marketplace" aria-label="Tamayyuz">
          <Logo compact />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher className="hidden sm:flex" />
          <button onClick={() => setLocation("/login")} className="text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors px-3 h-10 whitespace-nowrap">
            {{ ar: "تسجيل الدخول", fr: "Se connecter", en: "Log in" }[lang]}
          </button>
          <Button className="bg-primary hover:bg-primary/90 text-white font-bold rounded-full px-5" onClick={() => setLocation("/register")}>
            {{ ar: "إنشاء حساب", fr: "S'inscrire", en: "Sign up" }[lang]}
          </Button>
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-4 pb-8">{children}</div>
      <LanguageSwitcher className="sm:hidden w-40 mx-auto mb-8" />
    </div>
  );
}
