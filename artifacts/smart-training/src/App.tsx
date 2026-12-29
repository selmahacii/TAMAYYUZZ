import { useI18n } from "@/i18n";
import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useParams } from "wouter";
import { QueryClient, QueryClientProvider, MutationCache } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/shared/ProtectedRoute";
import NotFound from "@/pages/not-found";

import SplashPage from "@/pages/SplashPage";

// Recharge automatiquement une fois la page si un chunk Vite a changé après un déploiement.
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const storageKey = "tamayuz_chunk_reloaded";
    try {
      const mod = await factory();
      sessionStorage.removeItem(storageKey);
      return mod;
    } catch (err) {
      if (!sessionStorage.getItem(storageKey)) {
        sessionStorage.setItem(storageKey, "1");
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

// Chaque page est téléchargée au moment où on l'ouvre.
const LoginPage = lazyWithRetry(() => import("@/pages/LoginPage"));
const RegisterPage = lazyWithRetry(() => import("@/pages/RegisterPage"));
const AboutPage = lazyWithRetry(() => import("@/pages/AboutPage"));
const HelpCenterPage = lazyWithRetry(() => import("@/pages/HelpCenterPage"));
const CoursePublicDetailPage = lazyWithRetry(() => import("@/pages/CoursePublicDetailPage"));

const StudentHomePage = lazyWithRetry(() => import("@/pages/student/HomePage"));
const StudentExplorePage = lazyWithRetry(() => import("@/pages/student/ExploreCoursesPage"));
const StudentSupportPage = lazyWithRetry(() => import("@/pages/student/SupportPage"));
const CoachesPage = lazyWithRetry(() => import("@/pages/student/CoachesPage"));
const BooksPage = lazyWithRetry(() => import("@/pages/student/BooksPage"));
const LibraryPage = lazyWithRetry(() => import("@/pages/student/LibraryPage"));
const MyCoursesPage = lazyWithRetry(() => import("@/pages/student/MyCoursesPage"));
const StudentProfilePage = lazyWithRetry(() => import("@/pages/student/ProfilePage"));
const StudentCertificatesPage = lazyWithRetry(() => import("@/pages/student/CertificatesPage"));

const OnboardingPage = lazyWithRetry(() => import("@/pages/OnboardingPage"));
const MarketplacePage = lazyWithRetry(() => import("@/pages/MarketplacePage"));
const CertificatePublicPage = lazyWithRetry(() => import("@/pages/CertificatePublicPage"));
const StudentLearningPage = lazyWithRetry(() => import("@/pages/student/LearningPage"));
const StudentExamPage = lazyWithRetry(() => import("@/pages/student/ExamPage"));

const CoachDashboardPage = lazyWithRetry(() => import("@/pages/coach/DashboardPage"));
const CourseFormPage = lazyWithRetry(() => import("@/pages/coach/CourseFormPage"));
const CoachProfilePage = lazyWithRetry(() => import("@/pages/coach/ProfilePage"));
const LessonsPage = lazyWithRetry(() => import("@/pages/coach/LessonsPage"));
const CoachStudentsPage = lazyWithRetry(() => import("@/pages/coach/StudentsPage"));
const CoachAnnouncementsPage = lazyWithRetry(() => import("@/pages/coach/AnnouncementsPage"));
const CoachCoursesPage = lazyWithRetry(() => import("@/pages/coach/CoursesPage"));

const AdminDashboardPage = lazyWithRetry(() => import("@/pages/admin/DashboardPage"));
const AdminAnalyticsPage = lazyWithRetry(() => import("@/pages/admin/AnalyticsPage"));
const AdminCoachesPage = lazyWithRetry(() => import("@/pages/admin/CoachesPage"));
const AdminCoursesPage = lazyWithRetry(() => import("@/pages/admin/CoursesPage"));
const AdminUsersPage = lazyWithRetry(() => import("@/pages/admin/UsersPage"));
const AdminReportsPage = lazyWithRetry(() => import("@/pages/admin/ReportsPage"));
const AdminTicketsPage = lazyWithRetry(() => import("@/pages/admin/TicketsPage"));
const AdminCategoriesPage = lazyWithRetry(() => import("@/pages/admin/CategoriesPage"));
const AdminCentersPage = lazyWithRetry(() => import("@/pages/admin/CentersPage"));
const AdminKnowledgeBasePage = lazyWithRetry(() => import("@/pages/admin/KnowledgeBasePage"));
const AdminAnnouncementsPage = lazyWithRetry(() => import("@/pages/admin/AnnouncementsPage"));
const AdminCertTemplatesPage = lazyWithRetry(() => import("@/pages/admin/CertTemplatesPage"));
const AdminPermissionsPage = lazyWithRetry(() => import("@/pages/admin/PermissionsPage"));
const AdminAuditLogPage = lazyWithRetry(() => import("@/pages/admin/AuditLogPage"));
const AdminSettingsPage = lazyWithRetry(() => import("@/pages/admin/SettingsPage"));

function PageLoader() {
  const { lang } = useI18n();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8faf8]">
      <div role="status" aria-label={{ ar: "جارٍ التحميل", fr: "Chargement", en: "Loading" }[lang]} className="w-8 h-8 border-2 border-[#0c3b2e] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

const syncChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("tamayuz_sync") : null;

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: () => {
      syncChannel?.postMessage({ type: "invalidate" });
    },
    onError: (error: any) => {
      // On 409 Conflict (already processed by another admin/user), immediately refresh stale data
      if (error?.status === 409 || String(error?.message || "").includes("409")) {
        queryClient.invalidateQueries();
        syncChannel?.postMessage({ type: "invalidate" });
      }
    },
  }),
  defaultOptions: {
    queries: {
      retry: false,
      // Pas de rafraîchissement périodique : les données se mettent à jour après chaque
      // action et au retour sur l'onglet (100 000 requêtes/jour sur Cloudflare gratuit).
      staleTime: 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

// The public course detail page (/course/:id) is the single, canonical
// implementation — it handles any auth state. This keeps old /student/course/:id links working without
// duplicating (and drifting out of sync with) that logic.
function RedirectToPublicCourse() {
  const { id } = useParams<{ id: string }>();
  return <Redirect to={`/course/${id}`} />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
      <Route path="/" component={SplashPage} />
      <Route path="/onboarding" component={OnboardingPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/marketplace" component={MarketplacePage} />
      <Route path="/course/:id" component={CoursePublicDetailPage} />
      <Route path="/certificate/:code" component={CertificatePublicPage} />
      <Route path="/help" component={HelpCenterPage} />
      <Route path="/about" component={AboutPage} />
      <Route path="/coaches" component={CoachesPage} />
      <Route path="/books" component={BooksPage} />

      {/* Student */}
      <Route path="/student/home"><ProtectedRoute allowedRoles={["student"]}><StudentHomePage /></ProtectedRoute></Route>
      <Route path="/student/courses"><ProtectedRoute allowedRoles={["student"]}><StudentExplorePage /></ProtectedRoute></Route>
      <Route path="/student/explore"><ProtectedRoute allowedRoles={["student"]}><StudentExplorePage /></ProtectedRoute></Route>
      <Route path="/student/coaches"><ProtectedRoute allowedRoles={["student"]}><CoachesPage /></ProtectedRoute></Route>
      <Route path="/student/books"><ProtectedRoute allowedRoles={["student"]}><BooksPage /></ProtectedRoute></Route>
      <Route path="/student/library"><ProtectedRoute allowedRoles={["student"]}><LibraryPage /></ProtectedRoute></Route>
      <Route path="/student/course/:id"><ProtectedRoute allowedRoles={["student"]}><RedirectToPublicCourse /></ProtectedRoute></Route>
      <Route path="/student/my-courses"><ProtectedRoute allowedRoles={["student"]}><MyCoursesPage /></ProtectedRoute></Route>
      <Route path="/student/learn/:id"><ProtectedRoute allowedRoles={["student", "admin"]}><StudentLearningPage /></ProtectedRoute></Route>
      <Route path="/student/learn/:id/exam"><ProtectedRoute allowedRoles={["student"]}><StudentExamPage /></ProtectedRoute></Route>
      <Route path="/student/certificates"><ProtectedRoute allowedRoles={["student"]}><StudentCertificatesPage /></ProtectedRoute></Route>
      <Route path="/student/support"><ProtectedRoute allowedRoles={["student"]}><StudentSupportPage /></ProtectedRoute></Route>
      <Route path="/student/profile"><ProtectedRoute allowedRoles={["student"]}><StudentProfilePage /></ProtectedRoute></Route>

      {/* Coach */}
      <Route path="/coach/dashboard"><ProtectedRoute allowedRoles={["coach"]}><CoachDashboardPage /></ProtectedRoute></Route>
      <Route path="/coach/courses"><ProtectedRoute allowedRoles={["coach"]}><CoachCoursesPage /></ProtectedRoute></Route>
      <Route path="/coach/course/new"><ProtectedRoute allowedRoles={["coach"]}><CourseFormPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/edit"><ProtectedRoute allowedRoles={["coach"]}><CourseFormPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/lessons"><ProtectedRoute allowedRoles={["coach"]}><LessonsPage /></ProtectedRoute></Route>
      <Route path="/coach/students"><ProtectedRoute allowedRoles={["coach"]}><CoachStudentsPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/students"><ProtectedRoute allowedRoles={["coach"]}><CoachStudentsPage /></ProtectedRoute></Route>
      <Route path="/coach/announcements"><ProtectedRoute allowedRoles={["coach"]}><CoachAnnouncementsPage /></ProtectedRoute></Route>
      <Route path="/coach/profile"><ProtectedRoute allowedRoles={["coach"]}><CoachProfilePage /></ProtectedRoute></Route>

      {/* Admin */}
      <Route path="/admin/dashboard"><ProtectedRoute allowedRoles={["admin"]}><AdminDashboardPage /></ProtectedRoute></Route>
      <Route path="/admin/analytics"><ProtectedRoute allowedRoles={["admin"]}><AdminAnalyticsPage /></ProtectedRoute></Route>
      <Route path="/admin/coaches"><ProtectedRoute allowedRoles={["admin"]}><AdminCoachesPage /></ProtectedRoute></Route>
      <Route path="/admin/courses"><ProtectedRoute allowedRoles={["admin"]}><AdminCoursesPage /></ProtectedRoute></Route>
      <Route path="/admin/users"><ProtectedRoute allowedRoles={["admin"]}><AdminUsersPage /></ProtectedRoute></Route>
      <Route path="/admin/tickets"><ProtectedRoute allowedRoles={["admin"]}><AdminTicketsPage /></ProtectedRoute></Route>
      <Route path="/admin/categories"><ProtectedRoute allowedRoles={["admin"]}><AdminCategoriesPage /></ProtectedRoute></Route>
      <Route path="/admin/centers"><ProtectedRoute allowedRoles={["admin"]}><AdminCentersPage /></ProtectedRoute></Route>
      <Route path="/admin/knowledge-base"><ProtectedRoute allowedRoles={["admin"]}><AdminKnowledgeBasePage /></ProtectedRoute></Route>
      <Route path="/admin/announcements"><ProtectedRoute allowedRoles={["admin"]}><AdminAnnouncementsPage /></ProtectedRoute></Route>
      <Route path="/admin/certificate-templates"><ProtectedRoute allowedRoles={["admin"]}><AdminCertTemplatesPage /></ProtectedRoute></Route>
      <Route path="/admin/permissions"><ProtectedRoute allowedRoles={["admin"]}><AdminPermissionsPage /></ProtectedRoute></Route>
      <Route path="/admin/reports"><ProtectedRoute allowedRoles={["admin"]}><AdminReportsPage /></ProtectedRoute></Route>
      <Route path="/admin/audit-log"><ProtectedRoute allowedRoles={["admin"]}><AdminAuditLogPage /></ProtectedRoute></Route>
      <Route path="/admin/settings"><ProtectedRoute allowedRoles={["admin"]}><AdminSettingsPage /></ProtectedRoute></Route>

      <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  useEffect(() => {
    if (!syncChannel) return;
    const onMessage = (ev: MessageEvent) => {
      if (ev.data?.type === "invalidate") {
        queryClient.invalidateQueries();
      }
    };
    syncChannel.addEventListener("message", onMessage);
    return () => syncChannel.removeEventListener("message", onMessage);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
