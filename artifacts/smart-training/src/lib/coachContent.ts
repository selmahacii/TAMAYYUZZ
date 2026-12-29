// Client-side mirrors of the Worker's per-kind upload limits (worker.js)
// — used for instant feedback before the request is sent.
export const MAX_UPLOAD_BYTES = {
  image: 5 * 1024 * 1024,
  video: 15 * 1024 * 1024,
  pdf: 15 * 1024 * 1024,
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
