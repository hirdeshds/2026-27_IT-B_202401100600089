"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sun, Moon, Monitor, LogOut, Save } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { useTheme, type ThemeMode } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { DEMO_USER } from "@/lib/demo-data";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState(DEMO_USER.name);
  const [email, setEmail] = useState(DEMO_USER.email);
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [aiPace, setAiPace] = useState("Balanced");
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [saveAudio, setSaveAudio] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "Settings saved",
      description: "Your profile and AI interview preferences were updated.",
      type: "success",
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
          Manage your profile, AI interviewer behavior, notifications, and appearance.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Profile & Account */}
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Personal Profile &amp; Account</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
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

        {/* AI Interview Preferences */}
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

        {/* Notification Preferences */}
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Notification Preferences</h2>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Session Report Alerts</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Notify when AI evaluation completes
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailNotifs}
              onChange={(e) => setEmailNotifs(e.target.checked)}
              className="h-4 w-4 accent-[#5546E8]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer border-t border-[#E2E8F0] dark:border-[#1E293B] pt-3">
            <div>
              <p className="text-sm font-medium">Weekly Progress Digest</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Summary of score trends and streak
              </p>
            </div>
            <input
              type="checkbox"
              checked={weeklyDigest}
              onChange={(e) => setWeeklyDigest(e.target.checked)}
              className="h-4 w-4 accent-[#5546E8]"
            />
          </label>
        </Card>

        {/* Privacy & Data */}
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold">Privacy &amp; Data Settings</h2>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Retain Audio Recordings</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Store raw voice clips for playback (transcripts are always saved)
              </p>
            </div>
            <input
              type="checkbox"
              checked={saveAudio}
              onChange={(e) => setSaveAudio(e.target.checked)}
              className="h-4 w-4 accent-[#5546E8]"
            />
          </label>
        </Card>

        {/* Theme Selection */}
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
                      ? "border-[#5546E8] bg-[#5546E8]/10 text-[#5546E8] dark:text-[#A5B4FC]"
                      : "border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Save & Logout */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            leftIcon={<LogOut className="h-4 w-4 text-[#EF4444]" />}
            onClick={() => {
              toast({ title: "Signed out", type: "info" });
              router.push("/login");
            }}
          >
            Log out
          </Button>

          <Button type="submit" leftIcon={<Save className="h-4 w-4" />}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
