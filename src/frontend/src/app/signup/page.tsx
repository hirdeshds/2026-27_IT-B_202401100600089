"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, User, ArrowRight } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/providers/ToastProvider";
import { apiRequest, setAuthToken } from "@/lib/api";
import type { AuthUser } from "@/lib/types";

export default function SignUpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (!name.trim()) nextErrors.name = "Full name is required.";
    if (!email.trim() || !email.includes("@")) nextErrors.email = "Enter a valid email address.";
    if (password.length < 8) nextErrors.password = "Use at least 8 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await apiRequest<{ access_token: string; user: AuthUser }>(
        "/api/auth/signup",
        {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        }
      );
      setAuthToken(res.access_token);
      toast({
        title: "Account created",
        description: "Your InterviewAI workspace is ready.",
        type: "success",
      });
      router.push("/dashboard");
    } catch (err) {
      toast({
        title: "Sign up failed",
        description: err instanceof Error ? err.message : "Unable to create account.",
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
          <Badge variant="indigo">Get Started</Badge>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Build interview confidence with every session.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create your account to unlock AI mock interviews, personalized communication analytics, and ATS resume scoring.
          </p>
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
              Create your account
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-primary-text hover:underline">
                Sign in
              </Link>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
              leftIcon={<User className="h-4 w-4" />}
              placeholder="Your name"
            />
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              leftIcon={<Mail className="h-4 w-4" />}
              placeholder="you@example.com"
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
