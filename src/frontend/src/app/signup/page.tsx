"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, User, ArrowRight, Sparkles } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/providers/ToastProvider";

export default function SignUpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (!name.trim()) nextErrors.name = "Full name is required.";
    if (!email.trim() || !email.includes("@")) nextErrors.email = "Enter a valid email address.";
    if (password.length < 8) nextErrors.password = "Use at least 8 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    setTimeout(() => {
      toast({
        title: "Account created",
        description: "Your InterviewAI workspace is ready.",
        type: "success",
      });
      router.push("/dashboard");
    }, 500);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F8FAFC] dark:bg-[#0B0F19]">
      {/* Left Split Panel */}
      <div className="hidden lg:flex flex-col justify-between border-r border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-12">
        <Logo href="/" />
        <div className="max-w-md space-y-6">
          <Badge variant="indigo">Start Free</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
            Build interview confidence with every session.
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            Create your account to unlock AI mock interviews, personalized communication analytics, and ATS resume scoring.
          </p>
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5546E8] dark:text-[#A5B4FC]">
              <Sparkles className="h-4 w-4" />
              <span>Included in Free Plan</span>
            </div>
            <p className="mt-2 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              3 full AI mock interviews per month, 1 ATS resume scan with Skill Gap Analysis, and instant score breakdowns.
            </p>
          </div>
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          © 2026 InterviewAI
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Logo href="/" />
          </div>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
              Create your account
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-[#5546E8] hover:underline">
                Sign in
              </Link>
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              toast({ title: "Google Sign-Up (Demo)", description: "Workspace ready.", type: "success" });
              router.push("/dashboard");
            }}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Sign up with Google
          </Button>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E293B]" />
            <span className="px-3 text-xs text-[#64748B]">or with email</span>
            <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E293B]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
              leftIcon={<User className="h-4 w-4" />}
              placeholder="Alex Morgan"
            />
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              leftIcon={<Mail className="h-4 w-4" />}
              placeholder="alex@example.com"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              helperText="Minimum 8 characters"
              leftIcon={<Lock className="h-4 w-4" />}
              placeholder="Create a password"
            />

            <Button
              type="submit"
              className="w-full"
              loading={loading}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Create account
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
