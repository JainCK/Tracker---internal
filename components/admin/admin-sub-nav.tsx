"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/options", label: "Options" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/deleted", label: "Closed & Deleted" },
] as const;

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin sections"
      className="flex gap-1 overflow-x-auto border-b border-border pb-2"
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors md:min-h-[36px]",
              active
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
