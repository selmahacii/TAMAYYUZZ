import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ChangePassword() {
  const { token, setToken } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users/password", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      // Les autres appareils sont déconnectés ; celui-ci reçoit un nouveau jeton.
      setToken(data.token);
      setCurrentPassword("");
      setNewPassword("");
      toast({ title: { ar: "تم تغيير كلمة المرور", fr: "Mot de passe modifié", en: "Password changed" }[lang] });
    } catch (err) {
      toast({ title: { ar: "تعذّر التغيير", fr: "Modification impossible", en: "Could not change password" }[lang], description: (err as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-white border border-border rounded-2xl p-4 sm:p-6 shadow-sm mt-6">
      <h3 className="flex items-center gap-2 font-bold text-sm mb-4">
        <KeyRound className="w-5 h-5" />
        {{ ar: "كلمة المرور", fr: "Mot de passe", en: "Password" }[lang]}
      </h3>
      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <label className="text-xs font-semibold space-y-1.5">
          <span>{{ ar: "كلمة المرور الحالية", fr: "Mot de passe actuel", en: "Current password" }[lang]}</span>
          <Input type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </label>
        <label className="text-xs font-semibold space-y-1.5">
          <span>{{ ar: "كلمة المرور الجديدة (8 أحرف على الأقل)", fr: "Nouveau mot de passe (8 caractères min.)", en: "New password (min. 8 characters)" }[lang]}</span>
          <Input type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </label>
      </div>
      <Button type="submit" disabled={saving}>{{ ar: "تغيير كلمة المرور", fr: "Modifier le mot de passe", en: "Change password" }[lang]}</Button>
    </form>
  );
}
