import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const padMap = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  hover = false,
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] ${
        hover
          ? "transition-all duration-150 hover:border-[#CBD5E1] dark:hover:border-[#334155] hover:shadow-sm"
          : ""
      } ${padMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
