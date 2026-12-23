"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, ArrowRight, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/providers/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("alex.morgan@interviewai.demo");
  const [password, setPassword] = useState("••••••••••••");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password || password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    setTimeout(() => {
      toast({ title: "Signed in", description: "Welcome back to InterviewAI.", type: "success" });
      router.push("/dashboard");
    }, 450);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F8FAFC] dark:bg-[#0B0F19]">
      {/* Left Split Panel */}
      <div className="hidden lg:flex flex-col justify-between border-r border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-12">
        <Logo href="/" />
        <div className="max-w-md space-y-6">
          <Badge variant="indigo">InterviewAI Workspace</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
            Sharpen your answers with structured AI feedback.
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            Pick up where you left off—review past mock interviews, track communication pacing, and benchmark your resume against target roles.
          </p>
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC]">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              <span>Measured speaking speed &amp; filler word tracking</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC]">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              <span>Question-wise AI scoring &amp; model answers</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC]">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              <span>ATS compatibility &amp; Skill Gap Analysis</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          © 2026 InterviewAI · Demo Authentication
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
              Sign in to your account
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="font-medium text-[#5546E8] hover:underline">
                Sign up
              </Link>
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              toast({ title: "Google Sign-In (Demo)", description: "Redirecting to dashboard...", type: "info" });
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
            Continue with Google
          </Button>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E293B]" />
            <span className="px-3 text-xs text-[#64748B]">or continue with email</span>
            <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E293B]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              leftIcon={<Mail className="h-4 w-4" />}
              placeholder="you@example.com"
            />

            <div>
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                leftIcon={<Lock className="h-4 w-4" />}
                placeholder="Enter your password"
              />
              <div className="mt-1.5 flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#5546E8] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              loading={loading}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Sign in
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
