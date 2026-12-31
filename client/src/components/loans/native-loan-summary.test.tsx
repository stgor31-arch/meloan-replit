// @vitest-environment jsdom
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe,it,expect } from "vitest";
import { NativeLoanSummary } from "./native-loan-summary";
describe("NativeLoanSummary",()=>{
 it("shows rate and remaining balance, without turning missing data into a zero-percent loan",()=>{
  const {rerender}=render(<NativeLoanSummary amount={120000} remainingAmount={90000} annualRate="17.5" termMonths={12}/>);
  expect(screen.getByText("17,5%")).toBeVisible();
  expect(screen.getByText(/годовых/)).toBeVisible();
  expect(screen.getByText(/90.*₽/)).toBeVisible();
  rerender(<NativeLoanSummary amount={120000} remainingAmount={90000} annualRate={undefined}/>);
  expect(screen.getByText("Не указана")).toBeVisible();
 });
});
