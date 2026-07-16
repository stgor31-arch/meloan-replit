// @vitest-environment jsdom

import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import { ProfileWizard } from "./profile/profile-wizard";

const COMPLETE_PROFILE = {
  name: "Иванов Иван Иванович",
  phone: "+7 999 000-00-00",
  birthDate: "1990-01-01",
  passport: "45 00 123456",
  address: "Москва",
  paymentMethod: "sbp",
  sbpPhone: "+7 999 000-00-00",
  bankDetails: "",
  paymentComment: "",
};

describe("ProfileWizard", () => {
  it("guides the lender through three explicit sections", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderWithQueryClient(
      <ProfileWizard initialData={COMPLETE_PROFILE} onSave={onSave} />,
    );

    expect(
      screen.getByRole("heading", { name: "Основные данные" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Данные и безопасность" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Сохранить и продолжить" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Данные для документов" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/эти данные нужны для формирования документов займа/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Сохранить и продолжить" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Реквизиты возврата" }),
    ).toBeInTheDocument();
  });

  it("saves each section independently", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderWithQueryClient(
      <ProfileWizard initialData={COMPLETE_PROFILE} onSave={onSave} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Сохранить и продолжить" }),
    );

    expect(onSave).toHaveBeenCalledWith(
      "basic",
      expect.objectContaining({
        name: "Иванов Иван Иванович",
        phone: "+7 999 000-00-00",
      }),
    );
  });
});
