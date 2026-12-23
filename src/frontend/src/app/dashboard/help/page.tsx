"use client";

import React, { useState } from "react";
import { HelpCircle, Send, BookOpen, Mic, FileText } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";

export default function HelpSupportPage() {
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast({ title: "Please fill out both fields", type: "warning" });
      return;
    }
    toast({
      title: "Support request sent (Demo)",
      description: "Our team typically responds within 24 hours.",
      type: "success",
    });
    setSubject("");
    setMessage("");
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
          Help &amp; Support
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
          Quick guides for getting the most out of InterviewAI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="md" className="space-y-2">
          <Mic className="h-5 w-5 text-[#5546E8]" />
          <h2 className="text-sm font-semibold">Live Interview Audio</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            Use Start Recording for voice capture, or type directly in the response box anytime.
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <FileText className="h-5 w-5 text-[#4385F5]" />
          <h2 className="text-sm font-semibold">ATS Resume Matching</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            Paste the exact job description for the most accurate Skill Gap Analysis.
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <BookOpen className="h-5 w-5 text-[#16A34A]" />
          <h2 className="text-sm font-semibold">Measured vs. AI Metrics</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            WPM, response duration, and filler counts are measured; content quality is AI-scored.
          </p>
        </Card>
      </div>

      <Card padding="lg">
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="h-4 w-4 text-[#5546E8]" />
          <h2 className="text-base font-semibold">Contact Support</h2>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Question about ATS resume parsing"
          />
          <div>
            <label className="mb-1.5 block text-xs font-medium">Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how we can help..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] p-3 text-sm focus:border-[#5546E8] focus:outline-none focus:ring-2 focus:ring-[#5546E8]/20"
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" rightIcon={<Send className="h-3.5 w-3.5" />}>
              Send Message
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
