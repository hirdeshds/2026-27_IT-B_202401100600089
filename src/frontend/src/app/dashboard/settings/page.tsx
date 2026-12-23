"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sun, Moon, Monitor, LogOut, Save, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { Modal } from "@/components/ui/Modal";
import { useTheme, type ThemeMode } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest, clearAuthToken, getAuthToken } from "@/lib/api";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [aiPace, setAiPace] = useState("Balanced");
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [saveAudio, setSaveAudio] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!getAuthToken()) return;
    apiRequest<{
      name: string;
      email: string;
      target_role: string;
      ai_pace?: string;
      email_notifications?: boolean;
      weekly_digest?: boolean;
      retain_audio?: boolean;
    }>("/api/settings")
      .then((s) => {
        setName(s.name || "");
        setEmail(s.email || "");
        setTargetRole(s.target_role || "Software Engineer");
        setAiPace(s.ai_pace || "Balanced");
        setEmailNotifs(s.email_notifications ?? true);
        setWeeklyDigest(s.weekly_digest ?? true);
        setSaveAudio(s.retain_audio ?? false);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          name,
          target_role: targetRole,
          ai_pace: aiPace,
          email_notifications: emailNotifs,
          weekly_digest: weeklyDigest,
          retain_audio: saveAudio,
          theme,
        }),
      });
      toast({
        title: "Settings saved",
        description: "Your profile and AI interview preferences were updated.",
        type: "success",
      });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unable to update settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, AI interviewer behavior, notifications, and appearance.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Personal Profile &amp; Account</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Email Address" type="email" value={email} disabled />
          </div>
          <Dropdown
            label="Default Target Role"
            value={targetRole}
            onChange={setTargetRole}
            options={[
              { value: "Software Engineer", label: "Software Engineer" },
              { value: "Backend Developer", label: "Backend Developer" },
              { value: "AI Engineer", label: "AI Engineer" },
              { value: "Data Analyst", label: "Data Analyst" },
            ]}
          />
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">AI Interview Preferences</h2>
          <Dropdown
            label="Interviewer Follow-up Style"
            value={aiPace}
            onChange={setAiPace}
            options={[
              { value: "Supportive", label: "Supportive (Hints enabled)" },
              { value: "Balanced", label: "Balanced (Standard industry)" },
              { value: "Rigorous", label: "Rigorous (Deep probing)" },
            ]}
          />
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Notification Preferences</h2>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Session Report Alerts</p>
              <p className="text-xs text-muted-foreground">Notify when AI evaluation completes</p>
            </div>
            <input
              type="checkbox"
              checked={emailNotifs}
              onChange={(e) => setEmailNotifs(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer border-t border-border pt-3">
            <div>
              <p className="text-sm font-medium">Weekly Progress Digest</p>
              <p className="text-xs text-muted-foreground">Summary of score trends and streak</p>
            </div>
            <input
              type="checkbox"
              checked={weeklyDigest}
              onChange={(e) => setWeeklyDigest(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Privacy &amp; Data Settings</h2>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Retain Audio Recordings</p>
              <p className="text-xs text-muted-foreground">
                Store raw voice clips for playback (transcripts are always saved)
              </p>
            </div>
            <input
              type="checkbox"
              checked={saveAudio}
              onChange={(e) => setSaveAudio(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Theme Selection</h2>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
                { id: "system", label: "System", icon: Monitor },
              ] as { id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "border-primary bg-primary-soft text-primary-text"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            leftIcon={<LogOut className="h-4 w-4 text-error" />}
            onClick={() => {
              clearAuthToken();
              toast({ title: "Signed out", type: "info" });
              router.push("/login");
            }}
          >
            Log out
          </Button>

          <Button type="submit" loading={saving} leftIcon={<Save className="h-4 w-4" />}>
            Save Changes
          </Button>
        </div>
      </form>

      <Card padding="lg" className="border-error/30 space-y-3">
        <h2 className="text-base font-semibold text-error">Delete Account</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Schedule your account for permanent deletion. Your account and all data will be deleted after 24 hours—signing back in within 24 hours cancels deletion automatically.
        </p>
        <div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setDeletePassword("");
              setDeleteError("");
              setDeleteDialogOpen(true);
            }}
          >
            Delete Account
          </Button>
        </div>
      </Card>

      <Modal
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title="Confirm account deletion"
        description="Re-enter your password to schedule permanent deletion in 24 hours. Sign in within 24 hours to cancel."
        maxWidth="sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!deletePassword) {
              setDeleteError("Please enter your password.");
              return;
            }
            setDeleteError("");
            setDeleting(true);
            try {
              const res = await apiRequest<{ message: string }>(
                "/api/settings/account/schedule-deletion",
                {
                  method: "POST",
                  body: JSON.stringify({ password: deletePassword }),
                }
              );
              clearAuthToken();
              setDeleteDialogOpen(false);
              toast({
                title: "Deletion scheduled (24 hours)",
                description: res.message,
                type: "info",
              });
              router.push("/");
            } catch (err) {
              setDeleteError(
                err instanceof Error ? err.message : "Could not verify password."
              );
            } finally {
              setDeleting(false);
            }
          }}
          className="space-y-4"
        >
          <Input
            label="Your Password"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            error={deleteError}
            placeholder="Enter your password"
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={deleting}>
              Schedule Deletion
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
