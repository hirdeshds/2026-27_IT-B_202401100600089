"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  className?: string;
}

export function Dropdown({
  label,
  value,
  onChange,
  options,
  placeholder = "Select option",
  className = "",
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div className={`relative ${className}`} ref={ref}>
      {label && (
        <span className="mb-1.5 block text-xs font-medium text-[#172033] dark:text-[#E2E8F0]">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-full items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] px-3 text-sm text-[#172033] dark:text-[#F8FAFC] hover:border-[#CBD5E1] dark:hover:border-[#334155] focus:outline-none focus:ring-2 focus:ring-[#5546E8]/20 transition-colors cursor-pointer"
      >
        <span className={selected ? "" : "text-[#94A3B8]"}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#64748B] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 max-h-60 overflow-auto rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] py-1 shadow-lg">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#5546E8]/8 text-[#5546E8] dark:text-[#A5B4FC] font-medium"
                    : "text-[#172033] dark:text-[#E2E8F0] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234]"
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
