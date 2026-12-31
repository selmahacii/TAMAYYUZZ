import { VideoPlayer, ResourceLink, framable } from "@/components/shared/VideoPlayer";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { RoleAwareShell } from "@/components/shared/RoleAwareShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { useToast } from "@/hooks/use-toast";
import {
  useGetMarketplaceCourse, useEnrollCourse,
  getGetMyEnrollmentsQueryKey, getGetMarketplaceCourseQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Users, Star, BookOpen, Play, FileText, HelpCircle, Award, CheckCircle, ArrowLeft, Tag, LogIn, UserPlus, Globe, GraduationCap, ClipboardList, Sparkles, ChevronDown, SearchX, Share2 } from "lucide-react";

const levelLabel: Record<string, { ar: string; fr: string; en: string }> = {
  beginner: { ar: "مبتدئ", fr: "Débutant", en: "Beginner" },
  intermediate: { ar: "متوسط", fr: "Intermédiaire", en: "Intermediate" },
  advanced: { ar: "متقدم", fr: "Avancé", en: "Advanced" },
};
const languageLabel: Record<string, { ar: string; fr: string; en: string }> = {
  fr: { ar: "الفرنسية", fr: "Français", en: "French" },
  ar: { ar: "العربية", fr: "Arabe", en: "Arabic" },
  en: { ar: "الإنجليزية", fr: "Anglais", en: "English" },
};
const typeIcon: Record<string, React.ReactNode> = {
  video: <Play className="w-3.5 h-3.5 text-blue-500" />,
  pdf: <FileText className="w-3.5 h-3.5 text-rose-500" />,
  quiz: <HelpCircle className="w-3.5 h-3.5 text-amber-500" />,
  text: <BookOpen className="w-3.5 h-3.5 text-emerald-500" />,
};

export default function CoursePublicDetailPage() {
  const params = useParams<{ id: string }>();
  const courseId = parseInt(params.id ?? "0");
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: course, isLoading } = useGetMarketplaceCourse(courseId, {
    query: { enabled: !!courseId, queryKey: getGetMarketplaceCourseQueryKey(courseId) },
  });
  const enrollMutation = useEnrollCourse();
  // Real reviews state
  const [realReviews, setRealReviews] = useState<any[]>([]);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const realReviewCount = realReviews.length;
  const realAvgRating = realReviewCount > 0
    ? (realReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / realReviewCount).toFixed(1)
    : null;

  useEffect(() => {
    if (!courseId) return;
    fetch(`/api/courses/${courseId}/reviews`)
      .then((res) => res.json())
      .then((data) => {
        if (data.reviews && Array.isArray(data.reviews)) {
          setRealReviews(data.reviews);
        }
      })
      .catch(() => {});
  }, [courseId]);

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || newComment.length < 5) {
      toast({
        title: ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]),
        description: ({ ar: "يجب أن يحتوي التعليق على 5 أحرف على الأقل.", fr: "Le commentaire doit comporter au moins 5 caractères.", en: "The comment must be at least 5 characters." }[lang]),
        variant: "destructive",
      });
      return;
    }
    setIsSubmittingReview(true);
    try {
      const token = localStorage.getItem("auth_token");
      const res = await fetch(`/api/courses/${courseId}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating: newRating, comment: newComment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ({ ar: "خطأ أثناء إرسال التقييم", fr: "Erreur lors de l'envoi de l'avis", en: "Could not send your review" }[lang]));

      toast({
        title: { ar: "تم تسجيل التقييم بنجاح", fr: "Avis publié avec succès !", en: "Review posted successfully!" }[lang],
        description: { ar: "شكراً لمشاركتكِ تجربتكِ التعليمية.", fr: "Merci d'avoir partagé votre retour d'expérience.", en: "Thank you for your feedback." }[lang],
      });
      setRealReviews((prev) => [data.review, ...prev.filter((r) => r.id !== data.review?.id)]);
      setNewComment("");
      queryClient.invalidateQueries({ queryKey: getGetMarketplaceCourseQueryKey(courseId) });
    } catch (err: any) {
      toast({ title: ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), description: err.message, variant: "destructive" });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const [expandedLessons, setExpandedLessons] = useState<Set<number>>(new Set());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const toggleLesson = (id: number) => setExpandedLessons((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const isEnrolled = course?.isEnrolled;
  const isPending = enrollMutation.isPending;

  const handlePrimaryAction = () => {
    if (!user) {
      toast({
        title: { ar: "يلزم إنشاء حساب", fr: "Un compte est nécessaire", en: "An account is required" }[lang],
        description: { ar: "أنشئي حسابًا مجانيًا أو سجّلي الدخول لمتابعة التسجيل.", fr: "Créez un compte gratuit ou connectez-vous pour continuer.", en: "Create a free account or log in to continue." }[lang],
      });
      setLocation(`/register?redirect=/course/${courseId}`);
      return;
    }
    if (isEnrolled) { setLocation(`/student/learn/${courseId}`); return; }

    enrollMutation.mutate(
      { data: { courseId } },
      {
        onSuccess: () => {
          toast({ title: { ar: "تم التسجيل!", fr: "Inscription confirmée !", en: "Enrolled!" }[lang], description: { ar: "حظًا موفقًا في تعلّمك!", fr: "Bonne chance dans votre apprentissage !", en: "Good luck with your learning!" }[lang] });
          queryClient.invalidateQueries({ queryKey: getGetMyEnrollmentsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMarketplaceCourseQueryKey(courseId) });
          setLocation(`/student/learn/${courseId}`);
        },
        onError: (err: any) => {
          toast({ title: { ar: "تعذّر التسجيل", fr: "Inscription impossible", en: "Could not enroll" }[lang], description: err?.data?.error ?? err?.message, variant: "destructive" });
        },
      }
    );
  };

  const primaryLabel = isPending
    ? { ar: "جاري التسجيل...", fr: "Inscription...", en: "Enrolling..." }[lang]
    : isEnrolled
    ? { ar: "متابعة الدورة", fr: "Continuer la formation", en: "Continue learning" }[lang]
    : { ar: "ابدئي مجانًا", fr: "Commencer gratuitement", en: "Start for free" }[lang];

  const preview = (course?.lessons as any[] | undefined)?.find((l) => l.isPreview);
  const coach = (course as any)?.coach as { name: string; bio: string | null; avatarUrl: string | null; domain: string | null; coursesCount: number } | null | undefined;

  const totalMin = course?.lessons?.reduce((acc, l) => acc + (l.durationMinutes || 0), 0) || 0;
  const durationLabel = totalMin >= 60 ? `${Math.floor(totalMin / 60)}h${totalMin % 60 ? ` ${totalMin % 60}min` : ""}`
    : totalMin > 0 ? `${totalMin}min` : course?.durationHours ? `${course.durationHours}h` : "—";

  if (isLoading) return (
    <RoleAwareShell>
      <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
    </RoleAwareShell>
  );

  if (!course) return (
    <RoleAwareShell>
      <div className="max-w-2xl mx-auto py-24 text-center text-muted-foreground">
        <SearchX className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
        <p>{{ ar: "الدورة غير موجودة", fr: "Formation introuvable", en: "Course not found" }[lang]}</p>
        <Link href="/marketplace" className="inline-block mt-4 text-primary font-bold hover:underline">
          {{ ar: "العودة إلى الدورات", fr: "Retour aux formations", en: "Back to courses" }[lang]}
        </Link>
      </div>
    </RoleAwareShell>
  );

  return (
    <RoleAwareShell>
        <button onClick={() => setLocation("/marketplace")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 text-sm transition-colors font-semibold">
          <ArrowLeft className="rtl:rotate-180 w-4 h-4" /> {{ ar: "العودة إلى الدورات", fr: "Retour aux formations", en: "Back to courses" }[lang]}
        </button>

        {!user && (
          <div className="mb-6 flex flex-wrap sm:flex-nowrap items-center gap-3 p-4 bg-emerald-50 border border-emerald-100 rounded-xl">
            <LogIn className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="text-sm text-emerald-900 flex-1">
              {{ ar: "سجّلي دخولك أو أنشئي حسابًا مجانيًا للتسجيل في هذه الدورة وتتبع تقدمك.", fr: "Connectez-vous ou créez un compte gratuit pour vous inscrire à cette formation et suivre votre progression.", en: "Log in or create a free account to enroll in this course and track your progress." }[lang]}
            </p>
            <Link href={`/register?redirect=/course/${courseId}`} className="shrink-0">
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-bold gap-1.5">
                <UserPlus className="w-3.5 h-3.5" />{{ ar: "إنشاء حساب", fr: "Créer un compte", en: "Sign up" }[lang]}
              </Button>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Hero */}
            <div className="bg-white border border-border shadow-sm rounded-2xl overflow-hidden">
              <div className="aspect-video sm:aspect-auto sm:h-64 bg-gradient-to-br from-[#144f3e] via-[#0c3b2e] to-[#07241c] relative">
                {course.imageUrl && <img src={course.imageUrl} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} fetchPriority="high" className="w-full h-full object-cover opacity-70" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-4 start-4 end-4">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/20 text-white backdrop-blur-sm me-2">{course.category}</span>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/20 text-white backdrop-blur-sm">{levelLabel[course.level]?.[lang] ?? course.level}</span>
                </div>
              </div>
              <div className="p-4 sm:p-6">
                <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug text-balance text-foreground mb-2">{course.title}</h1>
                {course.subtitle && <p className="text-foreground/60 text-sm mb-2">{course.subtitle}</p>}
                <p className="text-muted-foreground text-sm mb-4">{{ ar: "بواسطة", fr: "par", en: "by" }[lang]} <span className="text-foreground font-semibold">{course.coachName}</span></p>
                <p className="text-foreground/70 leading-relaxed whitespace-pre-line">{course.description}</p>

                {/* Calculated real duration and Share button */}
                <div className="flex items-center gap-4 mt-4 text-sm text-muted-foreground flex-wrap">
                  <span className="flex items-center gap-1.5"><Users className="w-4 h-4" />{course.enrollmentCount} {{ ar: "طالبة", fr: "apprenantes", en: "students" }[lang]}</span>
                  <span className="flex items-center gap-1.5"><BookOpen className="w-4 h-4" />{course.lessonCount} {{ ar: "دروس", fr: "leçons", en: "lessons" }[lang]}</span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    {durationLabel}
                  </span>
                  <span className="flex items-center gap-1.5"><Globe className="w-4 h-4" />{languageLabel[course.language]?.[lang] ?? course.language}</span>
                  {realReviewCount > 0 ? (
                    <span className="flex items-center gap-1.5"><Star className="w-4 h-4 text-amber-500 fill-amber-500" />{realAvgRating}/5 ({realReviewCount} {{ ar: "تقييم", fr: "avis", en: "reviews" }[lang]})</span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-muted-foreground"><Star className="w-4 h-4" />{{ ar: "جديد", fr: "Nouveau", en: "New" }[lang]}</span>
                  )}
                </div>

                {/* Social Share Buttons */}
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-border">
                  <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                    <Share2 className="w-3.5 h-3.5" /> {{ ar: "مشاركة:", fr: "Partager :", en: "Share:" }[lang]}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast({ title: { ar: "تم نسخ الرابط", fr: "Lien copié dans le presse-papier", en: "Link copied" }[lang] });
                    }}
                    className="px-2.5 py-1 rounded-lg inline-flex items-center min-h-9 bg-neutral-100 hover:bg-neutral-200 text-xs font-bold text-neutral-800 transition-colors"
                  >
                    {{ ar: "نسخ الرابط", fr: "Copier le lien", en: "Copy link" }[lang]}
                  </button>
                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${course.title} - ${window.location.href}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg inline-flex items-center min-h-9 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 transition-colors"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg inline-flex items-center min-h-9 bg-blue-50 hover:bg-blue-100 text-xs font-bold text-blue-700 transition-colors"
                  >
                    LinkedIn
                  </a>
                </div>

                {course.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {course.tags.map((t) => (
                      <span key={t} className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                        <Tag className="w-2.5 h-2.5" />{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Promotional Video Player */}
            {(course as any).promoVideoUrl && (
              <div className="bg-white border border-border shadow-sm rounded-2xl overflow-hidden p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Play className="w-5 h-5 text-neutral-800" />
                    {{ ar: "فيديو العرض الترويجي الرسمي", fr: "Aperçu vidéo de la formation", en: "Official Course Preview" }[lang]}
                  </h2>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800">
                    {{ ar: "معاينة مجانية", fr: "Extrait libre", en: "Free preview" }[lang]}
                  </span>
                </div>
                <div className="space-y-3">
                  <VideoPlayer url={(course as any).promoVideoUrl} lessonId={0} lang={lang} />
                  {!(course as any).promoVideoUrl.startsWith("/api/uploads/") && (
                    <ResourceLink url={(course as any).promoVideoUrl} label={{ ar: "فتح الرابط", fr: "Ouvrir le lien", en: "Open the link" }[lang]} />
                  )}
                </div>
              </div>
            )}

            {/* What you'll learn */}
            {course.learningObjectives?.length > 0 && (
              <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
                <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {{ ar: "ما ستتعلمينه", fr: "Ce que vous allez apprendre", en: "What you'll learn" }[lang]}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
                  {course.learningObjectives.map((obj, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="text-foreground/80 text-sm">{obj}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Requirements + Audience */}
            {(course.requirements?.length > 0 || course.targetAudience?.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {course.requirements?.length > 0 && (
                  <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
                    <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-blue-500" />
                      {{ ar: "المتطلبات", fr: "Prérequis", en: "Requirements" }[lang]}
                    </h2>
                    <ul className="space-y-2">
                      {course.requirements.map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                          <span className="w-1 h-1 rounded-full bg-foreground/40 mt-2 shrink-0" />{r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {course.targetAudience?.length > 0 && (
                  <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
                    <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-emerald-500" />
                      {{ ar: "لمن هذه الدورة", fr: "Pour qui est cette formation", en: "Who this course is for" }[lang]}
                    </h2>
                    <ul className="space-y-2">
                      {course.targetAudience.map((a, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                          <span className="w-1 h-1 rounded-full bg-foreground/40 mt-2 shrink-0" />{a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Curriculum */}
            <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-neutral-800" />
                  {{ ar: "محتوى الدورة والمنهاج", fr: "Programme et contenu détaillé", en: "Course curriculum" }[lang]}
                </h2>
                <span className="text-xs font-semibold text-muted-foreground">
                  {(course as any).chapters?.length ? `${(course as any).chapters.length} chapitres · ` : ""}{course.lessons.length} {{ ar: "درس", fr: "leçons", en: "lessons" }[lang]}
                </span>
              </div>

              {preview && !isEnrolled && (
                <button type="button" onClick={() => setPreviewOpen(true)} data-testid="button-preview" className="w-full mb-4 flex items-center gap-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-start hover:bg-emerald-100 transition-colors">
                  <span className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center shrink-0"><Play className="w-4 h-4" /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-emerald-900">{{ ar: "شاهدي درسًا مجانًا", fr: "Voir une leçon en aperçu gratuit", en: "Watch a free preview lesson" }[lang]}</span>
                    <span className="block text-xs text-emerald-800 truncate">{preview.title}</span>
                  </span>
                </button>
              )}

              {course.lessons.length === 0 ? (
                <p className="text-muted-foreground text-sm">{{ ar: "لا توجد دروس بعد", fr: "Aucune leçon pour le moment", en: "No lessons yet" }[lang]}</p>
              ) : (
                <div className="space-y-4">
                  {(course as any).chapters && (course as any).chapters.length > 0 ? (
                    ((course as any).chapters as any[]).map((chap: any, cIdx: number) => {
                      const chapLessons = course.lessons.filter((l) => l.chapterId === chap.id);
                      if (chapLessons.length === 0) return null;
                      return (
                        <div key={chap.id} className="rounded-xl border border-border overflow-hidden bg-neutral-50/50">
                          <div className="px-4 py-3 bg-neutral-100/70 border-b border-border flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0">
                                {cIdx + 1}
                              </span>
                              <div>
                                <h3 className="text-sm font-bold text-foreground">{chap.title}</h3>
                                {chap.description && <p className="text-xs text-muted-foreground mt-0.5">{chap.description}</p>}
                              </div>
                            </div>
                            <span className="text-xs font-mono text-muted-foreground">
                              {chapLessons.length} {{ ar: "درس", fr: "leçons", en: "lessons" }[lang]}
                            </span>
                          </div>
                          <div className="p-2 space-y-1.5">
                            {chapLessons.map((lesson, lIdx) => {
                              const isOpen = expandedLessons.has(lesson.id);
                              const canPreview = !!lesson.description;
                              return (
                                <div key={lesson.id} className="rounded-lg bg-white border border-border/80 overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => canPreview && toggleLesson(lesson.id)}
                                    disabled={!canPreview}
                                    className="w-full flex items-center gap-3 py-2 px-3 text-start disabled:cursor-default"
                                  >
                                    <span className="text-muted-foreground text-xs w-4 text-center shrink-0">{lIdx + 1}</span>
                                    {typeIcon[lesson.type] ?? typeIcon.text}
                                    <span className="text-foreground/85 text-xs font-medium flex-1">{lesson.title}</span>
                                    {lesson.durationMinutes && <span className="text-muted-foreground text-xs shrink-0">{lesson.durationMinutes}{{ ar: "دقيقة", fr: "min", en: "min" }[lang]}</span>}
                                    {canPreview ? (
                                      <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                                    ) : null}
                                  </button>
                                  {isOpen && canPreview && (
                                    <div className="px-3 pb-3 ps-10 text-xs text-foreground/60 leading-relaxed whitespace-pre-line border-t border-border/40 pt-2 bg-neutral-50/50">
                                      {lesson.description}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  ) : null}

                  {/* Lessons without chapter (if any) */}
                  {(() => {
                    const unassigned = (course as any).chapters?.length ? course.lessons.filter((l) => !l.chapterId) : course.lessons;
                    if (unassigned.length === 0) return null;
                    return (
                      <div className="space-y-1.5">
                        {(course as any).chapters?.length ? (
                          <div className="text-xs font-bold uppercase text-muted-foreground tracking-wider mb-2 pt-2">
                            {{ ar: "دروس إضافية", fr: "Modules complémentaires", en: "Additional lessons" }[lang]}
                          </div>
                        ) : null}
                        {unassigned.map((lesson, i) => {
                          const isOpen = expandedLessons.has(lesson.id);
                          const canPreview = !!lesson.description;
                          return (
                            <div key={lesson.id} className="rounded-xl bg-muted/40 border border-border overflow-hidden">
                              <button
                                type="button"
                                onClick={() => canPreview && toggleLesson(lesson.id)}
                                disabled={!canPreview}
                                className="w-full flex items-center gap-3 py-2.5 px-3 text-start disabled:cursor-default"
                              >
                                <span className="text-muted-foreground text-xs w-5 text-center shrink-0">{i + 1}</span>
                                {typeIcon[lesson.type] ?? typeIcon.text}
                                <span className="text-foreground/80 text-sm flex-1">{lesson.title}</span>
                                {lesson.durationMinutes && <span className="text-muted-foreground text-xs shrink-0">{lesson.durationMinutes}{{ ar: "دقيقة", fr: "min", en: "min" }[lang]}</span>}
                                {canPreview ? (
                                  <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                                ) : null}
                              </button>
                              {isOpen && canPreview && (
                                <div className="px-3 pb-3 ps-11 text-xs text-foreground/60 leading-relaxed whitespace-pre-line border-t border-border/40 pt-2 bg-white">
                                  {lesson.description}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Final certification exam notification badge */}
                  {course.hasFinalExam && (
                    <div className="mt-4 p-4 rounded-xl border border-amber-200 bg-amber-50/60 flex items-start gap-3">
                      <Award className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                          {{ ar: "امتحان نهائي معتمد ومطلوب للحصول على الشهادة", fr: "Examen final certifiant requis pour l'obtention du diplôme", en: "Official certification exam required for diploma" }[lang]}
                        </h4>
                        <p className="text-xs text-amber-800/80 mt-1">
                          {{ ar: "يتضمن هذا المسار اختبارًا تقييميًا شاملاً عند إنهاء كافة الدروس، يتم إصدار شهادة التخرج الرسمية بعد تحقيق معدل النجاح المحدد.", fr: "Ce parcours inclut une évaluation finale complète. Le certificat officiel avec signature et code unique est délivré dès validation du seuil requis.", en: "This track includes a final exam. Your verified certificate is issued immediately upon passing." }[lang]}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Course FAQ Section */}
            {(course as any).faq && Array.isArray((course as any).faq) && (course as any).faq.length > 0 && (
              <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-neutral-800" />
                    {{ ar: "الأسئلة الشائعة حول الدورة", fr: "Questions fréquentes (FAQ)", en: "Frequently Asked Questions" }[lang]}
                  </h2>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800">
                    {(course as any).faq.length} {{ ar: "سؤال وجواب", fr: "questions", en: "questions" }[lang]}
                  </span>
                </div>
                <div className="space-y-3">
                  {(course as any).faq.map((f: { question: string; answer: string }, idx: number) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={idx} className="border border-border rounded-xl overflow-hidden transition-colors bg-[#fafafa]">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between p-4 text-start font-bold text-sm text-foreground hover:bg-neutral-100/60 transition-colors"
                        >
                          <span className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-neutral-200 text-neutral-800 text-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            {f.question}
                          </span>
                          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`} />
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 pt-2 text-sm text-foreground/80 leading-relaxed border-t border-border/50 bg-white">
                            <p className="whitespace-pre-line ps-9">{f.answer}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Student Reviews & Ratings Section */}
            <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                  {{ ar: "آراء وتقييمات المتدربات", fr: "Avis des apprenantes", en: "Student Reviews" }[lang]}
                </h2>
                <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                  {realReviewCount > 0 ? (
                    <>
                      <span className="text-amber-500 inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {realAvgRating}
                      </span>
                      <span className="text-muted-foreground text-xs font-normal">
                        ({realReviewCount} {{ ar: "تقييم", fr: "avis", en: "reviews" }[lang]})
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground text-xs font-normal">
                      {{ ar: "لا توجد تقييمات بعد", fr: "Pas encore d'avis", en: "No reviews yet" }[lang]}
                    </span>
                  )}
                </div>
              </div>

              {/* Review posting form for enrolled students */}
              {isEnrolled && (
                <form onSubmit={handlePostReview} className="mb-6 p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                  <p className="text-xs font-bold text-foreground mb-2">
                    {{ ar: "أضيفي تقييمكِ لهذه الدورة:", fr: "Partagez votre avis sur cette formation :", en: "Leave your review:" }[lang]}
                  </p>
                  <div className="flex items-center gap-1.5 mb-3">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`${star} / 5`}
                        onClick={() => setNewRating(star)}
                        className="p-1 text-amber-500 hover:scale-110 transition-transform"
                      >
                        <Star className={`w-5 h-5 ${star <= newRating ? "fill-amber-500" : "text-neutral-300"}`} />
                      </button>
                    ))}
                    <span className="text-xs font-bold text-muted-foreground ms-1">{newRating} / 5</span>
                  </div>
                  <textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder={{ ar: "شاركي رأيكِ في جودة الشرح والمحتوى...", fr: "Partagez votre avis sur la clarté du contenu, les cas pratiques...", en: "Write your review..." }[lang]}
                    className="w-full text-base sm:text-sm p-3 rounded-lg border border-border bg-white text-foreground outline-none focus:ring-1 focus:ring-primary mb-2"
                  />
                  <Button
                    type="submit"
                    disabled={isSubmittingReview || !newComment.trim()}
                    size="sm"
                    className="bg-primary hover:bg-primary/90 text-white font-bold text-xs"
                  >
                    {isSubmittingReview ? ({ ar: "جارٍ الإرسال...", fr: "Envoi...", en: "Sending..." }[lang]) : ({ ar: "نشر التقييم", fr: "Publier mon avis", en: "Post review" }[lang])}
                  </Button>
                </form>
              )}

              <div className="space-y-3">
                {Array.isArray(realReviews) && realReviews.length > 0 ? (
                  realReviews.map((rev: any, idx: number) => (
                    <div key={rev.id ?? idx} className="p-4 rounded-xl bg-neutral-50/70 border border-border/80">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                            {rev.userName?.[0] ?? "U"}
                          </div>
                          <span className="text-xs font-bold text-foreground">{rev.userName}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {rev.createdAt?.includes("T") ? new Date(rev.createdAt).toLocaleDateString() : rev.createdAt}
                        </span>
                      </div>
                      <div className="flex gap-0.5 mb-1.5">
                        {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 text-amber-500 fill-amber-500" />
                        ))}
                      </div>
                      <p className="text-xs text-foreground/80 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground text-xs font-semibold">
                    {{
                      ar: "لا توجد تقييمات حتى الآن. كوني أول من يشارك رأيه!",
                      fr: "Aucun avis pour le moment. Soyez la première personne à donner votre avis !",
                      en: "No reviews yet. Be the first to leave a review!"
                    }[lang]}
                  </div>
                )}
              </div>
            </div>

            {coach && (
              <div className="bg-white border border-border shadow-sm rounded-2xl p-4 sm:p-6">
                <h2 className="text-lg font-bold text-foreground mb-4">{{ ar: "مدربتك", fr: "Votre coach", en: "Your coach" }[lang]}</h2>
                <div className="flex items-start gap-4">
                  {coach.avatarUrl ? (
                    <img src={coach.avatarUrl} alt="" loading="lazy" className="w-16 h-16 rounded-full object-cover shrink-0" />
                  ) : (
                    <span className="w-16 h-16 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shrink-0">{coach.name.slice(0, 1)}</span>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-foreground">{coach.name}</p>
                    <p className="text-xs text-muted-foreground mb-2">
                      {[coach.domain, `${coach.coursesCount} ${{ ar: "دورة", fr: coach.coursesCount > 1 ? "formations" : "formation", en: coach.coursesCount > 1 ? "courses" : "course" }[lang]}`].filter(Boolean).join(" · ")}
                    </p>
                    {coach.bio && <p className="text-sm text-foreground/70 leading-relaxed whitespace-pre-line">{coach.bio}</p>}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Carte d'inscription */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-24 bg-white border border-border shadow-lg rounded-2xl overflow-hidden">
              <div className="p-6">
                {isEnrolled ? (
                  <div className="text-center mb-4">
                    <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                    <p className="text-emerald-600 font-bold">{{ ar: "مسجّلة في هذه الدورة", fr: "Déjà inscrite", en: "Already enrolled" }[lang]}</p>
                  </div>
                ) : (
                  <div className="mb-4 text-center">
                    <span className="text-2xl font-black text-emerald-600">{{ ar: "مجاني", fr: "Gratuit", en: "Free" }[lang]}</span>
                  </div>
                )}

                <Button
                  onClick={handlePrimaryAction}
                  disabled={isPending}
                  className="w-full min-h-12 text-base font-bold rounded-xl mb-3 whitespace-normal bg-primary hover:bg-primary/90 text-white shadow-sm"
                >
                  {primaryLabel}
                </Button>

                <div className="mt-4 pt-4 border-t border-border space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Award className="w-3.5 h-3.5 text-amber-500" />{{ ar: "شهادة إتمام مشمولة", fr: "Certificat de réussite inclus", en: "Certificate of completion included" }[lang]}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-500" />{course.lessonCount} {{ ar: "درسًا متضمنًا", fr: "leçons incluses", en: "lessons included" }[lang]}
                  </div>
                  {durationLabel !== "—" && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />{durationLabel} {{ ar: "من المحتوى", fr: "de contenu", en: "of content" }[lang]}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sur mobile, l'inscription reste toujours à portée de pouce */}
        <div className="lg:hidden sticky bottom-0 z-30 -mx-3 mt-6 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur border-t border-border">
          <Button onClick={handlePrimaryAction} disabled={isPending} className="w-full min-h-12 text-base font-bold rounded-xl">
            {primaryLabel}
          </Button>
        </div>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto bg-white">
            <DialogHeader><DialogTitle className="pe-6 text-start leading-snug">{preview?.title}</DialogTitle></DialogHeader>
            {preview?.videoUrl && <VideoPlayer url={preview.videoUrl} lessonId={preview.id} lang={lang} />}
            {preview?.videoUrl && !preview.videoUrl.startsWith("/api/uploads/") && (
              <ResourceLink url={preview.videoUrl} label={{ ar: "فتح الرابط", fr: "Ouvrir le lien", en: "Open the link" }[lang]} />
            )}
            {preview?.type === "pdf" && preview.pdfUrl && <iframe src={framable(preview.pdfUrl)} title={preview.title} className="w-full h-[50vh] rounded-xl border border-border" />}
            {preview?.pdfUrl && <ResourceLink url={preview.pdfUrl} label={{ ar: "فتح ملف PDF", fr: "Ouvrir le PDF", en: "Open the PDF" }[lang]} />}
            {preview?.description && <p className="text-sm text-foreground/70 whitespace-pre-line">{preview.description}</p>}
            <Button onClick={handlePrimaryAction} disabled={isPending} className="w-full font-bold">{primaryLabel}</Button>
          </DialogContent>
        </Dialog>
    </RoleAwareShell>
  );
}
