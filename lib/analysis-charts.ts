import {
  AnalysisCharts,
  AnalysisIncomePoint,
  AnalysisMonthFigures,
  AnalysisPeriod,
} from "../types";

// Gráficos da página "Análise do Mês": montados pelo app a partir da mesma coleta entregue ao Claude,
// para nenhum valor desenhado depender do texto. Dado ausente vira null ou lista vazia.

type Json = Record<string, unknown>;

const obj = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(obj) : []);
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const isPeriod = (item: Json, { year, month }: AnalysisPeriod) => item.year === year && item.month === month;

function monthFigures(collected: Json, period: AnalysisPeriod): AnalysisMonthFigures {
  const pace = obj(obj(collected.ritmo).pace);
  const row = list(obj(collected.performance).monthlySeries).find((item) => isPeriod(item, period)) ?? {};
  const inProgress = pace.isCurrentMonth === true;
  const income = num(pace.realized);
  const days = num(pace.elapsedBusinessDays);
  return {
    ...period,
    inProgress,
    asOfDate: text(pace.asOfDate) || null,
    income,
    projectedIncome: inProgress ? num(pace.projected) : null,
    incomePerBusinessDay: income !== null && days ? income / days : null,
    returnPercent: num(row.returnPercent),
    cdiPercent: num(row.cdiPercent),
    // Com o mês em andamento, o CDI publicado pode ter um dia a mais que a renda lançada.
    percentOfCdi: inProgress ? null : num(row.percentOfCdi),
    netContributions: num(row.netContributions),
    closingBalance: num(row.closingBalance),
    incomeByInvestment: list(pace.investments)
      .map((item) => ({
        id: text(item.investmentId),
        label: text(item.label),
        income: num(item.realized) ?? 0,
        projectedIncome: inProgress ? num(item.projected) : null,
      }))
      .filter((item) => item.income > 0),
  };
}

function incomeHistory(collected: Json[], months: AnalysisMonthFigures[]): AnalysisIncomePoint[] {
  const points = new Map<number, AnalysisIncomePoint>();
  const key = (p: AnalysisPeriod) => p.year * 12 + p.month;
  for (const item of list(obj(obj(collected[0]?.ritmo).pace).closedMonths)) {
    const year = num(item.year);
    const month = num(item.month);
    const income = num(item.total);
    if (year === null || month === null || income === null) continue;
    points.set(key({ year, month }), { year, month, income, projectedIncome: null, selected: false });
  }
  for (const { year, month, income, projectedIncome } of months) {
    if (income === null) continue;
    // O mês de comparação só entra se couber na mesma sequência de meses.
    if (year !== months[0].year || month !== months[0].month) {
      if (!points.has(key({ year, month }))) continue;
    }
    points.set(key({ year, month }), { year, month, income, projectedIncome, selected: true });
  }
  return Array.from(points.entries())
    .sort(([a], [b]) => a - b)
    .map(([, point]) => point);
}

/** Saldo de cada investimento no fim do mês analisado; vazio quando a coleta não cobre aquele mês. */
function balancesAt(collected: Json, period: AnalysisPeriod) {
  const goals = obj(collected.metas);
  const investments = list(obj(collected.performance).investments);
  const history =
    goals.year === period.year
      ? obj(list(goals.balanceHistory).find((item) => item.month === period.month)?.byInvestment)
      : null;
  // Em anos anteriores, o saldo por investimento vem só para o fim do ano.
  if (!history && period.month !== 12) return [];
  return investments
    .map((item) => ({
      id: text(item.investmentId),
      label: text(item.label),
      institution: text(item.institution),
      balance: num(history ? history[text(item.investmentId)] : item.balance) ?? 0,
    }))
    .filter((item) => item.balance > 0)
    .sort((a, b) => b.balance - a.balance);
}

function goalsOf(collected: Json, period: AnalysisPeriod): AnalysisCharts["goals"] {
  const goals = obj(collected.metas);
  if (goals.year !== period.year) return [];
  const result: AnalysisCharts["goals"] = [];
  const add = (label: string, target: unknown, current: unknown, projected: unknown) => {
    const targetValue = num(target);
    const currentValue = num(current);
    if (!targetValue || targetValue <= 0 || currentValue === null) return;
    result.push({ label, target: targetValue, current: currentValue, projected: num(projected) });
  };
  const month = obj(list(goals.monthlyHistory).find((item) => item.month === period.month));
  add("Renda do mês", month.target, month.realized, month.projected);
  // As metas do ano são sempre do momento da coleta: só valem para o mês corrente.
  if (goals.month === period.month) {
    const annual = obj(goals.annual);
    const income = obj(goals.annualIncome);
    add("Patrimônio no fim do ano", annual.target, annual.balance, null);
    if (income.source === "monthly_goals") {
      const projected = num(income.annualProjection);
      const pending = (num(month.projected) ?? num(month.realized) ?? 0) - (num(month.realized) ?? 0);
      const counted = num(month.target) !== null ? pending : 0;
      add("Renda do ano (meses com meta)", income.annualIncomeTarget, projected === null ? null : projected - counted, projected);
    }
  }
  return result;
}

/**
 * Monta os gráficos do mês analisado (e do mês de comparação, se houver).
 * `collected` segue a ordem dos períodos; `scenarios` é a saída do script de cenários.
 */
export function buildAnalysisCharts(
  collected: unknown[],
  period: AnalysisPeriod,
  compareWith: AnalysisPeriod | null,
  scenarios: unknown = null,
): AnalysisCharts {
  const data = collected.map(obj);
  const main = data[0] ?? {};
  const months = (compareWith ? [period, compareWith] : [period]).map((p, i) => monthFigures(data[i] ?? {}, p));
  const performance = obj(main.performance);
  const kpis = obj(performance.kpis);

  const balances = compareWith ? [] : balancesAt(main, period);
  const total = balances.reduce((sum, item) => sum + item.balance, 0);
  const limit = num(list(performance.institutions)[0]?.fgcLimit);
  const institutions = new Map<string, number>();
  for (const item of balances) {
    if (item.institution) institutions.set(item.institution, (institutions.get(item.institution) ?? 0) + item.balance);
  }

  return {
    months,
    incomeHistory: incomeHistory(data, months),
    accumulated: compareWith
      ? []
      : list(performance.monthlySeries).flatMap((item) => {
          const month = num(item.month);
          const portfolio = num(item.accumulatedReturnPercent);
          const cdi = num(item.accumulatedCdiPercent);
          if (month === null || month > period.month || portfolio === null || cdi === null) return [];
          return [{ month, portfolio, cdi, ipca: num(item.accumulatedIpcaPercent) }];
        }),
    allocation: balances.map(({ id, label, balance }) => ({ id, label, balance, sharePercent: (balance / total) * 100 })),
    cdiByInvestment: {
      throughMonth: num(kpis.closedThroughMonth),
      items: compareWith
        ? []
        : list(performance.investments).flatMap((item) => {
            const obtained = num(item.percentOfCdi);
            return obtained === null || !num(item.returnMonths)
              ? []
              : [{ id: text(item.investmentId), label: text(item.label), obtained, contracted: num(item.contractedCdiPercent) }];
          }),
    },
    goals: compareWith ? [] : goalsOf(main, period),
    fgc:
      limit === null || limit <= 0
        ? []
        : Array.from(institutions.entries())
            .map(([institution, balance]) => ({ institution, balance, limit, usagePercent: (balance / limit) * 100 }))
            .sort((a, b) => b.balance - a.balance),
    scenarios: compareWith
      ? []
      : list(obj(scenarios).cenarios).flatMap((item) => {
          const monthlyAverage = num(item.media_mensal);
          const finalBalance = num(item.patrimonio_final);
          return monthlyAverage === null || finalBalance === null
            ? []
            : [
                {
                  label: text(item.cenario),
                  finalSelic: num(item.selic_final),
                  monthlyAverage,
                  finalBalance,
                  realGainPercent: num(item.ganho_real_apos_ir_pct),
                },
              ];
        }),
  };
}
