// @vitest-environment jsdom

import React from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithQueryClient } from "./render";

describe("renderWithQueryClient", () => {
  it("renders a React element with a QueryClient provider", () => {
    renderWithQueryClient(<div>Meloan test UI</div>);

    expect(screen.getByText("Meloan test UI")).toBeInTheDocument();
  });
});
