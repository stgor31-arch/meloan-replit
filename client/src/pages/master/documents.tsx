import React from "react";
import { FileText } from "lucide-react";
import { Link } from "wouter";
import { MobileLayout } from "@/components/layout";

const documents = [["Условия использования", "/legal/terms"], ["Политика конфиденциальности", "/legal/privacy"], ["Согласие на обработку данных", "/legal/personal-data-consent"], ["Электронное взаимодействие", "/legal/electronic-interaction"]] as const;
export default function MasterDocuments() { return <MobileLayout title="Документы"><div className="space-y-4"><div><h2 className="text-2xl font-bold">Документы</h2><p className="text-sm text-slate-500">Актуальные редакции документов сервиса</p></div>{documents.map(([title, href]) => <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border bg-white p-4"><FileText className="h-5 w-5 text-primary" /><span className="font-medium">{title}</span></Link>)}</div></MobileLayout>; }
