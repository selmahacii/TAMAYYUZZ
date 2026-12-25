import { useI18n } from "@/i18n";

/** Emblème officiel (globe, livre, étoile). `light` pour les fonds verts. */
export function LogoMark({ className = "w-10 h-10", light = false }: { className?: string; light?: boolean }) {
  return (
    <img
      src={light ? "/logo-light.webp" : "/logo.webp"}
      alt=""
      width={256}
      height={256}
      className={`object-contain shrink-0 ${className}`}
    />
  );
}

/** Emblème + nom : la seule signature de marque du site. */
export function Logo({ light = false, tagline, compact = false }: { light?: boolean; tagline?: string; compact?: boolean }) {
  const { lang } = useI18n();
  return (
    <span className="flex items-center gap-2.5 min-w-0">
      <LogoMark light={light} className="w-10 h-10" />
      <span className={`flex-col min-w-0 leading-tight ${compact ? "hidden sm:flex" : "flex"}`}>
        <span className={`text-base font-extrabold whitespace-nowrap ${light ? "text-white" : "text-primary"}`}>
          {lang === "ar" ? "منصة التميز" : "Tamayyuz"}
        </span>
        {tagline && (
          <span className={`text-xs truncate ${light ? "text-white/70" : "text-muted-foreground"}`}>{tagline}</span>
        )}
      </span>
    </span>
  );
}
