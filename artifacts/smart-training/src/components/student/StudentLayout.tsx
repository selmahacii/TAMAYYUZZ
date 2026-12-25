import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { useGetCategories } from "@workspace/api-client-react";
import {
  Home, Compass, GraduationCap, Award,
  UserCircle, ChevronDown, ChevronRight, LogOut, Menu, X, LifeBuoy, HelpCircle,
  Search, Bell, User, BookOpen, Layers, Users, Headphones, ShieldCheck
} from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { NotificationBell } from "@/components/shared/NotificationBell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface StudentLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  hideSidebar?: boolean;
}

export function StudentLayout({ children, title, subtitle, hideSidebar = false }: StudentLayoutProps) {
  const { user, logout } = useAuth();
  const { lang, isRTL } = useI18n();
  const [location, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: rawCategories } = useGetCategories();
  const categories = Array.isArray(rawCategories) ? rawCategories : [
    "Finance", "Technology", "Marketing", "Entrepreneuriat", "Personal Development", "Design", "Academic Research", "Management"
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchDialogOpen(false);
      setLocation(`/student/courses?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const navLinks = [
    { key: "home", label: { ar: "الرئيسية", fr: "Accueil", en: "Home" }[lang], href: "/student/home" },
    { key: "sections", label: { ar: "الأقسام", fr: "Sections", en: "Sections" }[lang], isDropdown: true },
    { key: "coaches", label: { ar: "المدربون والخبراء", fr: "Formateurs & Experts", en: "Coaches & Experts" }[lang], href: "/student/coaches" },
    { key: "ebooks", label: { ar: "الكتب الرقمية", fr: "Livres Numériques", en: "Digital Books" }[lang], href: "/student/books" },
    { key: "library", label: { ar: "المكتبة", fr: "Bibliothèque", en: "Library" }[lang], href: "/student/library" },
    { key: "about", label: { ar: "عن المنصة", fr: "À propos", en: "About Us" }[lang], href: "/about" },
    { key: "support", label: { ar: "الدعم والمساعدة", fr: "Support & Aide", en: "Support" }[lang], href: "/student/support" },
  ];

  const isLinkActive = (href?: string, isDropdown?: boolean) => {
    if (!href) {
      if (isDropdown) return location.startsWith("/student/courses");
      return false;
    }
    if (href === "/student/home") return location === "/student/home";
    return location === href || location.startsWith(href + "?");
  };

  // Keyboard shortcut Ctrl+K to open search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchDialogOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[#f8faf8] text-foreground flex flex-col font-sans" dir={isRTL ? "rtl" : "ltr"}>
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-neutral-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Left: Brand Logo & Desktop Navigation */}
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/student/home" className="min-w-0">
              <div className="cursor-pointer min-w-0">
                <Logo compact />
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden xl:flex items-center gap-0.5 shrink-0">
              {navLinks.map((link) => {
                if (link.isDropdown) {
                  const active = isLinkActive(undefined, true);
                  return (
                    <DropdownMenu key={link.key}>
                      <DropdownMenuTrigger asChild>
                        <button
                          className={`px-2 h-10 inline-flex items-center rounded-lg text-sm font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap focus:outline-none ${
                            active
                              ? "text-[#0c3b2e] bg-[#0c3b2e]/5 border-b-2 border-[#0c3b2e] rounded-b-none"
                              : "text-neutral-700 hover:text-[#0c3b2e] hover:bg-neutral-50"
                          }`}
                        >
                          <span>{link.label}</span>
                          <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align={isRTL ? "end" : "start"} className="w-56 bg-white border border-neutral-200 p-1.5 shadow-xl rounded-xl text-xs z-50">
                        <DropdownMenuLabel className="px-3 py-1.5 text-xs font-bold text-neutral-400 uppercase tracking-wider">
                          {{ ar: "تصفح حسب التخصص", fr: "Spécialités Disponibles", en: "Available Fields" }[lang]}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <div className="py-1 space-y-0.5">
                          <DropdownMenuItem asChild>
                            <Link href="/student/courses" className="flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer hover:bg-neutral-100 font-bold text-foreground">
                              <span>{{ ar: "جميع التخصصات والدورات", fr: "Toutes les formations", en: "All Courses" }[lang]}</span>
                              <ChevronRight className={`w-3.5 h-3.5 text-neutral-400 ${isRTL ? "rotate-180" : ""}`} />
                            </Link>
                          </DropdownMenuItem>
                          {categories.map((cat) => (
                            <DropdownMenuItem key={cat} asChild>
                              <Link
                                href={`/student/courses?category=${encodeURIComponent(cat)}`}
                                className="flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer hover:bg-neutral-100 font-semibold text-neutral-700"
                              >
                                <span>{cat}</span>
                                <ChevronRight className={`w-3 h-3 text-neutral-400 ${isRTL ? "rotate-180" : ""}`} />
                              </Link>
                            </DropdownMenuItem>
                          ))}
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  );
                }

                const active = isLinkActive(link.href);
                return (
                  <Link key={link.key} href={link.href!}>
                    <span
                      className={`px-2 h-10 inline-flex items-center rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "text-[#0c3b2e] bg-[#0c3b2e]/5 border-b-2 border-[#0c3b2e] rounded-b-none"
                          : "text-neutral-700 hover:text-[#0c3b2e] hover:bg-neutral-50"
                      }`}
                    >
                      {link.label}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Round Search Button, Language Switcher, Notification Bell, User Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Search Round Button */}
            <button
              onClick={() => setSearchDialogOpen(true)}
              className="w-10 h-10 rounded-full bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200/80 flex items-center justify-center text-neutral-700 transition-colors focus:outline-none shadow-2xs"
              aria-label={{ ar: "بحث", fr: "Rechercher", en: "Search" }[lang]}
              title={{ ar: "بحث (Ctrl+K)", fr: "Recherche (Ctrl+K)", en: "Search (Ctrl+K)" }[lang]}
            >
              <Search className="w-4 h-4" />
            </button>

            <LanguageSwitcher className="hidden md:flex" />

            {/* Notification Bell with Red Badge */}
            <NotificationBell />

            {/* User Profile Avatar with Gold Border and Initial */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button aria-label={{ ar: "حسابي", fr: "Mon compte", en: "My account" }[lang]} className="flex items-center gap-2 rounded-full hover:opacity-90 transition-opacity focus:outline-none">
                  <div className="w-10 h-10 rounded-full bg-[#0c3b2e] text-[#d4af37] border-2 border-[#d4af37]/60 flex items-center justify-center font-extrabold text-xs shrink-0 shadow-xs">
                    {user?.name ? user.name.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
                  </div>
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align={isRTL ? "start" : "end"} className="w-56 bg-white border border-neutral-200 p-1.5 shadow-xl rounded-xl text-xs z-50">
                <DropdownMenuLabel className="p-2 border-b border-neutral-100">
                  <div className="font-bold text-foreground text-sm truncate">{user?.name}</div>
                  <div className="text-xs text-neutral-500 font-mono truncate">{user?.email}</div>
                  <span className="inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {{ ar: "فضاء الطالبة", fr: "Espace étudiante", en: "Student Space" }[lang]}
                  </span>
                </DropdownMenuLabel>

                <div className="py-1">
                  <DropdownMenuItem asChild>
                    <Link href="/student/profile" className="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-neutral-50 font-medium">
                      <UserCircle className="w-4 h-4 text-neutral-600" />
                      {{ ar: "الملف الشخصي", fr: "Mon Profil", en: "My Profile" }[lang]}
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link href="/student/my-courses" className="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-neutral-50 font-medium">
                      <GraduationCap className="w-4 h-4 text-neutral-600" />
                      {{ ar: "دوراتي التعليمية", fr: "Mes Formations", en: "My Courses" }[lang]}
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link href="/student/library" className="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-neutral-50 font-medium">
                      <BookOpen className="w-4 h-4 text-neutral-600" />
                      {{ ar: "مكتبتي الرقمية", fr: "Ma Bibliothèque", en: "My Library" }[lang]}
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link href="/student/certificates" className="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-neutral-50 font-medium">
                      <Award className="w-4 h-4 text-neutral-600" />
                      {{ ar: "شهاداتي المعتمدة", fr: "Mes Certificats", en: "My Certificates" }[lang]}
                    </Link>
                  </DropdownMenuItem>

                </div>

                <DropdownMenuSeparator />

                <div className="py-1">
                  <DropdownMenuItem asChild>
                    <Link href="/student/support" className="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-neutral-50 font-medium">
                      <Headphones className="w-4 h-4 text-neutral-600" />
                      {{ ar: "الدعم والمساعدة", fr: "Support & Aide", en: "Support" }[lang]}
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-rose-600 hover:bg-rose-50 font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    {{ ar: "تسجيل الخروج", fr: "Déconnexion", en: "Sign Out" }[lang]}
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={{ ar: "القائمة", fr: "Menu", en: "Menu" }[lang]}
              aria-expanded={mobileMenuOpen}
              className="xl:hidden w-10 h-10 flex items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 focus:outline-none"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-neutral-200 bg-white px-4 py-3 space-y-1 shadow-lg max-h-[calc(100dvh-4rem)] overflow-y-auto">
            <LanguageSwitcher className="md:hidden mb-2" />
            {navLinks.map((link) => {
              if (link.isDropdown) {
                return (
                  <div key={link.key} className="py-1 border-b border-neutral-100">
                    <span className="text-xs font-bold text-neutral-400 px-3 uppercase block mb-1">
                      {link.label}
                    </span>
                    <div className="grid grid-cols-2 gap-1 px-1">
                      {categories.slice(0, 6).map((cat) => (
                        <Link
                          key={cat}
                          href={`/student/courses?category=${encodeURIComponent(cat)}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center min-h-11 px-3 rounded-lg text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                          {cat}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              }

              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.key}
                  href={link.href!}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center min-h-11 px-3 rounded-lg text-sm font-semibold transition-colors ${
                    active ? "bg-[#0c3b2e] text-white" : "text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Instant Search Dialog */}
      <Dialog open={searchDialogOpen} onOpenChange={setSearchDialogOpen}>
        <DialogContent className="max-w-lg bg-white border border-neutral-200 p-6 rounded-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-800" />
              <span>{{ ar: "البحث في منصة التميز الرقمي", fr: "Rechercher sur Tamayyuz", en: "Search on Tamayyuz" }[lang]}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSearchSubmit} className="mt-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <Input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={{
                  ar: "ابحث عن دورة، كتاب أكاديمي، أستاذ أو تخصص...",
                  fr: "Rechercher par titre de formation, manuel, formateur...",
                  en: "Search course, textbook, instructor...",
                }[lang]}
                className="ps-10 pe-4 h-12 rounded-xl bg-neutral-50 border-neutral-300 text-sm focus:bg-white focus:border-[#0c3b2e]"
              />
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-neutral-400">
                {{ ar: "اضغط Enter للبحث السريع", fr: "Appuyez sur Entrée pour valider", en: "Press Enter to search" }[lang]}
              </span>
              <Button type="submit" size="sm" className="bg-[#0c3b2e] hover:bg-[#07241c] text-white font-bold text-xs h-9 px-4 rounded-xl">
                {{ ar: "بحث", fr: "Rechercher", en: "Search" }[lang]}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-6 py-5 sm:py-8">
        {title && (
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">
              {title}
            </h1>
            {subtitle && (
              <p className="text-neutral-500 text-xs sm:text-sm mt-1">
                {subtitle}
              </p>
            )}
          </div>
        )}
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-neutral-200/80 py-8 text-neutral-600 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo />
          </div>

          <p className="text-xs text-neutral-500 text-center sm:text-start">
            © {new Date().getFullYear()} {{ ar: "منصة التميز الرقمي. جميع الحقوق محفوظة.", fr: "Plateforme Numérique Tamayyuz. Tous droits réservés.", en: "Tamayyuz Digital Platform. All rights reserved." }[lang]}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-semibold text-neutral-600">
            <Link href="/about" className="hover:text-[#0c3b2e]">{{ ar: "عن المنصة", fr: "À Propos", en: "About Us" }[lang]}</Link>
            <span>·</span>
            <Link href="/help" className="hover:text-[#0c3b2e]">{{ ar: "مركز المساعدة", fr: "Centre d'Aide", en: "Help Center" }[lang]}</Link>
            <span>·</span>
            <Link href="/student/support" className="hover:text-[#0c3b2e]">{{ ar: "الدعم الفني", fr: "Support Technique", en: "Support" }[lang]}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
