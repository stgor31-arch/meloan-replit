import React from "react";
import { ChevronLeft } from "lucide-react";
import { useLocation } from "wouter";

export function getSafeBackDestination(path: string): string {
  if (path === "/master/create-loan") return "/master/dashboard";
  if (path === "/master/profile") return "/master/dashboard";
  if (path.startsWith("/master/loan/")) return "/master/dashboard";
  if (path === "/borrower/login") return "/";
  if (path.startsWith("/invite/")) return "/";
  if (path === "/support") return "/";
  return "/";
}

export function SafeBackButton({ path }: { path: string }) {
  const [, setLocation] = useLocation();

  return (
    <button
      type="button"
      aria-label="Назад"
      onClick={() => setLocation(getSafeBackDestination(path))}
      className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
    >
      <ChevronLeft className="h-6 w-6" />
    </button>
  );
}
