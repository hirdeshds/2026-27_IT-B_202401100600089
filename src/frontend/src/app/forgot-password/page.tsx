"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSent(true);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F8FAFC] dark:bg-[#0B0F19]">
      <div className="hidden lg:flex flex-col justify-between border-r border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-12">
        <Logo href="/" />
        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
            Account recovery
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            Enter your account email and we&apos;ll send a secure reset link so you can get back to practicing.
          </p>
        </div>
        <p className="text-xs text-[#64748B]">© 2026 InterviewAI</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Logo href="/" />
          </div>

          {sent ? (
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#16A34A]/10 text-[#16A34A]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold">Check your inbox</h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                If an account exists for <strong className="text-[#172033] dark:text-white">{email}</strong>, we&apos;ve sent password reset instructions.
              </p>
              <Link href="/login" className="block pt-2">
                <Button variant="outline" className="w-full" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to sign in
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">Reset your password</h2>
                <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
                  We&apos;ll email you a link to set a new password.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={error}
                  leftIcon={<Mail className="h-4 w-4" />}
                  placeholder="you@example.com"
                />
                <Button type="submit" className="w-full">
                  Send reset link
                </Button>
              </form>

              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033] dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
