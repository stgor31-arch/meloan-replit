// @vitest-environment jsdom

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InvitationTermsStep } from "./terms";
import { InvitationDocumentsStep } from "./documents";
import { InvitationConfirmationStep } from "./confirmation";

describe("borrower invitation steps", () => {
  it("shows exact terms before continuing", () => {
    render(
      <InvitationTermsStep
        loan={{ amount: 100_000, ratePercent: "20", termMonths: 12, totalRepayment: 111_156 }}
        onContinue={vi.fn()}
        onRequestChange={vi.fn()}
        onReject={vi.fn()}
      />,
    );
    expect(screen.getByText("100 000 ₽")).toBeInTheDocument();
    expect(screen.getByText("111 156 ₽")).toBeInTheDocument();
  });

  it("requires every published document before confirmation", () => {
    const onChange = vi.fn();
    render(
      <InvitationDocumentsStep
        documents={[{ id: "doc-1", title: "Условия", version: "1.0", content: "Полный текст условий займа" }]}
        acceptedIds={[]}
        onAcceptedIdsChange={onChange}
        onBack={vi.fn()}
        onContinue={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Подтверждение" })).toBeDisabled();
    expect(screen.getByText("Полный текст условий займа")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(["doc-1"]);
  });

  it("explains that accepting terms does not activate the loan", () => {
    render(
      <InvitationConfirmationStep
        borrowerName="Иван Иванов"
        isPending={false}
        onBack={vi.fn()}
        onAccept={vi.fn()}
      />,
    );
    expect(screen.getByText(/Займ ещё не станет активным/)).toBeInTheDocument();
  });
});
