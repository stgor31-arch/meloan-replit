import React from "react";
import { Bell, CircleHelp, UserRound } from "lucide-react";
import { Link } from "wouter";
import { MobileLayout } from "@/components/layout";
export default function MasterSettings() { return <MobileLayout title="Настройки"><div className="space-y-4"><h2 className="text-2xl font-bold">Настройки</h2><Link href="/master/profile" className="flex items-center gap-3 rounded-2xl border bg-white p-4"><UserRound className="h-5 w-5 text-primary" /><span>Профиль кредитора</span></Link><Link href="/notifications" className="flex items-center gap-3 rounded-2xl border bg-white p-4"><Bell className="h-5 w-5 text-primary" /><span>Уведомления</span></Link><Link href="/support" className="flex items-center gap-3 rounded-2xl border bg-white p-4"><CircleHelp className="h-5 w-5 text-primary" /><span>Помощь и поддержка</span></Link></div></MobileLayout>; }
