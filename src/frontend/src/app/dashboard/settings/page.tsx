"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sun, Moon, Monitor, LogOut, Save } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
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
    </div>
  );
}
