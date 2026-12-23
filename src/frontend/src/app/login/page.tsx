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
import { apiRequest, setAuthToken } from "@/lib/api";
import type { AuthUser } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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
    try {
      const res = await apiRequest<{
        access_token: string;
        deletion_cancelled?: boolean;
        user: AuthUser;
      }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }
      );
      setAuthToken(res.access_token);
      toast({
        title: res.deletion_cancelled ? "Account deletion cancelled" : "Signed in",
        description: res.deletion_cancelled
          ? `Welcome back, ${res.user.name}. Your scheduled account deletion was cancelled.`
          : `Welcome back, ${res.user.name}.`,
        type: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      toast({
        title: "Sign in failed",
        description: err instanceof Error ? err.message : "Unable to sign in.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex flex-col justify-between border-r border-border bg-surface p-12">
        <Logo href="/" />
        <div className="max-w-md space-y-6">
          <Badge variant="indigo">InterviewAI Workspace</Badge>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Sharpen your answers with structured AI feedback.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Review past mock interviews, track communication pacing, and benchmark your resume against target roles.
          </p>
          <div className="rounded-xl border border-border bg-surface-muted/50 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary-text" />
              <span>Measured speaking speed &amp; filler word tracking</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary-text" />
              <span>Question-wise AI scoring &amp; model answers</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary-text" />
              <span>ATS compatibility &amp; Skill Gap Analysis</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">© 2026 InterviewAI</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Logo href="/" />
          </div>

          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Sign in to your account
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="font-medium text-primary-text hover:underline">
                Sign up
              </Link>
            </p>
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
                  className="text-xs font-medium text-primary-text hover:underline"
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
