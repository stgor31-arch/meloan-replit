export function assertMinorUnits(value: number, field = "money"): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative safe integer`);
  }

  return value;
}

export function parseAnnualRatePercent(value: string): number {
  if (!/^\d+(?:\.\d{1,4})?$/.test(value)) {
    throw new Error("annualRatePercent must be a decimal with up to four places");
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    throw new Error("annualRatePercent must be between 0 and 100");
  }

  return parsed;
}
