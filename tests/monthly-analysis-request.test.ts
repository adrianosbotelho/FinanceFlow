import { describe, expect, it } from "vitest";
import { buildMonthlyAnalysisRequest, resolveAnalysisPeriod } from "../lib/monthly-analysis-request";

const now = new Date(2026, 4, 15); // 15/05/2026

describe("resolveAnalysisPeriod", () => {
  it("usa o mês e o ano selecionados", () => {
    expect(resolveAnalysisPeriod("2025", "11", now)).toEqual({ year: 2025, month: 11 });
    expect(resolveAnalysisPeriod("2026", "3", now)).toEqual({ year: 2026, month: 3 });
  });

  it("sem seleção, usa o mês e o ano atuais", () => {
    expect(resolveAnalysisPeriod(null, null, now)).toEqual({ year: 2026, month: 5 });
    expect(resolveAnalysisPeriod("2025", null, now)).toEqual({ year: 2025, month: 5 });
  });

  it("ignora valores inválidos", () => {
    expect(resolveAnalysisPeriod("abc", "13", now)).toEqual({ year: 2026, month: 5 });
    expect(resolveAnalysisPeriod("1999", "0", now)).toEqual({ year: 2026, month: 5 });
    expect(resolveAnalysisPeriod("2027", "2.5", now)).toEqual({ year: 2026, month: 5 });
  });

  it("não passa do mês atual no ano corrente", () => {
    expect(resolveAnalysisPeriod("2026", "9", now)).toEqual({ year: 2026, month: 5 });
  });
});

describe("buildMonthlyAnalysisRequest", () => {
  it("monta o pedido só com o mês por extenso e o ano", () => {
    expect(buildMonthlyAnalysisRequest({ year: 2026, month: 12 })).toBe(
      "/analise-mensal Faça a análise de dezembro de 2026.",
    );
    expect(buildMonthlyAnalysisRequest({ year: 2025, month: 3 })).toBe(
      "/analise-mensal Faça a análise de março de 2025.",
    );
  });
});
