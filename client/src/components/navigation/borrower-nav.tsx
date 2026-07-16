import React from "react";
import { CircleHelp, WalletCards } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/borrower/dashboard", label: "Обзор", icon: WalletCards },
  { href: "/support", label: "Помощь", icon: CircleHelp },
] as const;

export function BorrowerNav({ location }: { location: string }) {
  return (
    <nav
      aria-label="Навигация заёмщика"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md border-t border-slate-200 bg-white p-2"
    >
      <div className="grid grid-cols-2 gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = location === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center rounded-xl text-xs font-semibold",
                active
                  ? "bg-blue-50 text-primary"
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
