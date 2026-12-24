import { describe, expect, it } from "vitest";
import { buildAnalysisCharts } from "../lib/analysis-charts";

// Valores fictícios.
const may = { year: 2026, month: 5 };
const april = { year: 2026, month: 4 };

function collect(month: number, inProgress: boolean) {
  return {
    performance: {
      kpis: { closedThroughMonth: 4 },
      monthlySeries: [
        { year: 2026, month: 3, returnPercent: 1, cdiPercent: 1, percentOfCdi: 100, accumulatedReturnPercent: 3, accumulatedCdiPercent: 3, accumulatedIpcaPercent: 1 },
        { year: 2026, month: 4, returnPercent: 1, cdiPercent: 1, percentOfCdi: 100, netContributions: 0, closingBalance: 3000, accumulatedReturnPercent: 4, accumulatedCdiPercent: 4, accumulatedIpcaPercent: null },
        { year: 2026, month: 5, returnPercent: 0.5, cdiPercent: 0.6, percentOfCdi: 83, netContributions: 500, closingBalance: 4000, accumulatedReturnPercent: null, accumulatedCdiPercent: null },
      ],
      investments: [
        { investmentId: "a", label: "CDB Alfa", institution: "Banco Alfa", balance: 1000, percentOfCdi: 99, contractedCdiPercent: 100, returnMonths: 4 },
        { investmentId: "b", label: "CDB Beta", institution: "Banco Beta", balance: 3000, percentOfCdi: 110, contractedCdiPercent: null, returnMonths: 4 },
        { investmentId: "c", label: "CDB Novo", institution: "Banco Beta", balance: 0, percentOfCdi: null, returnMonths: 0 },
      ],
      institutions: [{ fgcLimit: 250000 }],
    },
    ritmo: {
      pace: {
        isCurrentMonth: inProgress,
        asOfDate: "2026-05-14",
        elapsedBusinessDays: 10,
        realized: month * 10,
        projected: 100,
        closedMonths: [
          { year: 2026, month: 3, total: 30 },
          ...(month === 5 ? [{ year: 2026, month: 4, total: 40 }] : []),
        ],
        investments: [
          { investmentId: "a", label: "CDB Alfa", realized: 20, projected: 40 },
          { investmentId: "c", label: "CDB Novo", realized: 0, projected: 0 },
        ],
      },
    },
    metas: {
      year: 2026,
      month: 5,
      balanceHistory: [
        { month: 4, byInvestment: { a: 900, b: 2100 } },
        { month: 5, byInvestment: { a: 1000, b: 3000 } },
      ],
      monthlyHistory: [
        { month: 4, target: 45, realized: 40, projected: null },
        { month: 5, target: 90, realized: 50, projected: 100 },
      ],
      annual: { target: 8000, balance: 4000 },
      annualIncome: { annualIncomeTarget: 1000, annualProjection: 900, source: "monthly_goals" },
    },
  };
}

describe("buildAnalysisCharts", () => {
  it("monta os gráficos do mês em andamento", () => {
    const scenarios = { cenarios: [{ cenario: "Selic parada", selic_final: 12, media_mensal: 40, patrimonio_final: 5000, ganho_real_apos_ir_pct: 5 }] };
    const charts = buildAnalysisCharts([collect(5, true)], may, null, scenarios);
    expect(charts.months[0]).toMatchObject({ income: 50, projectedIncome: 100, incomePerBusinessDay: 5, closingBalance: 4000 });
    expect(charts.months[0].percentOfCdi).toBeNull();
    expect(charts.months[0].incomeByInvestment.map((i) => i.id)).toEqual(["a"]);
    expect(charts.incomeHistory.map((p) => [p.month, p.income, p.selected])).toEqual([[3, 30, false], [4, 40, false], [5, 50, true]]);
    expect(charts.accumulated.map((p) => p.month)).toEqual([3, 4]);
    expect(charts.allocation.map((i) => [i.id, i.sharePercent])).toEqual([["b", 75], ["a", 25]]);
    expect(charts.cdiByInvestment.items.map((i) => i.contracted)).toEqual([100, null]);
    expect(charts.goals).toEqual([
      { label: "Renda do mês", target: 90, current: 50, projected: 100 },
      { label: "Patrimônio no fim do ano", target: 8000, current: 4000, projected: null },
      { label: "Renda do ano (meses com meta)", target: 1000, current: 850, projected: 900 },
    ]);
    expect(charts.fgc[0]).toMatchObject({ institution: "Banco Beta", balance: 3000, usagePercent: 1.2 });
    expect(charts.scenarios).toHaveLength(1);
  });

  it("usa o saldo do próprio mês e omite as metas do ano em um mês passado", () => {
    const charts = buildAnalysisCharts([collect(4, false)], april, null);
    expect(charts.allocation.map((i) => i.balance)).toEqual([2100, 900]);
    expect(charts.goals.map((g) => g.label)).toEqual(["Renda do mês"]);
    expect(charts.months[0]).toMatchObject({ projectedIncome: null, percentOfCdi: 100 });
  });

  it("não usa saldos nem metas de outro ano", () => {
    const charts = buildAnalysisCharts([collect(5, false)], { year: 2025, month: 5 }, null);
    expect(charts.allocation).toEqual([]);
    expect(charts.fgc).toEqual([]);
    expect(charts.goals).toEqual([]);
  });

  it("na comparação, destaca os dois meses e deixa de fora o que não é comparado", () => {
    const charts = buildAnalysisCharts([collect(5, true), collect(4, false)], may, april);
    expect(charts.months.map((m) => m.month)).toEqual([5, 4]);
    expect(charts.incomeHistory.filter((p) => p.selected).map((p) => p.month)).toEqual([4, 5]);
    expect([charts.goals, charts.fgc, charts.scenarios, charts.allocation, charts.accumulated].every((l) => l.length === 0)).toBe(true);
  });

  it("aceita coleta incompleta", () => {
    const charts = buildAnalysisCharts([null], may, null);
    expect(charts.months[0].income).toBeNull();
    expect(charts.incomeHistory).toEqual([]);
  });
});
