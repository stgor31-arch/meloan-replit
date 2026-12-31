import React from "react";
import { FileText, ListChecks, WalletCards } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/borrower/overview", label: "Обзор", icon: WalletCards },
  { href: "/borrower/payments", label: "Платежи", icon: ListChecks },
  { href: "/borrower/documents", label: "Документы", icon: FileText },
] as const;

export function BorrowerNav({ location }: { location: string }) {
  return (
    <nav
      aria-label="Навигация заёмщика"
      className="meloan-glass-nav fixed inset-x-0 bottom-0 z-50 mx-auto p-2"
    >
      <div className="grid grid-cols-3 gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = location === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center rounded-[20px] text-xs font-semibold transition-colors",
                active
                  ? "meloan-nav-active text-primary"
                  : "text-slate-500 hover:bg-slate-50",
              )}
            >
              <Icon className="mb-1 h-5 w-5" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
