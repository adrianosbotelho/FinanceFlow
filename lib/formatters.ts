export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

/** Valor compacto para eixos de gráfico: "R$ 350 mil", "R$ 1,2 mi". */
export function formatCurrencyCompactBRL(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value || 0);
}

export function formatPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "–";
  }
  // pt-BR: vírgula decimal.
  return `${value.toFixed(1).replace(".", ",")}%`;
}

export function formatPercentageDigits(value: number | null | undefined, digits: number): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "–";
  }
  return `${value.toFixed(digits).replace(".", ",")}%`;
}

export function monthLabel(month: number): string {
  const base = new Date(2024, month - 1, 1);
  return base.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase();
}

export function monthNameFull(month: number): string {
  const base = new Date(2024, month - 1, 1);
  return base.toLocaleDateString("pt-BR", { month: "long" });
}
