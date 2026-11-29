import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { StudentLayout } from "@/components/student/StudentLayout";
import { useI18n } from "@/i18n";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen, Award, Clock, ArrowRight, ArrowLeft, PlayCircle, CheckCircle2,
  FileText, ShieldCheck, GraduationCap, Search, Sparkles
} from "lucide-react";

interface LibraryData {
  courses: Array<{
    id: number;
    enrollmentId: number;
    title: string;
    subtitle: string | null;
    category: string;
    country: string;
    level: string;
    imageUrl: string | null;
    durationHours: number | null;
    coachName: string;
    completedLessons: number;
    totalLessons: number;
    progressPercent: number;
    enrolledAt: string;
  }>;
  certificates: Array<{
    id: number;
    certificateCode: string;
    courseId: number;
    courseTitle: string;
    issuedAt: string;
    examScore: number | null;
  }>;
}

export default function LibraryPage() {
  const { lang, isRTL } = useI18n();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"courses" | "certificates">("courses");

  const { data, isLoading } = useQuery<LibraryData>({
    queryKey: ["student-library"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const res = await fetch("/api/student/library", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Erreur de chargement de la bibliothèque");
      return res.json();
    },
  });

  const courses = data?.courses ?? [];
  const certificates = data?.certificates ?? [];
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <StudentLayout
      title={{ ar: "مكتبتي التعليمية", fr: "Ma Bibliothèque d'Apprentissage", en: "My Learning Library" }[lang]}
      subtitle={{
        ar: "متابعة شاملة لمساراتك التدريبية، تقدمك الأكاديمي، وشهاداتك المعتمدة",
        fr: "Suivi personnalisé de vos formations, progression pédagogique et certificats officiels",
        en: "Personalized tracking of your courses, academic progress, and accredited certificates",
      }[lang]}
    >
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl mb-8 p-6 sm:p-8 border border-[#1b3d2b] shadow-md bg-gradient-to-r from-[#0d2818] via-[#163824] to-[#1d4730] text-white flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-xs font-semibold mb-3">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-300" />
            <span>{{ ar: "فضاء التكوين والمتابعة الأكاديمية", fr: "Espace Étudiant & Progression", en: "Student Learning Space" }[lang]}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-2" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{
              ar: `مرحبًا بك في مكتبتك الرقمية، ${user?.name || ""}`,
              fr: `Bienvenue dans votre bibliothèque, ${user?.name || ""}`,
              en: `Welcome to your library, ${user?.name || ""}`,
            }[lang]}
          </h1>

          <p className="text-emerald-100/85 text-xs sm:text-sm leading-relaxed max-w-xl">
            {{
              ar: "استأنف دروسك، راجع الملفات التدريبية الملحقة، وحمّل شهاداتك المعتمدة الصادرة باسمك.",
              fr: "Reprenez vos leçons là où vous vous êtes arrêté(e), consultez les supports et téléchargez vos attestations.",
              en: "Resume your lessons, review materials, and download your accredited certificates.",
            }[lang]}
          </p>
        </div>

        {/* Quick Stats */}
        <div className="flex items-center gap-4 shrink-0 bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/20">
          <div className="text-center px-3">
            <span className="text-2xl font-bold text-white block">{courses.length}</span>
            <span className="text-[11px] text-emerald-200">{{ ar: "دورات مسجلة", fr: "Formations", en: "Courses" }[lang]}</span>
          </div>
          <div className="w-px h-10 bg-white/20" />
          <div className="text-center px-3">
            <span className="text-2xl font-bold text-amber-300 block">{certificates.length}</span>
            <span className="text-[11px] text-emerald-200">{{ ar: "شهادات منجزة", fr: "Certificats", en: "Certificates" }[lang]}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6 border-b border-neutral-200 pb-2">
        <button
          onClick={() => setActiveTab("courses")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "courses"
              ? "bg-[#0c3b2e] text-white shadow-xs"
              : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>{{ ar: "دوراتي التدريبية", fr: "Mes Formations en cours", en: "My Courses" }[lang]} ({courses.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("certificates")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "certificates"
              ? "bg-[#0c3b2e] text-white shadow-xs"
              : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <Award className="w-4 h-4" />
          <span>{{ ar: "شهاداتي المعتمدة", fr: "Mes Certificats Obtenus", en: "My Certificates" }[lang]} ({certificates.length})</span>
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-neutral-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : activeTab === "courses" ? (
        courses.length === 0 ? (
          <div className="text-center py-20 bg-white border border-neutral-200 rounded-2xl p-8">
            <BookOpen className="w-14 h-14 text-neutral-400 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-neutral-800 mb-1" style={{ fontFamily: "Cairo, sans-serif" }}>
              {{ ar: "لا توجد دورات مسجلة بعد في مكتبتك", fr: "Aucune formation dans votre bibliothèque", en: "No courses enrolled yet" }[lang]}
            </h3>
            <p className="text-neutral-500 text-xs mb-5">
              {{ ar: "تصفح الكتالوج لاختيار دورتك الأولى وبدء رحلتك التعليمية.", fr: "Explorez le catalogue pour vous inscrire à votre première formation.", en: "Browse the catalog to enroll in your first course." }[lang]}
            </p>
            <Button onClick={() => setLocation("/student/courses")} className="bg-[#0c3b2e] hover:bg-[#07241c] text-white font-bold text-xs">
              {{ ar: "استكشف الكتالوج", fr: "Parcourir les formations", en: "Explore courses" }[lang]}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {courses.map((course) => (
              <div
                key={course.id}
                className="bg-white border border-neutral-200 hover:border-neutral-400 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-4 mb-3">
                    <img
                      src={course.imageUrl || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80"}
                      alt={course.title}
                      className="w-20 h-20 rounded-xl object-cover border border-neutral-200 shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {course.category}
                        </span>
                        <span className="text-[10px] font-semibold text-neutral-500">
                          {course.durationHours || 12}h
                        </span>
                      </div>

                      <h3 className="font-bold text-neutral-900 text-sm leading-snug line-clamp-2" style={{ fontFamily: "Cairo, sans-serif" }}>
                        {course.title}
                      </h3>

                      <p className="text-[11px] text-neutral-500 mt-1">
                        {{ ar: "المؤطر:", fr: "Par :", en: "By:" }[lang]} {course.coachName}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5 my-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-neutral-600">
                        {course.completedLessons} / {course.totalLessons} {{ ar: "درس مكتمل", fr: "leçons terminées", en: "lessons completed" }[lang]}
                      </span>
                      <span className="font-bold text-emerald-800">{course.progressPercent}%</span>
                    </div>
                    <Progress value={course.progressPercent} className="h-2 rounded-full" />
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-400">
                    {{ ar: "تاريخ التسجيل:", fr: "Inscrit le :", en: "Enrolled:" }[lang]} {new Date(course.enrolledAt).toLocaleDateString()}
                  </span>

                  <Button
                    onClick={() => setLocation(`/student/learn/${course.id}`)}
                    size="sm"
                    className="bg-[#0c3b2e] hover:bg-[#07241c] text-white font-bold text-xs gap-1.5 h-8.5 rounded-xl shadow-xs"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>{{ ar: "متابعة الدورة", fr: "Continuer", en: "Continue" }[lang]}</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        certificates.length === 0 ? (
          <div className="text-center py-20 bg-white border border-neutral-200 rounded-2xl p-8">
            <Award className="w-14 h-14 text-neutral-400 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-neutral-800 mb-1" style={{ fontFamily: "Cairo, sans-serif" }}>
              {{ ar: "لا توجد شهادات صادرة بعد", fr: "Aucun certificat obtenu pour le moment", en: "No certificates yet" }[lang]}
            </h3>
            <p className="text-neutral-500 text-xs mb-5">
              {{ ar: "أكمل دروسك واجتز الامتحان النهائي للحصول على شهادة معتمدة موثقة برمز استجابة سريع.", fr: "Complétez toutes vos leçons et validez l'examen pour générer votre certificat officiel vérifiable.", en: "Complete your lessons and pass exams to earn verified certificates." }[lang]}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-700" />
                    <span className="text-xs font-mono font-bold text-emerald-800">
                      #{cert.certificateCode}
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold ml-auto">
                      {{ ar: "شهادة معتمدة", fr: "Vérifié & Authentifié", en: "Verified" }[lang]}
                    </span>
                  </div>

                  <h3 className="font-bold text-neutral-900 text-sm leading-snug mb-1" style={{ fontFamily: "Cairo, sans-serif" }}>
                    {cert.courseTitle}
                  </h3>

                  <p className="text-xs text-neutral-500 mb-3">
                    {{ ar: "تاريخ الإصدار:", fr: "Date d'obtention :", en: "Issued on:" }[lang]} {new Date(cert.issuedAt).toLocaleDateString()}
                    {cert.examScore !== null && ` · Note : ${cert.examScore}%`}
                  </p>
                </div>

                <Button
                  onClick={() => window.open(`/certificate/${cert.certificateCode}`, "_blank")}
                  size="sm"
                  variant="outline"
                  className="w-full border-neutral-300 hover:bg-[#0c3b2e] hover:text-white font-bold text-xs gap-1.5 h-8.5 rounded-xl"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>{{ ar: "عرض وتوثيق الشهادة", fr: "Consulter le certificat", en: "View Certificate" }[lang]}</span>
                </Button>
              </div>
            ))}
          </div>
        )
      )}
    </StudentLayout>
  );
}
