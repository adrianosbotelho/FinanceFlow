// Cópia fiel de lib/wealth-projection.ts do app desktop (os projetos são isolados). Mantenha as duas versões iguais;
// os testes em financeflow-web-mobile/tests/ espelham os do desktop.
// Evolução patrimonial: o ritmo (aporte líquido médio dos últimos 3 meses fechados e rentabilidade média
// mensal dos meses fechados do ano) e a projeção do patrimônio mês a mês, com renda reinvestida. Funções puras, usadas
// pela rota /api/investments/wealth-projection (ritmo) e pela tela de Investimentos (projeção).
import { BalanceContext, closingBalance, monthReturnPercent, ym } from "./balance-history";

export type WealthProjectionInput = {
  /** Patrimônio no ponto de partida (saldo atual). */
  startBalance: number;
  /** Mês de partida (o primeiro mês projetado é o seguinte). */
  startYear: number;
  startMonth: number;
  /** Aporte líquido por mês (aportes − resgates). */
  monthlyContribution: number;
  /** Rentabilidade por mês, em % (ex.: 0,9). */
  monthlyRatePercent: number;
  /** A projeção vai até dezembro de startYear + horizonYears. */
  horizonYears: number;
};

export type WealthProjectionMonth = {
  year: number;
  month: number;
  balance: number;
  /** Aportes somados desde o ponto de partida. */
  contributedTotal: number;
  /** Rendimentos somados desde o ponto de partida. */
  incomeTotal: number;
};

export type WealthProjectionYear = {
  year: number;
  /** Patrimônio no último mês projetado do ano. */
  balance: number;
  contributionsInYear: number;
  incomeInYear: number;
};

export type WealthProjection = {
  months: WealthProjectionMonth[];
  years: WealthProjectionYear[];
  finalBalance: number;
  contributedTotal: number;
  incomeTotal: number;
};

/** Média geométrica de rentabilidades mensais (%), ignorando meses sem valor. */
export function averageMonthlyRatePercent(percents: Array<number | null | undefined>): number | null {
  const valid = percents.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (valid.length === 0) return null;
  const growth = valid.reduce((acc, value) => acc * (1 + value / 100), 1);
  return (Math.pow(growth, 1 / valid.length) - 1) * 100;
}

/** Taxa anual equivalente a uma taxa mensal (%). */
export function annualizeMonthlyRate(monthlyRatePercent: number): number {
  return (Math.pow(1 + monthlyRatePercent / 100, 12) - 1) * 100;
}

/** Taxa mensal equivalente a uma taxa anual (%). */
export function monthlyRateFromAnnual(annualRatePercent: number): number {
  return (Math.pow(1 + annualRatePercent / 100, 1 / 12) - 1) * 100;
}

/**
 * Projeção mês a mês: o saldo de abertura rende a taxa do mês e o aporte entra no fim do mês
 * (começa a render no seguinte). Rendimentos são reinvestidos. Valores brutos (sem IR e sem inflação).
 */
export function projectWealth(input: WealthProjectionInput): WealthProjection {
  const rate = input.monthlyRatePercent / 100;
  const endYear = input.startYear + Math.max(0, Math.floor(input.horizonYears));
  const months: WealthProjectionMonth[] = [];
  const yearMap = new Map<number, WealthProjectionYear>();

  let balance = input.startBalance;
  let contributedTotal = 0;
  let incomeTotal = 0;
  let year = input.startYear;
  let month = input.startMonth;

  while (true) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (year > endYear) break;

    const income = balance * rate;
    balance += income + input.monthlyContribution;
    contributedTotal += input.monthlyContribution;
    incomeTotal += income;
    months.push({ year, month, balance, contributedTotal, incomeTotal });

    const summary = yearMap.get(year) ?? { year, balance, contributionsInYear: 0, incomeInYear: 0 };
    summary.balance = balance;
    summary.contributionsInYear += input.monthlyContribution;
    summary.incomeInYear += income;
    yearMap.set(year, summary);
  }

  return {
    months,
    years: Array.from(yearMap.values()),
    finalBalance: balance,
    contributedTotal,
    incomeTotal,
  };
}

// ---------------------------------------------------------------------------------------------
// Ritmo e histórico a partir dos saldos reconstruídos (lib/balance-history.ts).

export type WealthCashEvent = { year: number; month: number; type: string; amount: number | string | null };

/** Quantos meses fechados recentes formam o aporte padrão da projeção. */
export const WEALTH_CONTRIBUTION_MONTHS = 3;

export type WealthPace = {
  /** Aporte líquido médio por mês (aportes − resgates) nos últimos 3 meses fechados: padrão da projeção. */
  monthlyContribution: number;
  /** Meses usados no aporte padrão (os últimos fechados). */
  contributionMonths: number;
  /** Aporte líquido médio nos meses de referência do ano (informativo). */
  yearMonthlyContribution: number;
  /** Renda média por mês nos meses de referência (informativo). */
  monthlyIncome: number;
  /** Rentabilidade média mensal (média geométrica) nos meses de referência; null sem dados. */
  monthlyRatePercent: number | null;
  /** "year": meses fechados do ano; "last12": 12 meses fechados (em janeiro, sem mês fechado no ano). */
  basis: "year" | "last12";
  referenceMonths: number;
};

export type WealthHistoryPoint = { year: number; month: number; balance: number; inProgress: boolean };

function shiftYm(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Ritmo: aporte dos últimos 3 meses fechados; rentabilidade dos meses fechados do ano (ou dos 12 últimos, em janeiro). */
export function buildWealthPace(input: {
  contexts: BalanceContext[];
  cashEvents: WealthCashEvent[];
  year: number;
  /** Mês corrente (em andamento, fora do ritmo). */
  month: number;
}): WealthPace {
  const basis: WealthPace["basis"] = input.month > 1 ? "year" : "last12";
  const refs =
    basis === "year"
      ? Array.from({ length: input.month - 1 }, (_, i) => ({ year: input.year, month: i + 1 }))
      : Array.from({ length: 12 }, (_, i) => shiftYm(input.year, input.month, i - 12));
  const refKeys = new Set(refs.map((ref) => ym(ref.year, ref.month)));

  // Aporte padrão: os últimos meses fechados (o ritmo recente pesa menos os aportes extraordinários
  // de meses antigos do ano).
  const recentKeys = new Set(
    Array.from({ length: WEALTH_CONTRIBUTION_MONTHS }, (_, i) => {
      const ref = shiftYm(input.year, input.month, i - WEALTH_CONTRIBUTION_MONTHS);
      return ym(ref.year, ref.month);
    }),
  );
  let netContributions = 0;
  let recentNetContributions = 0;
  for (const event of input.cashEvents) {
    const key = ym(Number(event.year), Number(event.month));
    const type = String(event.type ?? "").toUpperCase();
    const signed = type === "APORTE" ? toNumber(event.amount) : type === "RESGATE" ? -toNumber(event.amount) : 0;
    if (refKeys.has(key)) netContributions += signed;
    if (recentKeys.has(key)) recentNetContributions += signed;
  }
  let income = 0;
  for (const ctx of input.contexts) {
    for (const key of Array.from(refKeys)) income += ctx.incomeByYm.get(key) ?? 0;
  }
  const count = refs.length;
  return {
    monthlyContribution: recentNetContributions / WEALTH_CONTRIBUTION_MONTHS,
    contributionMonths: WEALTH_CONTRIBUTION_MONTHS,
    yearMonthlyContribution: count > 0 ? netContributions / count : 0,
    monthlyIncome: count > 0 ? income / count : 0,
    monthlyRatePercent: averageMonthlyRatePercent(
      refs.map((ref) => monthReturnPercent(input.contexts, ym(ref.year, ref.month))),
    ),
    basis,
    referenceMonths: count,
  };
}

/** Patrimônio no fim de cada um dos últimos `months` meses; o mês corrente usa o saldo atual. */
export function buildWealthHistory(
  contexts: BalanceContext[],
  year: number,
  month: number,
  months = 12,
): WealthHistoryPoint[] {
  return Array.from({ length: months }, (_, i) => {
    const ref = shiftYm(year, month, i - (months - 1));
    const inProgress = ref.year === year && ref.month === month;
    const balance = inProgress
      ? contexts.reduce((acc, ctx) => acc + ctx.balanceNow, 0)
      : contexts.reduce((acc, ctx) => acc + closingBalance(ctx, ym(ref.year, ref.month)), 0);
    return { year: ref.year, month: ref.month, balance, inProgress };
  });
}
