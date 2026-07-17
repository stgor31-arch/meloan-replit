import React from "react";
import { FileText, LayoutDashboard, Settings, WalletCards } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/master/dashboard", label: "Главная", icon: LayoutDashboard },
  { href: "/master/loans", label: "Займы", icon: WalletCards },
  { href: "/master/documents", label: "Документы", icon: FileText },
  { href: "/master/settings", label: "Настройки", icon: Settings },
] as const;

export function MasterNav({ location }: { location: string }) {
  return (
    <nav
      aria-label="Навигация кредитора"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md border-t border-slate-200 bg-white p-2"
    >
      <div className="grid grid-cols-4 gap-1">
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
