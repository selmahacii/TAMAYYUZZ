import { useId } from "react";

const TEXT = {
  ar: { ring: "TAMAYYUZ • منصة التميز للتكوين • الجزائر • ", ok: "موثّقة" },
  fr: { ring: "TAMAYYUZ ALGÉRIE • PLATEFORME DE FORMATION • ", ok: "VÉRIFIÉ" },
  en: { ring: "TAMAYYUZ ALGERIA • ONLINE TRAINING PLATFORM • ", ok: "VERIFIED" },
};

export function CertificateStamp({ code, size = 128, color = "#0c3b2e", lang = "fr" }: { code: string; size?: number | string; color?: string; lang?: "ar" | "fr" | "en" }) {
  const ringId = `cert-stamp-ring-${useId()}`;
  return (
    <div style={{ width: size, height: size, transform: "rotate(-7deg)" }} className="shrink-0" dir="ltr">
      <svg viewBox="0 0 160 160" width="100%" height="100%">
        <defs>
          <path id={ringId} d="M 80,80 m -62,0 a 62,62 0 1,1 124,0 a 62,62 0 1,1 -124,0" />
        </defs>
        <circle cx="80" cy="80" r="76" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="80" cy="80" r="70" fill="none" stroke={color} strokeWidth="0.8" />
        <circle cx="80" cy="80" r="50" fill="none" stroke={color} strokeWidth="1" />
        <text fill={color} fontSize="9" fontWeight="700" letterSpacing={lang === "ar" ? 0 : 1}>
          <textPath href={`#${ringId}`} textLength="386" lengthAdjust="spacing">{TEXT[lang].ring}</textPath>
        </text>
        <g stroke={color} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M80 50 L98 59 V76 C98 90 90 100 80 104 C70 100 62 90 62 76 V59 Z" />
          <path d="M72 77 L78 83 L90 69" />
        </g>
        <text x="80" y="119" textAnchor="middle" fill={color} fontSize="9" fontWeight="700">{TEXT[lang].ok}</text>
      </svg>
    </div>
  );
}
