import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { Logo, LogoMark } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { NotificationBell } from "@/components/shared/NotificationBell";

export interface NavSection {
  key: string;
  label: string;
  items: { key: string; label: string; href: string; icon: ReactNode; badge?: number }[];
}

interface SidebarShellProps {
  sections: NavSection[];
  homeHref: string;
  roleLabel: string;
  title?: string;
  subtitle?: string;
  banner?: ReactNode;
  children: ReactNode;
}

/** Cadre commun aux espaces formateur et administration. */
export function SidebarShell({ sections, homeHref, roleLabel, title, subtitle, banner, children }: SidebarShellProps) {
  const { user, logout } = useAuth();
  const { t, lang } = useI18n();
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar_collapsed") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [location]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    localStorage.setItem("sidebar_collapsed", collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };

  const menuLabel = { ar: "القائمة", fr: "Menu", en: "Menu" }[lang];
  const closeLabel = { ar: "إغلاق", fr: "Fermer", en: "Close" }[lang];
  const initials = user?.name?.trim().split(/\s+/).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "?";

  const sidebar = (mini: boolean, mobile: boolean) => (
    <aside className={`flex flex-col h-full bg-white border-e border-border ${mini ? "w-[4.5rem]" : mobile ? "w-[min(18rem,85vw)]" : "w-64"}`}>
      <div className={`flex items-center h-16 shrink-0 border-b border-border ${mini ? "justify-center" : "justify-between ps-4 pe-2"}`}>
        <Link href={homeHref} aria-label="Tamayyuz" className="min-w-0">
          {mini ? <LogoMark /> : <Logo tagline={roleLabel} />}
        </Link>
        {mobile && (
          <button type="button" aria-label={closeLabel} onClick={() => setMobileOpen(false)} className="w-10 h-10 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav aria-label={menuLabel} className="flex-1 overflow-y-auto overscroll-contain py-3 px-2">
        {sections.map((section) => (
          <div key={section.key} className="mb-3">
            {!mini && <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{section.label}</p>}
            {section.items.map((item) => {
              const active = location === item.href || location.startsWith(item.href + "/");
              const badge = item.badge ? (item.badge > 9 ? "9+" : item.badge) : null;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={mini ? item.label : undefined}
                  title={mini ? item.label : undefined}
                  className={`relative flex items-center gap-3 min-h-10 px-3 rounded-lg mb-0.5 text-sm transition-colors ${mini ? "justify-center" : ""} ${
                    active ? "bg-primary text-white font-semibold" : "text-foreground/75 font-medium hover:text-primary hover:bg-accent"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!mini && <span className="flex-1 truncate">{item.label}</span>}
                  {badge && (
                    <span className={`min-w-5 h-5 px-1 rounded-full flex items-center justify-center text-xs font-bold bg-gold text-primary ${mini ? "absolute top-0 end-0" : ""}`}>
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-border space-y-3 shrink-0">
        {mobile && <LanguageSwitcher />}
        <div className={`flex items-center gap-2.5 ${mini ? "flex-col" : ""}`}>
          <span className="w-9 h-9 rounded-full flex items-center justify-center text-gold text-xs font-bold shrink-0 bg-primary">{initials}</span>
          {!mini && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{roleLabel}</p>
            </div>
          )}
          <button type="button" onClick={logout} aria-label={t("nav.logout")} title={t("nav.logout")} className="w-10 h-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
            <LogOut className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <div className="hidden lg:block h-full shrink-0">{sidebar(collapsed, false)}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label={menuLabel}>
          <div className="h-full animate-in fade-in duration-150">{sidebar(false, true)}</div>
          <button type="button" aria-label={closeLabel} className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between gap-3 px-3 sm:px-4 shrink-0 border-b border-border bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" aria-label={menuLabel} onClick={() => setMobileOpen(true)} className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-foreground hover:bg-muted shrink-0">
              <Menu className="w-5 h-5" />
            </button>
            <button type="button" aria-label={menuLabel} aria-expanded={!collapsed} onClick={toggleCollapsed} className="hidden lg:flex w-10 h-10 rounded-lg items-center justify-center text-muted-foreground hover:bg-muted shrink-0">
              {collapsed ? <PanelLeftOpen className="w-5 h-5 rtl:-scale-x-100" /> : <PanelLeftClose className="w-5 h-5 rtl:-scale-x-100" />}
            </button>
            {title && (
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold truncate leading-tight">{title}</h1>
                {subtitle && <p className="text-muted-foreground text-xs truncate hidden sm:block">{subtitle}</p>}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />
            <LanguageSwitcher className="hidden lg:flex" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {banner}
          <div className="p-4 sm:p-6 max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
