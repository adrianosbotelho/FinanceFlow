import { describe, expect, it } from "vitest";
import { buildBalanceContexts } from "@/lib/finance/balance-history";
import {
  annualizeMonthlyRate,
  averageMonthlyRatePercent,
  buildWealthHistory,
  buildWealthPace,
  findWealthMilestones,
  monthlyRateFromAnnual,
  pickMilestoneStep,
  projectWealth,
} from "@/lib/finance/wealth-projection";

// Valores fictícios.
describe("wealth-projection", () => {
  it("média geométrica das rentabilidades mensais", () => {
    expect(averageMonthlyRatePercent([1, 1, 1])).toBeCloseTo(1, 10);
    expect(averageMonthlyRatePercent([10, -10])).toBeCloseTo((Math.sqrt(1.1 * 0.9) - 1) * 100, 10);
    expect(averageMonthlyRatePercent([null, 2, undefined])).toBeCloseTo(2, 10);
    expect(averageMonthlyRatePercent([])).toBeNull();
  });

  it("converte taxa mensal e anual", () => {
    expect(annualizeMonthlyRate(1)).toBeCloseTo((1.01 ** 12 - 1) * 100, 10);
    expect(monthlyRateFromAnnual(annualizeMonthlyRate(0.9))).toBeCloseTo(0.9, 10);
  });

  it("projeta até dezembro do último ano, com renda reinvestida e aporte no fim do mês", () => {
    const result = projectWealth({
      startBalance: 1000,
      startYear: 2030,
      startMonth: 11,
      monthlyContribution: 100,
      monthlyRatePercent: 1,
      horizonYears: 1,
    });
    // Dez/2030 + 12 meses de 2031.
    expect(result.months).toHaveLength(13);
    expect(result.months[0]).toMatchObject({ year: 2030, month: 12, contributedTotal: 100 });
    expect(result.months[0].balance).toBeCloseTo(1000 * 1.01 + 100, 10);
    expect(result.months[1].balance).toBeCloseTo((1000 * 1.01 + 100) * 1.01 + 100, 10);
    expect(result.months[12]).toMatchObject({ year: 2031, month: 12 });
    expect(result.contributedTotal).toBe(1300);
    expect(result.finalBalance).toBeCloseTo(1000 + result.contributedTotal + result.incomeTotal, 8);
  });

  it("resumo por ano soma aportes e rendimentos do ano", () => {
    const result = projectWealth({
      startBalance: 500,
      startYear: 2030,
      startMonth: 6,
      monthlyContribution: 50,
      monthlyRatePercent: 0.5,
      horizonYears: 2,
    });
    expect(result.years.map((y) => y.year)).toEqual([2030, 2031, 2032]);
    expect(result.years[0].contributionsInYear).toBe(300);
    expect(result.years[1].contributionsInYear).toBe(600);
    const income = result.years.reduce((acc, y) => acc + y.incomeInYear, 0);
    expect(income).toBeCloseTo(result.incomeTotal, 8);
    expect(result.years[2].balance).toBeCloseTo(result.finalBalance, 8);
  });

  it("sem rentabilidade nem aporte, o saldo fica parado", () => {
    const result = projectWealth({
      startBalance: 800,
      startYear: 2030,
      startMonth: 12,
      monthlyContribution: 0,
      monthlyRatePercent: 0,
      horizonYears: 1,
    });
    expect(result.months).toHaveLength(12);
    expect(result.finalBalance).toBe(800);
  });
});

describe("wealth-projection: mudanças de faixa", () => {
  it("marca o primeiro mês em que cada faixa é alcançada", () => {
    const months = [
      { year: 2030, month: 12, balance: 380 },
      { year: 2031, month: 1, balance: 410 },
      { year: 2031, month: 2, balance: 450 },
      { year: 2031, month: 3, balance: 620 }, // salta duas faixas no mesmo mês
    ];
    expect(findWealthMilestones(350, months, 100)).toEqual([
      { threshold: 400, year: 2031, month: 1, monthsAhead: 2 },
      { threshold: 500, year: 2031, month: 3, monthsAhead: 4 },
      { threshold: 600, year: 2031, month: 3, monthsAhead: 4 },
    ]);
  });

  it("saldo exatamente na faixa não conta como mudança; sem degrau válido, nada", () => {
    expect(findWealthMilestones(400, [{ year: 2031, month: 1, balance: 450 }], 100)).toEqual([]);
    expect(findWealthMilestones(100, [{ year: 2031, month: 1, balance: 900 }], 0)).toEqual([]);
  });

  it("degrau cresce quando há faixas demais", () => {
    expect(pickMilestoneStep(120_000, 900_000)).toBe(100_000);
    expect(pickMilestoneStep(120_000, 2_000_000)).toBe(250_000);
    expect(pickMilestoneStep(120_000, 5_000_000)).toBe(500_000);
  });
});

// Ritmo e histórico (saldos reconstruídos com lib/balance-history.ts).

describe("wealth-projection: ritmo e histórico", () => {
  // Um CDB fictício: saldo atual 2.250; renda de 10 em jan, 20 em fev, 20 em mar (em andamento);
  // aportes de 1.000 em fev; resgate de 200 em jan.
  const contexts = buildBalanceContexts(
    [{ id: "a", type: "CDB", institution: "banco", name: "CDB A", amount_invested: 2250 }],
    [
      { investment_id: "a", year: 2030, month: 1, income_value: 10 },
      { investment_id: "a", year: 2030, month: 2, income_value: 20 },
      { investment_id: "a", year: 2030, month: 3, income_value: 20 },
    ],
    [
      { investment_id: "a", year: 2030, month: 2, type: "APORTE", amount: 1000 },
      { investment_id: "a", year: 2030, month: 1, type: "RESGATE", amount: 200 },
    ],
  );
  const cashEvents = [
    { year: 2030, month: 2, type: "APORTE", amount: 1000 },
    { year: 2030, month: 1, type: "RESGATE", amount: "200" },
    { year: 2030, month: 3, type: "APORTE", amount: 999 }, // mês em andamento: fora do ritmo
  ];

  it("ritmo usa só os meses fechados do ano", () => {
    const pace = buildWealthPace({ contexts, cashEvents, year: 2030, month: 3 });
    expect(pace).toMatchObject({
      basis: "year",
      referenceMonths: 2,
      yearMonthlyContribution: 400,
      monthlyIncome: 15,
      contributionMonths: 3,
    });
    // Últimos 3 meses fechados (dez/2029, jan e fev/2030): (−200 + 1.000) ÷ 3.
    expect(pace.monthlyContribution).toBeCloseTo(800 / 3, 8);
    // Jan é o mês de estreia (fora); fev: 20 ÷ (saldo fim de jan + ½ aporte).
    const janClose = 2250 - 1000 - 20 - 20; // saldo atual − fluxos e rendas posteriores a jan
    expect(pace.monthlyRatePercent).toBeCloseTo((20 / (janClose + 500)) * 100, 8);
  });

  it("em janeiro, usa os 12 meses fechados anteriores", () => {
    const pace = buildWealthPace({ contexts, cashEvents, year: 2031, month: 1 });
    expect(pace).toMatchObject({ basis: "last12", referenceMonths: 12 });
    expect(pace.yearMonthlyContribution).toBeCloseTo((1000 - 200 + 999) / 12, 8);
    // Últimos 3 meses fechados: out, nov e dez/2030 (sem eventos).
    expect(pace.monthlyContribution).toBe(0);
  });

  it("aporte padrão = média dos 3 últimos meses fechados, mesmo com aportes extras antes", () => {
    const events = [
      { year: 2030, month: 6, type: "APORTE", amount: 10000 }, // extra, fora da janela
      { year: 2030, month: 8, type: "APORTE", amount: 6500 },
      { year: 2030, month: 9, type: "APORTE", amount: 2600 },
      { year: 2030, month: 10, type: "APORTE", amount: 2000 },
      { year: 2030, month: 11, type: "APORTE", amount: 2000 }, // mês corrente, fora
    ];
    const pace = buildWealthPace({ contexts, cashEvents: events, year: 2030, month: 11 });
    expect(pace.monthlyContribution).toBeCloseTo((6500 + 2600 + 2000) / 3, 8);
    expect(pace.yearMonthlyContribution).toBeCloseTo((10000 + 6500 + 2600 + 2000) / 10, 8);
  });

  it("histórico: meses passados reconstruídos e o mês corrente com o saldo atual", () => {
    const history = buildWealthHistory(contexts, 2030, 3, 4);
    expect(history.map((p) => [p.year, p.month])).toEqual([
      [2029, 12],
      [2030, 1],
      [2030, 2],
      [2030, 3],
    ]);
    expect(history[0].balance).toBe(0); // antes da estreia
    expect(history[2].balance).toBe(2250 - 20);
    expect(history[3]).toMatchObject({ balance: 2250, inProgress: true });
  });
});
