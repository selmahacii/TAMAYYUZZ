import { CertificateStamp } from "./CertificateStamp";

export interface CertificateTemplateStyle {
  primaryColor: string;
  accentColor: string;
  logoUrl?: string | null;
  customTitleText?: string | null;
  signatureTitle?: string | null;
  fontFamily?: string | null;
  layout?: unknown;
}

export const CERTIFICATE_LAYOUTS = [
  { id: "classic", primary: "#0c3b2e", accent: "#b08d4c", label: { ar: "كلاسيكي", fr: "Classique", en: "Classic" } },
  { id: "modern", primary: "#0c3b2e", accent: "#c9a227", label: { ar: "عصري", fr: "Moderne", en: "Modern" } },
  { id: "elegant", primary: "#0c3b2e", accent: "#d9bc74", label: { ar: "فاخر", fr: "Prestige", en: "Prestige" } },
  { id: "floral", primary: "#7a2e4a", accent: "#c08a5a", label: { ar: "زهري", fr: "Floral", en: "Floral" } },
] as const;
export type CertificateLayout = (typeof CERTIFICATE_LAYOUTS)[number]["id"];

interface CertificateDocumentProps {
  studentName: string;
  courseName: string;
  coachName: string;
  issuedAt: string;
  code: string;
  examScore?: number | null;
  template?: CertificateTemplateStyle | null;
  lang: "ar" | "fr" | "en";
}

const BRAND = { primary: "#0c3b2e", accent: "#b08d4c" };
// Textes « d'usine » enregistrés en base : traités comme vides pour être traduits.
const FACTORY_TEXT = /^(certificat de réussite|direction tamayy?uz)$/i;
const custom = (v?: string | null) => (v?.trim() && !FACTORY_TEXT.test(v.trim()) ? v.trim() : "");

// Feuille A4 paysage. Toutes les tailles sont en « cqw » (1 % de la largeur de la
// feuille) : le rendu est identique sur téléphone, sur ordinateur et à l'impression.
export function CertificateDocument({ studentName, courseName, coachName, issuedAt, code, examScore, template, lang }: CertificateDocumentProps) {
  // Les anciens modèles « ardoise » d'usine prennent les couleurs de la marque.
  const oldDefault = template?.primaryColor === "#0f172a" && template?.accentColor === "#334155";
  const primary = !template || oldDefault ? BRAND.primary : template.primaryColor;
  const accent = !template || oldDefault ? BRAND.accent : template.accentColor;
  const isAr = lang === "ar";
  const layout: CertificateLayout = CERTIFICATE_LAYOUTS.find((l) => l.id === template?.layout)?.id ?? "classic";
  const dark = layout === "elegant";
  const modern = layout === "modern";
  // Couleurs du texte : claires sur le fond foncé du modèle Prestige.
  const ink = dark ? "#fdf6e3" : "#1c1917";
  const muted = dark ? "text-[#d8d2bd]" : "text-neutral-500";
  const strong = dark ? accent : primary;
  const serif = isAr
    ? "'Cairo', sans-serif"
    : template?.fontFamily === "sans" ? "'Inter', sans-serif" : "Georgia, 'Times New Roman', serif";
  const caps = isAr ? "" : "uppercase tracking-[0.22em]";

  const title = custom(template?.customTitleText) || { ar: "شهادة إتمام التكوين", fr: "Certificat de réussite", en: "Certificate of Completion" }[lang];
  const signature = custom(template?.signatureTitle) || { ar: "إدارة Tamayyuz", fr: "Direction Tamayyuz", en: "Tamayyuz Board" }[lang];
  const issuedDate = new Date(issuedAt).toLocaleDateString({ ar: "ar-DZ", fr: "fr-FR", en: "en-GB" }[lang], { day: "numeric", month: "long", year: "numeric" });
  // Les noms très longs rétrécissent au lieu de déborder.
  const nameSize = studentName.length > 34 ? "3.6cqw" : studentName.length > 24 ? "4.4cqw" : "5.4cqw";

  return (
    <div className="certificate-sheet w-full" style={{ containerType: "inline-size" }} dir={isAr ? "rtl" : "ltr"}>
      <div className="relative w-full aspect-[297/210] overflow-hidden [print-color-adjust:exact] [-webkit-print-color-adjust:exact]" style={{ fontFamily: isAr ? "'Cairo', sans-serif" : "'Inter', sans-serif", background: dark ? primary : modern ? "#ffffff" : "#fffdf8", color: ink }}>
        <Decor layout={layout} primary={primary} accent={accent} isAr={isAr} />
        <img src={dark ? "/logo-light.webp" : "/logo.webp"} alt="" aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[34cqw] opacity-[0.05] grayscale pointer-events-none select-none" />

        <div className={`absolute flex flex-col items-center text-center ${modern ? "top-[3.5cqw] bottom-[3cqw] end-[3.5cqw] start-[12cqw]" : "inset-[4.6cqw]"}`}>
          <div className="flex items-center gap-[1cqw]">
            <img src={template?.logoUrl || (dark ? "/logo-light.webp" : "/logo.webp")} alt="Tamayyuz" className="w-[5cqw] h-[5cqw] object-contain" />
            <div className="text-start leading-tight">
              <p className="text-[2.2cqw] font-black" style={{ color: strong }}>{isAr ? "منصة التميز" : "Tamayyuz"}</p>
              <p className={`text-[0.95cqw] font-semibold ${muted} ${caps}`}>{{ ar: "منصة التكوين", fr: "Plateforme de formation", en: "Training platform" }[lang]}</p>
            </div>
          </div>

          <h1 className={`mt-[1.8cqw] text-[3.5cqw] font-bold leading-tight ${isAr ? "" : "uppercase tracking-[0.1em]"}`} style={{ color: strong, fontFamily: serif }}>{title}</h1>
          <div className="mt-[1cqw] flex items-center gap-[0.8cqw]" aria-hidden="true">
            <span className="w-[9cqw] h-[0.14cqw]" style={{ background: accent }} />
            <span className="w-[0.9cqw] h-[0.9cqw] rotate-45" style={{ background: accent }} />
            <span className="w-[9cqw] h-[0.14cqw]" style={{ background: accent }} />
          </div>

          <p className={`mt-[1.6cqw] text-[1.45cqw] ${muted}`}>{{ ar: "تُمنح هذه الشهادة إلى", fr: "Ce certificat est décerné à", en: "This certificate is awarded to" }[lang]}</p>
          <h2 className="mt-[0.4cqw] max-w-full px-[3cqw] pb-[0.6cqw] font-bold leading-[1.25] break-words line-clamp-2 min-w-[40cqw]" style={{ fontSize: nameSize, fontFamily: serif, color: ink, borderBottom: `0.14cqw solid ${accent}` }}>{studentName}</h2>

          <p className={`mt-[1.3cqw] text-[1.45cqw] ${muted}`}>{{ ar: "لإتمامها بنجاح الدورة التكوينية", fr: "pour avoir suivi et réussi la formation", en: "for successfully completing the course" }[lang]}</p>
          <h3 className="mt-[0.4cqw] max-w-[68cqw] text-[2.4cqw] font-bold leading-snug line-clamp-2" style={{ color: strong }}>{courseName}</h3>
          <p className={`mt-[0.5cqw] text-[1.3cqw] ${muted}`}>
            {{ ar: "بإشراف", fr: "Animée par", en: "Led by" }[lang]} <span className={`font-semibold ${dark ? "text-white" : "text-neutral-800"}`}>{coachName}</span>
            {typeof examScore === "number" && (
              <> · {{ ar: "نتيجة الامتحان", fr: "Examen final", en: "Final exam" }[lang]} <span className={`font-semibold ${dark ? "text-white" : "text-neutral-800"}`} dir="ltr">{examScore}/100</span></>
            )}
          </p>

          <div className="mt-auto w-full grid grid-cols-3 items-end px-[2.5cqw]">
            <div className="flex flex-col items-center">
              <p className="text-[1.5cqw] font-semibold pb-[0.6cqw]">{issuedDate}</p>
              <span className="w-[18cqw] h-[0.1cqw] bg-neutral-400" />
              <p className={`mt-[0.5cqw] text-[1cqw] ${muted} ${caps}`}>{{ ar: "تاريخ الإصدار", fr: "Date de délivrance", en: "Date of issue" }[lang]}</p>
            </div>
            <div className="flex justify-center">
              <CertificateStamp code={code} size="11.5cqw" color={strong} lang={lang} />
            </div>
            <div className="flex flex-col items-center">
              <p className="text-[1.7cqw] italic pb-[0.5cqw]" style={{ fontFamily: serif }}>{signature}</p>
              <span className="w-[18cqw] h-[0.1cqw] bg-neutral-400" />
              <p className={`mt-[0.5cqw] text-[1cqw] ${muted} ${caps}`}>{{ ar: "التوقيع المعتمد", fr: "Signature autorisée", en: "Authorized signature" }[lang]}</p>
            </div>
          </div>
          <p className={`mt-[0.9cqw] text-[0.95cqw] ${muted}`}>
            {{ ar: "رقم الشهادة", fr: "Certificat N°", en: "Certificate No." }[lang]} <span className={`font-mono font-bold ${dark ? "text-white" : "text-neutral-700"}`} dir="ltr">{code}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function Decor({ layout, primary, accent, isAr }: { layout: CertificateLayout; primary: string; accent: string; isAr: boolean }) {
  const corners = ["top-[2.7cqw] left-[2.7cqw]", "top-[2.7cqw] right-[2.7cqw] rotate-90", "bottom-[2.7cqw] right-[2.7cqw] rotate-180", "bottom-[2.7cqw] left-[2.7cqw] -rotate-90"];

  if (layout === "modern") {
    return (
      <div aria-hidden="true">
        <div className="absolute inset-y-0 start-0 w-[9cqw]" style={{ background: primary }} />
        <div className="absolute inset-y-0 start-[9cqw] w-[0.7cqw]" style={{ background: accent }} />
        <div className={`absolute top-0 end-0 w-[16cqw] h-[16cqw] rounded-full opacity-10 -translate-y-1/2 ${isAr ? "-translate-x-1/2" : "translate-x-1/2"}`} style={{ background: primary }} />
        <div className={`absolute bottom-0 end-0 w-[22cqw] h-[22cqw] rounded-full opacity-[0.07] translate-y-1/2 ${isAr ? "-translate-x-1/2" : "translate-x-1/2"}`} style={{ background: accent }} />
      </div>
    );
  }

  if (layout === "elegant") {
    return (
      <div aria-hidden="true">
        <div className="absolute inset-[1.8cqw]" style={{ border: `0.3cqw solid ${accent}` }} />
        <div className="absolute inset-[2.7cqw]" style={{ border: `0.1cqw solid ${accent}` }} />
        {corners.map((pos) => (
          <svg key={pos} viewBox="0 0 60 60" className={`absolute w-[8cqw] h-[8cqw] ${pos}`} fill="none" stroke={accent} strokeWidth="1.2">
            <path d="M4 56V4H56" />
            <path d="M11 40V11H40" />
            <rect x="14" y="14" width="7" height="7" transform="rotate(45 17.5 17.5)" fill={accent} />
          </svg>
        ))}
      </div>
    );
  }

  if (layout === "floral") {
    return (
      <div aria-hidden="true">
        <div className="absolute inset-[2cqw] rounded-[2cqw]" style={{ border: `0.2cqw solid ${primary}` }} />
        <div className="absolute inset-[2.8cqw] rounded-[1.4cqw]" style={{ border: `0.1cqw dashed ${accent}` }} />
        {["top-0 left-0", "top-0 right-0 rotate-90", "bottom-0 right-0 rotate-180", "bottom-0 left-0 -rotate-90"].map((pos) => (
          <svg key={pos} viewBox="0 0 100 100" className={`absolute w-[14cqw] h-[14cqw] ${pos}`} fill="none">
            <path d="M8 92C10 50 40 14 92 8" stroke={accent} strokeWidth="1" />
            {[[30, 30, 1], [62, 14, 0.6], [14, 62, 0.6]].map(([x, y, k]) => (
              <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${k})`}>
                {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-9" rx="6" ry="9" transform={`rotate(${r})`} fill={primary} opacity="0.75" />)}
                <circle r="4" fill={accent} />
              </g>
            ))}
            <path d="M44 22c6-8 14-8 16-4-4 6-10 8-16 4zM22 44c-8 6-8 14-4 16 6-4 8-10 4-16z" fill={accent} opacity="0.8" />
          </svg>
        ))}
      </div>
    );
  }

  return (
    <div aria-hidden="true">
      <div className="absolute inset-[1.6cqw]" style={{ border: `0.55cqw solid ${primary}` }} />
      <div className="absolute inset-[2.7cqw]" style={{ border: `0.14cqw solid ${accent}` }} />
      {corners.map((pos) => (
        <svg key={pos} viewBox="0 0 60 60" className={`absolute w-[6.5cqw] h-[6.5cqw] ${pos}`} fill="none">
          <path d="M0 0H60C32 4 4 32 0 60Z" fill={primary} />
          <path d="M6 48C9 28 28 9 48 6" stroke={accent} strokeWidth="1.6" />
        </svg>
      ))}
    </div>
  );
}
