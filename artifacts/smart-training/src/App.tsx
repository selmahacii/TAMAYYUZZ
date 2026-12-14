import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useParams } from "wouter";
import { QueryClient, QueryClientProvider, MutationCache } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/shared/ProtectedRoute";
import NotFound from "@/pages/not-found";

import SplashPage from "@/pages/SplashPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import AboutPage from "@/pages/AboutPage";
import HelpCenterPage from "@/pages/HelpCenterPage";
import CoursePublicDetailPage from "@/pages/CoursePublicDetailPage";

import StudentHomePage from "@/pages/student/HomePage";
import StudentExplorePage from "@/pages/student/ExploreCoursesPage";
import StudentSupportPage from "@/pages/student/SupportPage";
import CoachesPage from "@/pages/student/CoachesPage";
import BooksPage from "@/pages/student/BooksPage";
import LibraryPage from "@/pages/student/LibraryPage";
import MyCoursesPage from "@/pages/student/MyCoursesPage";
import StudentProfilePage from "@/pages/student/ProfilePage";
import StudentCertificatesPage from "@/pages/student/CertificatesPage";
import StudentPurchasesPage from "@/pages/student/PurchasesPage";

const OnboardingPage = lazy(() => import("@/pages/OnboardingPage"));
const MarketplacePage = lazy(() => import("@/pages/MarketplacePage"));
const CertificatePublicPage = lazy(() => import("@/pages/CertificatePublicPage"));
const StudentLearningPage = lazy(() => import("@/pages/student/LearningPage"));
const StudentExamPage = lazy(() => import("@/pages/student/ExamPage"));

const CoachDashboardPage = lazy(() => import("@/pages/coach/DashboardPage"));
const CourseFormPage = lazy(() => import("@/pages/coach/CourseFormPage"));
const CoachProfilePage = lazy(() => import("@/pages/coach/ProfilePage"));
const LessonsPage = lazy(() => import("@/pages/coach/LessonsPage"));
const CoachStudentsPage = lazy(() => import("@/pages/coach/StudentsPage"));
const CoachPriceRequestsPage = lazy(() => import("@/pages/coach/PriceRequestsPage"));
const CoachAnnouncementsPage = lazy(() => import("@/pages/coach/AnnouncementsPage"));
const CoachCoursesPage = lazy(() => import("@/pages/coach/CoursesPage"));
const CoachEarningsPage = lazy(() => import("@/pages/coach/EarningsPage"));

const AdminDashboardPage = lazy(() => import("@/pages/admin/DashboardPage"));
const AdminAnalyticsPage = lazy(() => import("@/pages/admin/AnalyticsPage"));
const AdminCoachesPage = lazy(() => import("@/pages/admin/CoachesPage"));
const AdminCoursesPage = lazy(() => import("@/pages/admin/CoursesPage"));
const AdminUsersPage = lazy(() => import("@/pages/admin/UsersPage"));
const AdminCouponsPage = lazy(() => import("@/pages/admin/CouponsPage"));
const AdminReportsPage = lazy(() => import("@/pages/admin/ReportsPage"));
const AdminTicketsPage = lazy(() => import("@/pages/admin/TicketsPage"));
const AdminCategoriesPage = lazy(() => import("@/pages/admin/CategoriesPage"));
const AdminCentersPage = lazy(() => import("@/pages/admin/CentersPage"));
const AdminPriceRequestsPage = lazy(() => import("@/pages/admin/PriceRequestsPage"));
const AdminPurchasesPage = lazy(() => import("@/pages/admin/PurchasesPage"));
const AdminInvoicesPage = lazy(() => import("@/pages/admin/InvoicesPage"));
const AdminCommissionsPage = lazy(() => import("@/pages/admin/CommissionsPage"));
const AdminPayoutsPage = lazy(() => import("@/pages/admin/PayoutsPage"));
const AdminKnowledgeBasePage = lazy(() => import("@/pages/admin/KnowledgeBasePage"));
const AdminAnnouncementsPage = lazy(() => import("@/pages/admin/AnnouncementsPage"));
const AdminCertTemplatesPage = lazy(() => import("@/pages/admin/CertTemplatesPage"));
const AdminPermissionsPage = lazy(() => import("@/pages/admin/PermissionsPage"));
const AdminAuditLogPage = lazy(() => import("@/pages/admin/AuditLogPage"));
const AdminSettingsPage = lazy(() => import("@/pages/admin/SettingsPage"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8faf8]">
      <div className="w-8 h-8 border-2 border-[#0c3b2e] border-t-transparent rounded-full animate-spin" />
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
      staleTime: 5_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 10_000,
      refetchIntervalInBackground: false,
    },
  },
});

// The public course detail page (/course/:id) is the single, canonical
// implementation — it correctly handles both free and paid courses for any
// auth state. This keeps old /student/course/:id links working without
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
      <Route path="/student/learn/:id"><ProtectedRoute allowedRoles={["student"]}><StudentLearningPage /></ProtectedRoute></Route>
      <Route path="/student/learn/:id/exam"><ProtectedRoute allowedRoles={["student"]}><StudentExamPage /></ProtectedRoute></Route>
      <Route path="/student/certificates"><ProtectedRoute allowedRoles={["student"]}><StudentCertificatesPage /></ProtectedRoute></Route>
      <Route path="/student/purchases"><ProtectedRoute allowedRoles={["student"]}><StudentPurchasesPage /></ProtectedRoute></Route>
      <Route path="/student/support"><ProtectedRoute allowedRoles={["student"]}><StudentSupportPage /></ProtectedRoute></Route>
      <Route path="/student/profile"><ProtectedRoute allowedRoles={["student"]}><StudentProfilePage /></ProtectedRoute></Route>

      {/* Coach */}
      <Route path="/coach/dashboard"><ProtectedRoute allowedRoles={["coach"]}><CoachDashboardPage /></ProtectedRoute></Route>
      <Route path="/coach/courses"><ProtectedRoute allowedRoles={["coach"]}><CoachCoursesPage /></ProtectedRoute></Route>
      <Route path="/coach/earnings"><ProtectedRoute allowedRoles={["coach"]}><CoachEarningsPage /></ProtectedRoute></Route>
      <Route path="/coach/course/new"><ProtectedRoute allowedRoles={["coach"]}><CourseFormPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/edit"><ProtectedRoute allowedRoles={["coach"]}><CourseFormPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/lessons"><ProtectedRoute allowedRoles={["coach"]}><LessonsPage /></ProtectedRoute></Route>
      <Route path="/coach/students"><ProtectedRoute allowedRoles={["coach"]}><CoachStudentsPage /></ProtectedRoute></Route>
      <Route path="/coach/course/:id/students"><ProtectedRoute allowedRoles={["coach"]}><CoachStudentsPage /></ProtectedRoute></Route>
      <Route path="/coach/price-requests"><ProtectedRoute allowedRoles={["coach"]}><CoachPriceRequestsPage /></ProtectedRoute></Route>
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
      <Route path="/admin/price-requests"><ProtectedRoute allowedRoles={["admin"]}><AdminPriceRequestsPage /></ProtectedRoute></Route>
      <Route path="/admin/purchases"><ProtectedRoute allowedRoles={["admin"]}><AdminPurchasesPage /></ProtectedRoute></Route>
      <Route path="/admin/invoices"><ProtectedRoute allowedRoles={["admin"]}><AdminInvoicesPage /></ProtectedRoute></Route>
      <Route path="/admin/commissions"><ProtectedRoute allowedRoles={["admin"]}><AdminCommissionsPage /></ProtectedRoute></Route>
      <Route path="/admin/payouts"><ProtectedRoute allowedRoles={["admin"]}><AdminPayoutsPage /></ProtectedRoute></Route>
      <Route path="/admin/coupons"><ProtectedRoute allowedRoles={["admin"]}><AdminCouponsPage /></ProtectedRoute></Route>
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
