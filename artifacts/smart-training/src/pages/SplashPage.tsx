import { Redirect } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { LogoMark } from "@/components/shared/Logo";

const HOME = { admin: "/admin/dashboard", coach: "/coach/dashboard", student: "/student/home" } as const;

/** Oriente immédiatement vers la bonne page ; le logo ne s'affiche que pendant la vérification du compte. */
export default function SplashPage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div role="status" aria-label="Tamayyuz" className="min-h-dvh flex items-center justify-center bg-[#0c3b2e]">
        <LogoMark light className="w-24 h-24" />
      </div>
    );
  }
  if (user) return <Redirect to={HOME[user.role]} replace />;
  return <Redirect to={localStorage.getItem("onboarding_seen") ? "/marketplace" : "/onboarding"} replace />;
}
