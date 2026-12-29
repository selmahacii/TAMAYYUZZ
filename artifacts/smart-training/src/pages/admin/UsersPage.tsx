import { useState, useEffect, useMemo } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useI18n } from "@/i18n";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Users, Trash2, Shield, GraduationCap, User, Search, Copy, Check, Clock, Award, BookOpen, FileText, ChevronRight, X, Activity, Phone, Building2, CheckCircle2, Scale, RefreshCw, Loader2, Calendar, KeyRound, Eye, ExternalLink, ShieldCheck,
} from "lucide-react";

interface AppUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isApproved: boolean;
  createdAt: string;
  bio?: string | null;
  avatarUrl?: string | null;
}

const roleConfig: Record<string, { label: Record<string, string>; color: string; icon: React.ReactNode }> = {
  admin: { label: { ar: "مديرة", fr: "Admin", en: "Admin" }, color: "bg-red-50 text-red-600 border border-red-200", icon: <Shield className="w-3 h-3" /> },
  coach: { label: { ar: "مدربة", fr: "Coach", en: "Coach" }, color: "bg-emerald-50 text-emerald-600 border border-emerald-200", icon: <GraduationCap className="w-3 h-3" /> },
  student: { label: { ar: "طالبة", fr: "Étudiante", en: "Student" }, color: "bg-amber-50 text-amber-600 border border-amber-200", icon: <User className="w-3 h-3" /> },
};

export default function AdminUsersPage() {
  const { lang } = useI18n();
  const { toast } = useToast();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [changingRole, setChangingRole] = useState<number | null>(null);
  const [approvingCoachId, setApprovingCoachId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AppUser | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // User Activity Dossier states
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [userActivities, setUserActivities] = useState<any | null>(null);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ id: number; name: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<{ email: string; temporaryPassword: string } | null>(null);
  const [activityTab, setActivityTab] = useState<"timeline" | "documents" | "courses" | "certificates" | "audit" | "coach">("timeline");
  const [timelineFilter, setTimelineFilter] = useState<string>("all");
  const [previewDoc, setPreviewDoc] = useState<{ url: string; title: string } | null>(null);
  const [verifyingDiplomaIdx, setVerifyingDiplomaIdx] = useState<number | null>(null);

  const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const token = localStorage.getItem("auth_token");
  const headers = { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };

  const fetchUsers = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/admin/users`, { headers });
      const data = await res.json();
      if (Array.isArray(data)) setUsers(data);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    const onFocus = () => fetchUsers(true);
    window.addEventListener("focus", onFocus);

    const ch = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("tamayuz_sync") : null;
    const onSync = (ev: MessageEvent) => {
      if (ev.data?.type === "invalidate") fetchUsers(true);
    };
    ch?.addEventListener("message", onSync);

    return () => {
      window.removeEventListener("focus", onFocus);
      ch?.removeEventListener("message", onSync);
      ch?.close();
    };
  }, []);

  const loadUserActivities = async (userId: number) => {
    setSelectedUserId(userId);
    setLoadingActivities(true);
    try {
      const res = await fetch(`${BASE}/api/admin/users/${userId}/activities`, { headers });
      const data = await res.json();
      if (res.ok) {
        setUserActivities(data);
        setActivityTab("timeline");
        setTimelineFilter("all");
      } else {
        toast({ title: ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), description: data.error || ({ ar: "تعذر تحميل أنشطة المستخدمة.", fr: "Impossible de charger les activités de l'utilisateur.", en: "Could not load user activity." }[lang]), variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: ({ ar: "خطأ في الشبكة", fr: "Erreur réseau", en: "Network error" }[lang]), description: err.message, variant: "destructive" });
    } finally {
      setLoadingActivities(false);
    }
  };

  const confirmReset = async () => {
    if (!resetTarget) return;
    setResetting(true);
    try {
      const res = await fetch(`${BASE}/api/admin/users/${resetTarget.id}/reset-password`, { method: "POST", headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setTemporaryPassword(data);
      else toast({ title: data.error ?? ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), variant: "destructive" });
    } finally {
      setResetting(false);
      setResetTarget(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(pendingDelete.id);
    try {
      const res = await fetch(`${BASE}/api/admin/users/${pendingDelete.id}`, { method: "DELETE", headers });
      if (res.ok) {
        toast({ title: `${pendingDelete.name} ${{ ar: "محذوف", fr: "supprimé(e)", en: "deleted" }[lang]}` });
        setUsers((prev) => prev.filter((u) => u.id !== pendingDelete.id));
        if (selectedUserId === pendingDelete.id) {
          setSelectedUserId(null);
          setUserActivities(null);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), description: err.error, variant: "destructive" });
      }
    } finally {
      setDeleting(null);
      setPendingDelete(null);
    }
  };

  const handleApproveCoach = async (targetUser: AppUser, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setApprovingCoachId(targetUser.id);
    try {
      const res = await fetch(`${BASE}/api/admin/coaches/${targetUser.id}/approve`, {
        method: "POST",
        headers,
      });
      if (res.ok) {
        setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, isApproved: true } : u)));
        setUserActivities((prev: any) =>
          prev && prev.user?.id === targetUser.id
            ? { ...prev, user: { ...prev.user, isApproved: true } }
            : prev
        );
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel("tamayuz_sync");
          ch.postMessage({ type: "invalidate" });
          ch.close();
        }
        toast({
          title: `${targetUser.name} ${{
            ar: "تم تأكيد انضمامه",
            fr: "adhésion confirmée",
            en: "membership confirmed",
          }[lang]}`,
        });
      } else {
        const err = await res.json().catch(() => ({}));
        if (res.status === 409) {
          fetchUsers(true);
          toast({
            title: { ar: "تمت المعالجة مسبقاً", fr: "Déjà traité", en: "Already processed" }[lang],
            description: err.error,
          });
        } else {
          toast({ title: ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), description: err.error || "Échec", variant: "destructive" });
        }
      }
    } finally {
      setApprovingCoachId(null);
    }
  };

  const handleVerifyDiploma = async (coachId: number, index: number, verified: boolean) => {
    setVerifyingDiplomaIdx(index);
    try {
      const res = await fetch(`${BASE}/api/admin/coaches/${coachId}/diplomas/${index}/verify`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ verified }),
      });
      if (res.ok) {
        const updatedUser = await res.json();
        setUserActivities((prev: any) =>
          prev && prev.user?.id === coachId
            ? { ...prev, user: { ...prev.user, diplomas: updatedUser.diplomas || [] } }
            : prev
        );
        toast({
          title: verified
            ? { ar: "تم التحقق من الوثيقة", fr: "Document vérifié", en: "Document verified" }[lang]
            : { ar: "تم إلغاء التحقق", fr: "Vérification retirée", en: "Verification removed" }[lang],
        });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Erreur", description: err.error || "Échec", variant: "destructive" });
      }
    } finally {
      setVerifyingDiplomaIdx(null);
    }
  };

  const handleRoleChange = async (user: AppUser, newRole: string) => {
    if (newRole === user.role) return;
    setChangingRole(user.id);
    try {
      const res = await fetch(`${BASE}/api/admin/users/${user.id}/role`, {
        method: "PATCH", headers, body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        toast({ title: `${user.name} → ${roleConfig[newRole]?.label[lang] ?? newRole}` });
        setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: newRole } : u)));
        if (userActivities && userActivities.user.id === user.id) {
          setUserActivities({ ...userActivities, user: { ...userActivities.user, role: newRole } });
        }
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: err.error ?? ({ ar: "خطأ", fr: "Erreur", en: "Error" }[lang]), variant: "destructive" });
      }
    } finally {
      setChangingRole(null);
    }
  };

  const copyEmail = async (email: string, id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } catch {}
  };

  const filtered = useMemo(() => users.filter((u) => {
    const matchSearch = !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  }), [users, search, roleFilter]);

  const counts = {
    all: users.length,
    student: users.filter((u) => u.role === "student").length,
    coach: users.filter((u) => u.role === "coach").length,
    admin: users.filter((u) => u.role === "admin").length,
  };

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString(({ ar: "ar-DZ", fr: "fr-FR", en: "en-GB" }[lang]), {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
      });
    } catch {
      return iso;
    }
  };

  const formatDateOnly = (iso?: string | null) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString(({ ar: "ar-DZ", fr: "fr-FR", en: "en-GB" }[lang]), {
        day: "2-digit", month: "short", year: "numeric"
      });
    } catch {
      return iso;
    }
  };

  // Filtered timeline
  const filteredTimeline = useMemo(() => {
    if (!userActivities?.timeline) return [];
    if (timelineFilter === "all") return userActivities.timeline;
    return userActivities.timeline.filter((item: any) => item.type === timelineFilter);
  }, [userActivities, timelineFilter]);

  return (
    <AdminLayout
      title={{ ar: "إدارة المستخدمات والنشاط", fr: "Gestion des utilisateurs & Activités", en: "User Management & Activities" }[lang]}
      subtitle={{ ar: "سجل كامل وتتبع شامل لجميع أنشطة المستخدمات بدون استثناء", fr: "Traçabilité intégrale et historique d'activités sans exception pour chaque utilisateur", en: "Comprehensive activity history and audit trail for every user" }[lang]}
    >
      {/* Role tabs */}
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        {[
          { value: "all", label: { ar: "الكل", fr: "Toutes", en: "All" }[lang], count: counts.all },
          { value: "student", label: { ar: "الطالبات", fr: "Étudiantes", en: "Students" }[lang], count: counts.student },
          { value: "coach", label: { ar: "المدربات", fr: "Coachs", en: "Coaches" }[lang], count: counts.coach },
          { value: "admin", label: { ar: "المديرات", fr: "Admins", en: "Admins" }[lang], count: counts.admin },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => setRoleFilter(tab.value)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${roleFilter === tab.value ? "text-white" : "text-foreground/60 hover:text-foreground bg-muted"}`}
            style={roleFilter === tab.value ? { background: "#0c3b2e" } : undefined}
          >
            {tab.label}
            <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${roleFilter === tab.value ? "bg-white/20" : "bg-black/5"}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-5">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={{ ar: "بحث بالاسم أو البريد...", fr: "Rechercher par nom ou email...", en: "Search by name or email..." }[lang]}
          className="ps-9 bg-white"
        />
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="bg-muted shadow-2xs rounded-2xl h-16 animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-border">
          <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">{{ ar: "لا توجد مستخدمات", fr: "Aucun utilisateur trouvé", en: "No users found" }[lang]}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((user) => {
            const rc = roleConfig[user.role] ?? roleConfig.student;
            return (
              <div
                key={user.id}
                onClick={() => loadUserActivities(user.id)}
                className="group flex flex-wrap md:flex-nowrap items-center gap-3 md:gap-4 p-4 bg-white border border-border shadow-sm rounded-2xl hover:shadow-md hover:border-neutral-400 transition-all cursor-pointer"
              >
                {/* Avatar */}
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-11 h-11 rounded-full object-cover shrink-0 border border-border" />
                ) : (
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-xs"
                    style={{ background: user.role === "admin" ? "linear-gradient(135deg, #ef4444, #dc2626)" : user.role === "coach" ? "linear-gradient(135deg, #0c3b2e, #0c3b2e)" : "linear-gradient(135deg, #f59e0b, #d97706)" }}
                  >
                    {user.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="flex-1 basis-[calc(100%-5rem)] md:basis-0 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-foreground text-sm group-hover:text-foreground transition-colors">{user.name}</span>
                    <span className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${rc.color}`}>
                      {rc.icon}{rc.label[lang]}
                    </span>
                    {user.role === "coach" && !user.isApproved && (
                      <span className="text-xs text-amber-700 font-semibold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
                        {{ ar: "في انتظار الاعتماد", fr: "En attente de validation", en: "Pending approval" }[lang]}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <p className="text-muted-foreground text-xs truncate font-mono">{user.email}</p>
                    <button
                      onClick={(e) => copyEmail(user.email, user.id, e)}
                      title={{ ar: "نسخ البريد", fr: "Copier l'email", en: "Copy email" }[lang]}
                      className="text-muted-foreground/60 hover:text-foreground transition-colors shrink-0 p-0.5"
                    >
                      {copiedId === user.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* Registration Date */}
                <div className="text-xs text-muted-foreground hidden md:flex items-center gap-1.5 shrink-0" title={{ ar: "المعرّف وتاريخ التسجيل", fr: "Identifiant et date d'inscription", en: "ID and registration date" }[lang]}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>#{user.id} · {formatDateOnly(user.createdAt)}</span>
                </div>

                {/* Direct Coach Membership Confirmation Button */}
                {user.role === "coach" && !user.isApproved && (
                  <Button
                    size="sm"
                    onClick={(e) => handleApproveCoach(user, e)}
                    disabled={approvingCoachId === user.id}
                    className="h-8 gap-1.5 text-xs font-bold bg-[#0c3b2e] hover:bg-[#082920] text-white shrink-0 shadow-xs"
                  >
                    {approvingCoachId === user.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {{ ar: "تأكيد الانضمام", fr: "Confirmer l'adhésion", en: "Confirm Membership" }[lang]}
                  </Button>
                )}

                {/* Inspect Action Badge */}
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 group-hover:bg-primary group-hover:text-white text-neutral-800 text-xs font-bold transition-colors shrink-0">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{{ ar: "سجل النشاط", fr: "Dossier & Activités", en: "Activity Dossier" }[lang]}</span>
                  <ChevronRight className="rtl:rotate-180 w-3.5 h-3.5" />
                </div>

                {/* Role change dropdown */}
                {user.role !== "admin" && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <select
                      value={user.role}
                      onChange={(e) => handleRoleChange(user, e.target.value)}
                      disabled={changingRole === user.id}
                      className="text-xs px-2.5 py-1.5 rounded-lg text-foreground bg-muted border border-border outline-none shrink-0 disabled:opacity-50 font-medium"
                      title={{ ar: "تغيير الدور", fr: "Changer le rôle", en: "Change role" }[lang]}
                    >
                      {["student", "coach", "admin"].map((r) => (
                        <option key={r} value={r}>
                          {roleConfig[r]?.label[lang] ?? r}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Delete button */}
                {user.role !== "admin" && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setPendingDelete(user); }}
                    disabled={deleting === user.id}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-red-500/60 hover:text-red-600 hover:bg-red-50 transition-all shrink-0 disabled:opacity-50"
                    title={{ ar: "حذف", fr: "Supprimer l'utilisateur", en: "Delete user" }[lang]}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* FULL USER ACTIVITY & AUDIT DOSSIER MODAL */}
      {selectedUserId !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-border w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {loadingActivities || !userActivities ? (
              <div className="p-16 flex flex-col items-center justify-center text-center space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-neutral-800" />
                <p className="text-sm font-bold text-foreground">
                  {{ ar: "جارٍ استخراج وتجميع سجل الأنشطة الشامل...", fr: "Extraction et agrégation de l'historique intégral...", en: "Extracting comprehensive activity history..." }[lang]}
                </p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {{ ar: "جلب المعاملات، التسجيلات، نتائج الامتحانات، الشهادات، وسجلات الأمان.", fr: "Interrogation des transactions, formations, résultats d'examens, certificats et journal d'audit.", en: "Querying transactions, courses, exam attempts, certificates and audit logs." }[lang]}
                </p>
              </div>
            ) : (
              <>
                {/* Dossier Header */}
                <div className="p-5 border-b border-border bg-neutral-50/70 shrink-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {userActivities.user.avatarUrl ? (
                        <img src={userActivities.user.avatarUrl} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm" />
                      ) : (
                        <div
                          className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-sm"
                          style={{ background: userActivities.user.role === "admin" ? "linear-gradient(135deg, #ef4444, #dc2626)" : userActivities.user.role === "coach" ? "linear-gradient(135deg, #0c3b2e, #0c3b2e)" : "linear-gradient(135deg, #f59e0b, #d97706)" }}
                        >
                          {userActivities.user.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-lg font-bold text-foreground">{userActivities.user.name}</h2>
                          <span className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${roleConfig[userActivities.user.role]?.color || "bg-neutral-100"}`}>
                            {roleConfig[userActivities.user.role]?.icon}{roleConfig[userActivities.user.role]?.label[lang] || userActivities.user.role}
                          </span>
                          <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-neutral-200/70 text-neutral-800 font-semibold">
                            ID #{userActivities.user.id}
                          </span>
                          {userActivities.user.isApproved ? (
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />{{ ar: "حساب معتمد", fr: "Compte vérifié", en: "Verified account" }[lang]}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Clock className="w-3 h-3" />{{ ar: "قيد المراجعة", fr: "En attente d'approbation", en: "Pending review" }[lang]}
                              </span>
                              {(userActivities.user.role === "coach" ||
                    (userActivities.user.diplomas?.length ?? 0) > 0 ||
                    userActivities.user.bio ||
                    userActivities.user.domain ||
                    userActivities.user.teachingPlan) && (
                    <button
                      type="button"
                      onClick={() => setActivityTab("documents")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "documents" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {{ ar: "السيرة الذاتية والوثائق", fr: "CV & Documents", en: "CV & Documents" }[lang]}
                      <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "documents" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                        {userActivities.user.diplomas?.length ?? 0}
                      </span>
                    </button>
                  )}

                  {userActivities.user.role === "coach" && (
                                <Button
                                  size="sm"
                                  onClick={() => handleApproveCoach(userActivities.user)}
                                  disabled={approvingCoachId === userActivities.user.id}
                                  className="h-7 gap-1 text-xs font-bold bg-[#0c3b2e] hover:bg-[#082920] text-white shadow-xs"
                                >
                                  {approvingCoachId === userActivities.user.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {{ ar: "تأكيد الانضمام", fr: "Confirmer l'adhésion", en: "Confirm Membership" }[lang]}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1.5 flex-wrap">
                          <span className="flex items-center gap-1 font-mono text-neutral-700">
                            {userActivities.user.email}
                            <button
                              type="button"
                              onClick={(e) => copyEmail(userActivities.user.email, userActivities.user.id, e)}
                              className="text-muted-foreground hover:text-foreground p-0.5"
                              title={{ ar: "نسخ البريد", fr: "Copier l'email", en: "Copy email" }[lang]}
                            >
                              {copiedId === userActivities.user.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </span>
                          {userActivities.user.phone && (
                            <span className="flex items-center gap-1 text-neutral-700">
                              <Phone className="w-3.5 h-3.5 text-neutral-400" />{userActivities.user.phone}
                            </span>
                          )}
                          {userActivities.user.centerName && (
                            <span className="flex items-center gap-1 text-neutral-700">
                              <Building2 className="w-3.5 h-3.5 text-neutral-400" />{userActivities.user.centerName}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-neutral-400" />{{ ar: "مسجل منذ :", fr: "Inscrit le :", en: "Member since:" }[lang]} {formatDateOnly(userActivities.user.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => loadUserActivities(selectedUserId)}
                        disabled={loadingActivities}
                        className="text-xs h-8"
                        title={{ ar: "تحديث البيانات", fr: "Actualiser les données", en: "Refresh data" }[lang]}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingActivities ? "animate-spin" : ""}`} />
                      </Button>
                      <button
                        type="button"
                        onClick={() => setSelectedUserId(null)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-neutral-200/60 transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* KPI Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-border">
                    <div className="bg-white p-3 rounded-xl border border-border shadow-xs">
                      <div className="text-xs font-bold text-muted-foreground uppercase flex items-center justify-between">
                        <span>{{ ar: "الدورات والدروس", fr: "Formations & Suivi", en: "Enrollments" }[lang]}</span>
                        <BookOpen className="w-3.5 h-3.5 text-neutral-500" />
                      </div>
                      <div className="text-base font-black text-foreground mt-1">
                        {userActivities.stats.totalEnrollments} {{ ar: "دورة", fr: "formation(s)", en: "course(s)" }[lang]}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {userActivities.stats.completedLessons} {{ ar: "درس مكتمل", fr: "leçon(s) achevée(s)", en: "lesson(s) completed" }[lang]}
                      </p>
                    </div>

                    <div className="bg-white p-3 rounded-xl border border-border shadow-xs">
                      <div className="text-xs font-bold text-muted-foreground uppercase flex items-center justify-between">
                        <span>{{ ar: "الشهادات والامتحانات", fr: "Diplômes & Examens", en: "Certificates" }[lang]}</span>
                        <Award className="w-3.5 h-3.5 text-neutral-500" />
                      </div>
                      <div className="text-base font-black text-foreground mt-1">
                        {userActivities.stats.certificatesEarned} {{ ar: "شهادة", fr: "certificat(s)", en: "certificate(s)" }[lang]}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {userActivities.stats.totalExamAttempts} {{ ar: "محاولة امتحان", fr: "tentative(s) d'examen", en: "exam attempt(s)" }[lang]}
                      </p>
                    </div>

                    <div className="bg-white p-3 rounded-xl border border-border shadow-xs">
                      <div className="text-xs font-bold text-muted-foreground uppercase flex items-center justify-between">
                        <span>{{ ar: "سجل التدقيق والنزاعات", fr: "Audit Système & Litiges", en: "System Audit" }[lang]}</span>
                        <Scale className="w-3.5 h-3.5 text-neutral-500" />
                      </div>
                      <div className="text-base font-black text-foreground mt-1">
                        {userActivities.stats.auditLogsCount} {{ ar: "سجلات النظام", fr: "logs système", en: "system logs" }[lang]}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {userActivities.stats.ticketsCount} {{ ar: "شكوى / تذكرة", fr: "réclamation(s) / ticket(s)", en: "complaint(s) / ticket(s)" }[lang]}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Dossier Tabs Header */}
                <div className="px-5 pt-3 pb-2 border-b border-border bg-white flex items-center gap-1.5 overflow-x-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setActivityTab("timeline")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "timeline" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {{ ar: "التسلسل الزمني الكامل", fr: "Chronologie Complète", en: "Full Timeline" }[lang]}
                    <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "timeline" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                      {userActivities.timeline.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivityTab("courses")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "courses" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {{ ar: "الدورات المسجلة", fr: "Formations & Suivi", en: "Courses" }[lang]}
                    <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "courses" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                      {userActivities.enrollments.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivityTab("certificates")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "certificates" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    {{ ar: "الشهادات والامتحانات", fr: "Examens & Certificats", en: "Exams & Certs" }[lang]}
                    <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "certificates" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                      {userActivities.certificates.length + userActivities.examAttempts.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivityTab("audit")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "audit" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {{ ar: "سجل التدقيق الأمني", fr: "Audit Système", en: "Audit Logs" }[lang]}
                    <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "audit" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                      {userActivities.auditLogs.length}
                    </span>
                  </button>

                  {(userActivities.user.role === "coach" ||
                    (userActivities.user.diplomas?.length ?? 0) > 0 ||
                    userActivities.user.bio ||
                    userActivities.user.domain ||
                    userActivities.user.teachingPlan) && (
                    <button
                      type="button"
                      onClick={() => setActivityTab("documents")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "documents" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {{ ar: "السيرة الذاتية والوثائق", fr: "CV & Documents", en: "CV & Documents" }[lang]}
                      <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "documents" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                        {userActivities.user.diplomas?.length ?? 0}
                      </span>
                    </button>
                  )}

                  {userActivities.user.role === "coach" && (
                    <button
                      type="button"
                      onClick={() => setActivityTab("coach")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${activityTab === "coach" ? "bg-primary text-white" : "text-foreground/70 hover:bg-neutral-100"}`}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      {{ ar: "نشاط المدربة", fr: "Activité Formateur", en: "Coach Activity" }[lang]}
                      <span className={`px-1.5 py-0.2 rounded-full text-xs ${activityTab === "coach" ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"}`}>
                        {userActivities.coachData.courses.length}
                      </span>
                    </button>
                  )}
                </div>

                {/* Dossier Content Area */}
                <div className="flex-1 overflow-y-auto p-5 bg-[#fafafa]">
                  {/* TAB 1: TIMELINE */}
                  {activityTab === "timeline" && (
                    <div className="space-y-4">
                      {/* Timeline filter pills */}
                      <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-border">
                        <span className="text-xs font-bold text-muted-foreground uppercase me-1">{{ ar: "التصفية:", fr: "Filtre :", en: "Filter:" }[lang]}</span>
                        {[
                          { id: "all", label: ({ ar: "الكل", fr: "Tous", en: "All" }[lang]) },
                          { id: "ENROLLMENT", label: ({ ar: "التسجيلات", fr: "Inscriptions", en: "Enrolments" }[lang]) },
                          { id: "EXAM", label: ({ ar: "الامتحانات", fr: "Examens", en: "Exams" }[lang]) },
                          { id: "CERTIFICATE", label: ({ ar: "الشهادات", fr: "Certificats", en: "Certificates" }[lang]) },
                          { id: "TICKET", label: ({ ar: "النزاعات / الدعم", fr: "Litiges / Support", en: "Disputes / Support" }[lang]) },
                          { id: "AUDIT", label: ({ ar: "تدقيق النظام", fr: "Audit Système", en: "System audit" }[lang]) },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setTimelineFilter(f.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${timelineFilter === f.id ? "bg-neutral-800 text-white" : "bg-white border border-border text-foreground/70 hover:bg-neutral-100"}`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      {filteredTimeline.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-xl border border-border">
                          <Activity className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                          <p className="text-xs text-muted-foreground">{{ ar: "لا يوجد حدث يطابق هذه التصفية.", fr: "Aucun événement ne correspond à ce filtre.", en: "No event matches this filter." }[lang]}</p>
                        </div>
                      ) : (
                        <div className="relative ps-6 space-y-4 before:absolute before:start-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-neutral-200">
                          {filteredTimeline.map((ev: any) => {
                            const isExam = ev.type === "EXAM";
                            const isCert = ev.type === "CERTIFICATE";
                            const isTicket = ev.type === "TICKET";
                            const isAudit = ev.type === "AUDIT";

                            return (
                              <div key={ev.id} className="relative group">
                                {/* Timeline bullet */}
                                <div className={`absolute -start-6 top-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center text-white text-xs ${ev.status === "success" ? "bg-emerald-600" : ev.status === "error" ? "bg-rose-600" : ev.status === "warning" ? "bg-amber-600" : "bg-neutral-700"}`}>
                                  {isCert ? <Award className="w-2.5 h-2.5" /> : isExam ? <FileText className="w-2.5 h-2.5" /> : isTicket ? <Scale className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                                </div>

                                <div className="p-3.5 bg-white border border-border rounded-xl shadow-xs group-hover:border-neutral-400 transition-colors">
                                  <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800">
                                        {ev.badge}
                                      </span>
                                      <h4 className="text-xs font-bold text-foreground">{ev.title}</h4>
                                    </div>
                                    <span className="text-xs font-mono text-muted-foreground">
                                      {formatDateTime(ev.timestamp)}
                                    </span>
                                  </div>

                                  <p className="text-xs text-foreground/80 mt-1.5 leading-relaxed">
                                    {ev.description}
                                  </p>

                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: ENROLLMENTS & PROGRESS */}
                  {activityTab === "courses" && (
                    <div className="space-y-3">
                      {userActivities.enrollments.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-xl border border-border">
                          <BookOpen className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                          <p className="text-xs text-muted-foreground">{{ ar: "لا تتابع أي دورة حاليًا.", fr: "Aucune formation suivie actuellement.", en: "No course followed yet." }[lang]}</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {userActivities.enrollments.map((en: any) => {
                            const percent = en.total_lessons > 0 ? Math.round((en.completed_lessons / en.total_lessons) * 100) : 0;
                            return (
                              <div key={en.id} className="p-4 bg-white border border-border rounded-xl shadow-xs space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                      {en.category || ({ ar: "الدورة", fr: "Formation", en: "Course" }[lang])} · {en.level || ({ ar: "كل المستويات", fr: "Tous niveaux", en: "All levels" }[lang])}
                                    </span>
                                    <h4 className="text-xs font-bold text-foreground mt-0.5">{en.course_title}</h4>
                                  </div>
                                  <span className="text-xs font-mono text-muted-foreground shrink-0">
                                    {formatDateOnly(en.enrolled_at)}
                                  </span>
                                </div>

                                <div>
                                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                                    <span className="text-foreground/80">{{ ar: "التقدم العام", fr: "Progression globale", en: "Overall progress" }[lang]}</span>
                                    <span className="font-mono">{percent}% ({en.completed_lessons}/{en.total_lessons} {{ ar: "دروس)", fr: "leçons)", en: "lessons)" }[lang]}</span>
                                  </div>
                                  <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden">
                                    <div
                                      className="h-full bg-neutral-800 rounded-full transition-all duration-300"
                                      style={{ width: `${percent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: EXAMS & CERTIFICATES */}
                  {activityTab === "certificates" && (
                    <div className="space-y-5">
                      {/* Section Certificats */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5 text-neutral-800" />
                          {{ ar: "الشهادات الرسمية الممنوحة (", fr: "Certificats Officiels Délivrés (", en: "Official certificates issued (" }[lang]}{userActivities.certificates.length})
                        </h4>
                        {userActivities.certificates.length === 0 ? (
                          <div className="p-6 bg-white border border-border rounded-xl text-center text-xs text-muted-foreground">
                            {{ ar: "لم تُنشأ أي شهادة رسمية لهذا الحساب بعد.", fr: "Aucun certificat officiel n'a encore été généré pour ce compte.", en: "No official certificate has been issued for this account yet." }[lang]}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {userActivities.certificates.map((cert: any) => (
                              <div key={cert.id} className="p-4 bg-white border border-border rounded-xl shadow-xs space-y-2">
                                <div className="flex items-start justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center font-bold">
                                      <Award className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <h5 className="text-xs font-bold text-foreground">{cert.course_name}</h5>
                                      <p className="text-xs text-muted-foreground">{{ ar: "مُنحت في", fr: "Délivré le", en: "Issued on" }[lang]} {formatDateOnly(cert.issued_at)}</p>
                                    </div>
                                  </div>
                                  {cert.exam_score && (
                                    <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                      {cert.exam_score}%
                                    </span>
                                  )}
                                </div>

                                <div className="pt-2 border-t border-border flex items-center justify-between text-xs font-mono">
                                  <span className="text-muted-foreground text-xs">{{ ar: "رمز التوثيق:", fr: "Code d'authentification :", en: "Verification code:" }[lang]}</span>
                                  <span className="font-bold text-foreground bg-neutral-100 px-2 py-0.5 rounded">
                                    {cert.certificate_code}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Section Examens */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-neutral-800" />
                          {{ ar: "سجل محاولات الامتحان (", fr: "Historique des Tentatives d'Examens (", en: "Exam attempt history (" }[lang]}{userActivities.examAttempts.length})
                        </h4>
                        {userActivities.examAttempts.length === 0 ? (
                          <div className="p-6 bg-white border border-border rounded-xl text-center text-xs text-muted-foreground">
                            {{ ar: "لم يُجرَ أي امتحان نهائي بعد.", fr: "Aucun examen final tenté pour le moment.", en: "No final exam attempted yet." }[lang]}
                          </div>
                        ) : (
                          <div className="bg-white border border-border rounded-xl overflow-x-auto shadow-xs">
                            <table className="w-full text-start text-xs">
                              <thead className="bg-neutral-100/70 border-b border-border text-muted-foreground uppercase text-xs font-bold">
                                <tr>
                                  <th className="p-3">{{ ar: "التاريخ", fr: "Date", en: "Date" }[lang]}</th>
                                  <th className="p-3">{{ ar: "الدورة", fr: "Formation", en: "Course" }[lang]}</th>
                                  <th className="p-3">{{ ar: "العلامة المحصلة", fr: "Note obtenue", en: "Score" }[lang]}</th>
                                  <th className="p-3">{{ ar: "النتيجة", fr: "Résultat", en: "Result" }[lang]}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {userActivities.examAttempts.map((ea: any) => (
                                  <tr key={ea.id} className="hover:bg-neutral-50/70">
                                    <td className="p-3 font-mono text-muted-foreground">{formatDateTime(ea.attempted_at)}</td>
                                    <td className="p-3 font-medium text-foreground">{ea.course_title}</td>
                                    <td className="p-3 font-bold font-mono">{ea.score}%</td>
                                    <td className="p-3">
                                      <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${ea.passed ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
                                        {ea.passed ? "Admis(e)" : ({ ar: "مؤجلة", fr: "Ajourné(e)", en: "Failed" }[lang])}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 5: AUDIT LOGS */}
                  {activityTab === "audit" && (
                    <div className="space-y-3">
                      {userActivities.auditLogs.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-xl border border-border">
                          <Shield className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                          <p className="text-xs text-muted-foreground">{{ ar: "لا يوجد سجل تدقيق لهذه المستخدمة.", fr: "Aucun enregistrement d'audit pour cet utilisateur.", en: "No audit record for this user." }[lang]}</p>
                        </div>
                      ) : (
                        <div className="bg-white border border-border rounded-xl overflow-x-auto shadow-xs">
                          <table className="w-full text-start text-xs">
                            <thead className="bg-neutral-100/70 border-b border-border text-muted-foreground uppercase text-xs font-bold tracking-wider">
                              <tr>
                                <th className="p-3">{{ ar: "التاريخ والساعة", fr: "Date & Heure", en: "Date & time" }[lang]}</th>
                                <th className="p-3">{{ ar: "العملية المنفذة", fr: "Action exécutée", en: "Action" }[lang]}</th>
                                <th className="p-3">{{ ar: "الهدف / العنصر", fr: "Cible / Entité", en: "Target / entity" }[lang]}</th>
                                <th className="p-3">{{ ar: "المنفذ", fr: "Acteur", en: "Actor" }[lang]}</th>
                                <th className="p-3">{{ ar: "عنوان IP", fr: "Adresse IP", en: "IP address" }[lang]}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {userActivities.auditLogs.map((log: any) => (
                                <tr key={log.id} className="hover:bg-neutral-50/70">
                                  <td className="p-3 font-mono text-muted-foreground text-xs whitespace-nowrap">
                                    {formatDateTime(log.created_at)}
                                  </td>
                                  <td className="p-3">
                                    <span className="font-mono font-bold text-foreground text-xs px-2 py-0.5 rounded bg-neutral-100">
                                      {log.action}
                                    </span>
                                  </td>
                                  <td className="p-3 text-xs font-mono">
                                    {log.entity} {log.entity_id ? `#${log.entity_id}` : ""}
                                  </td>
                                  <td className="p-3 text-xs">
                                    {log.actor_name ? `${log.actor_name} (${log.actor_email})` : `Utilisateur #${log.user_id}`}
                                  </td>
                                  <td className="p-3 font-mono text-xs text-muted-foreground">
                                    {log.ip_address || "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: CV, DIPLOMAS & UPLOADED DOCUMENTS */}
                  {activityTab === "documents" && (
                    <div className="space-y-4">
                      {/* Profile summary */}
                      {(userActivities.user.domain || userActivities.user.bio || userActivities.user.teachingPlan) && (
                        <div className="bg-white border border-border rounded-xl p-4 space-y-3">
                          {userActivities.user.domain && (
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                {{ ar: "مجال التخصص", fr: "Domaine / Spécialité", en: "Specialty" }[lang]}
                              </span>
                              <p className="text-xs font-semibold text-foreground mt-0.5">{userActivities.user.domain}</p>
                            </div>
                          )}
                          {userActivities.user.bio && (
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                {{ ar: "النبذة التعريفية", fr: "Biographie", en: "Biography" }[lang]}
                              </span>
                              <p className="text-xs text-foreground/80 mt-0.5 whitespace-pre-line leading-relaxed">{userActivities.user.bio}</p>
                            </div>
                          )}
                          {userActivities.user.teachingPlan && (
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                {{ ar: "خطة النشر والتدريس", fr: "Plan de publication", en: "Publishing plan" }[lang]}
                              </span>
                              <p className="text-xs text-foreground/80 mt-0.5 whitespace-pre-line leading-relaxed">{userActivities.user.teachingPlan}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Uploaded Documents / CV / Diplomas */}
                      <div className="bg-white border border-border rounded-xl p-4 space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-primary" />
                          {{ ar: "الملفات المرفوعة (السيرة الذاتية والشهادات)", fr: "Fichiers uploadés (CV, Diplômes & Justificatifs)", en: "Uploaded Files (CV, Diplomas & Certificates)" }[lang]}
                        </h4>

                        {(!userActivities.user.diplomas || userActivities.user.diplomas.length === 0) ? (
                          <p className="text-xs text-muted-foreground py-4 text-center">
                            {{ ar: "لم يتم رفع أي ملف أو شهادة بعد.", fr: "Aucun CV ou document uploadé pour cet utilisateur.", en: "No CV or document uploaded for this user." }[lang]}
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {userActivities.user.diplomas.map((d: { name: string; documentUrl: string | null; verified: boolean }, idx: number) => (
                              <li key={idx} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-border bg-neutral-50/70">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-foreground truncate">{d.name}</p>
                                    <p className="text-[11px] text-muted-foreground font-mono truncate">
                                      {d.documentUrl ? d.documentUrl : ({ ar: "بدون ملف مرفق", fr: "Aucun fichier joint", en: "No file attached" }[lang])}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {d.documentUrl && (
                                    <>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setPreviewDoc({ url: d.documentUrl!, title: d.name })}
                                        className="h-7 gap-1 text-[11px] font-bold border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        {{ ar: "معاينة", fr: "Visualiser", en: "Preview" }[lang]}
                                      </Button>
                                      <a
                                        href={d.documentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-border bg-white hover:bg-neutral-100 text-[11px] font-semibold text-foreground"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        {{ ar: "فتح", fr: "Ouvrir", en: "Open" }[lang]}
                                      </a>
                                    </>
                                  )}

                                  {userActivities.user.role === "coach" && (
                                    <button
                                      type="button"
                                      onClick={() => handleVerifyDiploma(userActivities.user.id, idx, !d.verified)}
                                      disabled={verifyingDiplomaIdx === idx}
                                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-bold transition-all disabled:opacity-50 ${
                                        d.verified
                                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                          : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                      }`}
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      {d.verified
                                        ? { ar: "تم التحقق", fr: "Vérifié", en: "Verified" }[lang]
                                        : { ar: "تأكيد الوثيقة", fr: "Vérifier", en: "Verify" }[lang]}
                                    </button>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Prior Trainings */}
                      {userActivities.user.priorTrainings?.length > 0 && (
                        <div className="bg-white border border-border rounded-xl p-4 space-y-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                            {{ ar: "التكوينات والخبرات السابقة", fr: "Formations antérieures", en: "Prior trainings" }[lang]}
                          </span>
                          <ul className="space-y-1">
                            {userActivities.user.priorTrainings.map((t: string, i: number) => (
                              <li key={i} className="text-xs text-foreground/80">• {t}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 6: COACH SPECIFIC DATA */}
                  {activityTab === "coach" && userActivities.user.role === "coach" && (
                    <div className="space-y-5">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-neutral-800" />
                          {{ ar: "الدورات المعدة والمنشورة (", fr: "Formations Conçues & Publiées (", en: "Courses created & published (" }[lang]}{userActivities.coachData.courses.length})
                        </h4>
                        {userActivities.coachData.courses.length === 0 ? (
                          <div className="p-6 bg-white border border-border rounded-xl text-center text-xs text-muted-foreground">
                            {{ ar: "لم تنشئ هذه المدربة أي دورة.", fr: "Aucune formation créée par cette formatrice.", en: "This coach has not created any course." }[lang]}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {userActivities.coachData.courses.map((c: any) => (
                              <div key={c.id} className="p-4 bg-white border border-border rounded-xl shadow-xs space-y-2">
                                <div className="flex items-start justify-between">
                                  <div>
                                    <span className="text-xs font-bold uppercase text-muted-foreground">{c.category}</span>
                                    <h5 className="text-xs font-bold text-foreground mt-0.5">{c.title}</h5>
                                  </div>
                                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${c.is_published ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-neutral-100 text-neutral-600"}`}>
                                    {c.is_published ? ({ ar: "منشور", fr: "Publié", en: "Published" }[lang]) : ({ ar: "مسودة", fr: "Brouillon", en: "Draft" }[lang])}
                                  </span>
                                </div>
                                <div className="pt-2 border-t border-border flex items-center justify-between text-xs font-mono">
                                  <span className="font-bold text-neutral-700">{c.student_count} {{ ar: "متعلمة", fr: "apprenante(s)", en: "learner(s)" }[lang]}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                    </div>
                  )}
                </div>

                {/* Dossier Footer */}
                <div className="p-4 bg-white border-t border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
                  {userActivities.user.role !== "admin" && (
                    <Button type="button" variant="outline" onClick={() => setResetTarget(userActivities.user)} className="gap-2 text-xs font-semibold">
                      <KeyRound className="w-4 h-4" />
                      {{ ar: "إعادة تعيين كلمة المرور", fr: "Réinitialiser le mot de passe", en: "Reset password" }[lang]}
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={() => setSelectedUserId(null)}
                    className="bg-primary hover:bg-primary/90 text-white font-bold text-xs"
                  >
                    {{ ar: "إغلاق الملف", fr: "Fermer le dossier", en: "Close file" }[lang]}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mot de passe provisoire */}
      <AlertDialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{{ ar: "إعادة تعيين كلمة المرور؟", fr: "Réinitialiser le mot de passe ?", en: "Reset the password?" }[lang]}</AlertDialogTitle>
            <AlertDialogDescription>
              {{
                ar: `لن تعمل كلمة المرور الحالية لـ ${resetTarget?.name}، وستظهر لك كلمة مرور مؤقتة لإرسالها.`,
                fr: `L'ancien mot de passe de ${resetTarget?.name} ne fonctionnera plus. Un mot de passe provisoire s'affichera, à lui transmettre.`,
                en: `${resetTarget?.name}'s current password will stop working. A temporary password will be shown for you to pass on.`,
              }[lang]}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{{ ar: "إلغاء", fr: "Annuler", en: "Cancel" }[lang]}</AlertDialogCancel>
            <AlertDialogAction disabled={resetting} onClick={confirmReset}>{{ ar: "تأكيد", fr: "Réinitialiser", en: "Reset" }[lang]}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!temporaryPassword} onOpenChange={(open) => !open && setTemporaryPassword(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{{ ar: "كلمة المرور المؤقتة", fr: "Mot de passe provisoire", en: "Temporary password" }[lang]}</AlertDialogTitle>
            <AlertDialogDescription>
              {{
                ar: "انسخها الآن، لن تظهر مرة أخرى. يمكن تغييرها من صفحة الملف الشخصي.",
                fr: "Copiez-le maintenant, il ne sera plus affiché. Il pourra être changé depuis la page Profil.",
                en: "Copy it now, it will not be shown again. It can be changed from the Profile page.",
              }[lang]}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div dir="ltr" className="rounded-lg bg-muted p-4 text-sm">
            <p className="text-muted-foreground break-all">{temporaryPassword?.email}</p>
            <p className="font-mono text-lg font-semibold select-all">{temporaryPassword?.temporaryPassword}</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogAction>{{ ar: "تم", fr: "C'est noté", en: "Done" }[lang]}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {{ ar: "تأكيد الحذف", fr: "Confirmer la suppression", en: "Confirm deletion" }[lang]}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {{
                ar: `سيتم حذف حساب ${pendingDelete?.name ?? ""} (${pendingDelete?.email ?? ""}) نهائيًا. لا يمكن التراجع عن هذا الإجراء.`,
                fr: `Le compte de ${pendingDelete?.name ?? ""} (${pendingDelete?.email ?? ""}) sera supprimé définitivement. Cette action est irréversible.`,
                en: `The account for ${pendingDelete?.name ?? ""} (${pendingDelete?.email ?? ""}) will be permanently deleted. This action cannot be undone.`,
              }[lang]}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!pendingDelete && deleting === pendingDelete.id}>{{ ar: "إلغاء", fr: "Annuler", en: "Cancel" }[lang]}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={!!pendingDelete && deleting === pendingDelete.id} className="bg-red-600 hover:bg-red-700 text-white">
              {{ ar: "حذف", fr: "Supprimer", en: "Delete" }[lang]}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Document / CV Preview Modal */}
      <Dialog open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white">
          <DialogHeader className="px-5 py-3.5 border-b border-border flex flex-row items-center justify-between gap-3">
            <DialogTitle className="text-sm font-bold truncate pr-6">{previewDoc?.title}</DialogTitle>
          </DialogHeader>
          {previewDoc && (
            <div className="flex-1 overflow-auto bg-neutral-100 p-4 flex flex-col items-center justify-center min-h-[60vh]">
              {/\.(png|jpe?g|webp|gif)(\?|$)/i.test(previewDoc.url) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[72vh] object-contain rounded-lg shadow-sm bg-white"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.title}
                  className="w-full h-[72vh] rounded-lg border border-border bg-white"
                />
              )}
            </div>
          )}
          {previewDoc && (
            <div className="px-5 py-3 border-t border-border bg-white flex items-center justify-end gap-2">
              <a
                href={previewDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0c3b2e] text-white text-xs font-bold hover:bg-[#082920]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {{ ar: "فتح في نافذة جديدة", fr: "Ouvrir dans un nouvel onglet", en: "Open in new tab" }[lang]}
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
