import { useState, useRef, useEffect } from "react";
import { ExternalLink } from "lucide-react";

export function VideoPlayer({ url, lessonId, lang }: { url: string; lessonId: number; lang: "ar" | "fr" | "en" }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const storageKey = `tamayuz_video_pos_${lessonId}`;

  // Restore saved timestamp
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const time = parseFloat(saved);
      if (!isNaN(time) && time > 0) {
        video.currentTime = time;
      }
    }

    let lastSent = 0;
    const handleTimeUpdate = () => {
      const current = video.currentTime;
      if (current > 2) {
        localStorage.setItem(storageKey, String(current));
        const now = Date.now();
        if (now - lastSent > 5000) {
          lastSent = now;
          const token = localStorage.getItem("auth_token");
          if (token) {
            fetch(`/api/progress/lesson/${lessonId}/timestamp`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ seconds: Math.floor(current) }),
            }).catch(() => {});
          }
        }
      }
    };

    // Keyboard shortcuts: Space = play/pause, Left = -10s, Right = +10s
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in textarea / input
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (video.paused) video.play(); else video.pause();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 10);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        video.currentTime = Math.min(video.duration || 99999, video.currentTime + 10);
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lessonId, storageKey]);

  const changeSpeed = (speed: number) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const youtubeId = /youtu\.?be/.test(url) ? url.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})/)?.[1] : null;
  if (youtubeId) {
    return (
      <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}`}
          className="absolute inset-0 w-full h-full rounded-xl"
          allowFullScreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        />
      </div>
    );
  }

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return (
      <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
        <iframe
          src={`https://player.vimeo.com/video/${vimeoMatch[1]}`}
          className="absolute inset-0 w-full h-full rounded-xl"
          allowFullScreen
          allow="autoplay; fullscreen; picture-in-picture"
        />
      </div>
    );
  }

  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) {
    return (
      <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
        <iframe
          src={`https://drive.google.com/file/d/${driveMatch[1]}/preview`}
          className="absolute inset-0 w-full h-full rounded-xl"
          allowFullScreen
          allow="autoplay"
        />
      </div>
    );
  }

  // Autre lien (Zoom, Facebook, dossier Drive…) : le bouton « Ouvrir le lien » ci-dessous suffit.
  if (!url.startsWith("/api/uploads/") && !/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)) return null;

  return (
    <div className="space-y-2">
      <video
        ref={videoRef}
        src={url}
        controls
        className="w-full rounded-xl max-h-96 shadow-sm"
        style={{ background: "#000" }}
      >
        {{ ar: "متصفحك لا يدعم تشغيل الفيديو.", fr: "Votre navigateur ne supporte pas la lecture vidéo.", en: "Your browser doesn't support video playback." }[lang]}
      </video>

      {/* Video Toolbar: Speed Controls and Shortcuts hint */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-xs">{{ ar: "السرعة:", fr: "Vitesse :", en: "Speed:" }[lang]}</span>
          {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => changeSpeed(spd)}
              className={`px-2 py-0.5 rounded text-xs font-bold transition-all ${playbackRate === spd ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}
            >
              {spd}x
            </button>
          ))}
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground/70">
          <span>{{ ar: "[المسافة] إيقاف مؤقت", fr: "[Espace] Pause", en: "[Space] Pause" }[lang]}</span>
          <span>[← / →] ±10s</span>
        </div>
      </div>
    </div>
  );
}

export function ResourceLink({ url, label }: { url: string; label: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full sm:w-auto sm:inline-flex px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary/90">
      <ExternalLink className="w-4 h-4" /> {label}
    </a>
  );
}

// Un lien Drive « /view » ne s'affiche pas dans un cadre ; « /preview » oui.
export const framable = (url: string) => url.replace(/(drive\.google\.com\/file\/d\/[^/]+)\/(view|edit).*$/, "$1/preview");
