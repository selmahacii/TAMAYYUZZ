import { useMutation } from "@tanstack/react-query";
import { uploadFile } from "@workspace/api-client-react";
import { MAX_UPLOAD_BYTES, formatBytes } from "@/lib/coachContent";

/** Les photos JPEG, PNG ou WebP trop lourdes sont réduites avant l'envoi. */
export const canShrink = (file: File) => /^image\/(jpeg|png|webp)$/.test(file.type);

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // les zones transparentes deviennent blanches en JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function useSmartUpload() {
  return useMutation({
    mutationFn: async ({ data }: { data: { file: File } }) => {
      let file = data.file;
      if (canShrink(file) && file.size > MAX_UPLOAD_BYTES.image) file = await shrink(file);
      const max = file.type.startsWith("image/") ? MAX_UPLOAD_BYTES.image : MAX_UPLOAD_BYTES.pdf;
      if (file.size > max) {
        const error = `Fichier trop lourd (${formatBytes(file.size)}, maximum ${formatBytes(max)}). Compressez-le ou collez un lien Google Drive. · الملف كبير جدًا`;
        throw Object.assign(new Error(error), { data: { error } });
      }
      return uploadFile({ file });
    },
  });
}
