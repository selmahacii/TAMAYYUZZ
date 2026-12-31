import { AlertTriangle } from "lucide-react";
import { formatBytes } from "@/lib/coachContent";

/** Affiché quand la vidéo choisie dépasse ce que le site peut garder. */
export function HeavyVideoNotice({ size, lang }: { size: number; lang: "ar" | "fr" | "en" }) {
  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold">
          {{ ar: "الفيديو ثقيل جدًا", fr: "Cette vidéo est trop lourde", en: "This video is too heavy" }[lang]} ({formatBytes(size)})
        </p>
        <p>
          {{
            ar: "ارفعيه على YouTube (غير مدرج) ثم الصقي الرابط أدناه: ستوجَّه المتدربات إلى YouTube لمشاهدته.",
            fr: "Mettez-la sur YouTube (non répertoriée), puis collez le lien ci-dessous : vos étudiantes seront dirigées vers YouTube pour la regarder.",
            en: "Put it on YouTube (unlisted), then paste the link below: your students will be taken to YouTube to watch it.",
          }[lang]}
        </p>
        <a href="https://studio.youtube.com" target="_blank" rel="noopener noreferrer" className="font-bold underline">
          {{ ar: "فتح YouTube Studio", fr: "Ouvrir YouTube Studio", en: "Open YouTube Studio" }[lang]}
        </a>
      </div>
    </div>
  );
}
