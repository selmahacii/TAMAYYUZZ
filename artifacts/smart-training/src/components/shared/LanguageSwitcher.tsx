import { useI18n } from "@/i18n";

const LANGS = [
  { code: "ar", label: "AR", name: "العربية" },
  { code: "fr", label: "FR", name: "Français" },
  { code: "en", label: "EN", name: "English" },
] as const;

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useI18n();
  return (
    <div role="group" aria-label="Langue / اللغة" className={`flex items-center gap-0.5 rounded-lg p-0.5 bg-muted ${className}`}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-label={l.name}
          aria-pressed={lang === l.code}
          onClick={() => setLang(l.code)}
          className={`flex-1 min-w-9 h-9 px-2 rounded-md text-xs font-bold transition-colors ${
            lang === l.code ? "bg-white text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
