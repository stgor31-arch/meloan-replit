import React, { useState } from "react";
import { Download, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SecurityPanel() {
  const [message, setMessage] = useState("");

  const logoutAll = async () => {
    const response = await fetch("/api/account/logout-all", {
      method: "POST",
      credentials: "include",
    });
    if (!response.ok) {
      setMessage("Не удалось завершить сессии. Попробуйте ещё раз.");
      return;
    }
    window.location.assign("/");
  };

  const requestDeletion = async () => {
    const response = await fetch("/api/account/delete-request", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "" }),
    });
    setMessage(
      response.ok
        ? "Запрос принят. Поддержка проверит обязательные сроки хранения."
        : "Не удалось отправить запрос. Обратитесь в поддержку.",
    );
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <h2 className="text-lg font-semibold text-slate-950">
        Данные и безопасность
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        Управляйте копией данных и активными сессиями. Удаление существующих
        сделок не выполняется автоматически.
      </p>
      <div className="mt-4 grid gap-2">
        <Button variant="outline" className="min-h-11 justify-start" asChild>
          <a href="/api/account/export" download>
            <Download className="mr-2 h-4 w-4" />
            Скачать мои данные
          </a>
        </Button>
        <Button
          variant="outline"
          className="min-h-11 justify-start"
          onClick={() => void logoutAll()}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Выйти со всех устройств
        </Button>
        <Button
          variant="ghost"
          className="min-h-11 justify-start text-red-700"
          onClick={() => void requestDeletion()}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Запросить удаление аккаунта
        </Button>
      </div>
      {message ? (
        <p role="status" className="mt-3 text-sm leading-6 text-slate-600">
          {message}
        </p>
      ) : null}
    </section>
  );
}
