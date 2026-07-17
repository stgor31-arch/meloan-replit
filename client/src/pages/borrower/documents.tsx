import React from "react";
import { FileText } from "lucide-react";
import { Link } from "wouter";
import { MobileLayout } from "@/components/layout";
export default function BorrowerDocuments() { return <MobileLayout title="Документы"><div className="space-y-4"><h2 className="text-2xl font-bold">Документы займа</h2><p className="text-sm text-slate-500">Подтверждённые редакции сохраняются вместе с условиями займа.</p><Link href="/legal/terms" className="flex items-center gap-3 rounded-2xl border bg-white p-4"><FileText className="h-5 w-5 text-primary" />Условия использования</Link><Link href="/legal/privacy" className="flex items-center gap-3 rounded-2xl border bg-white p-4"><FileText className="h-5 w-5 text-primary" />Политика конфиденциальности</Link></div></MobileLayout>; }
