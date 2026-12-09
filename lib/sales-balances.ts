export type SaleBalanceSummary = {
  transno: string;
  custno: string;
  balance: number | null;
};

export type CustomerBalanceSummary = {
  custno: string;
  balance: number | null;
};

export function parseSaleBalanceSummaries(
  value: unknown,
): SaleBalanceSummary[] {
  return getRows(value, "transaction").map((row) => ({
    transno: getString(row, "transno"),
    custno: getString(row, "custno"),
    balance: getNullableNumber(row, "balance"),
  }));
}

export function parseCustomerBalanceSummaries(
  value: unknown,
): CustomerBalanceSummary[] {
  return getRows(value, "customer").map((row) => ({
    custno: getString(row, "custno"),
    balance: getNullableNumber(row, "balance"),
  }));
}

export function formatBalance(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function getRows(value: unknown, label: string): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error(`Unexpected ${label} balance response.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== "string") {
    throw new Error(`Unexpected balance field: ${key}.`);
  }
  return value;
}

function getNullableNumber(
  row: Record<string, unknown>,
  key: string,
): number | null {
  const value = row[key];
  if (value === null) return null;

  const numberValue =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(numberValue)) {
    throw new Error(`Unexpected balance field: ${key}.`);
  }
  return numberValue;
}
