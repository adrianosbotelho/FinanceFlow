import { describe, expect, it } from "vitest";
import { isLocalHost } from "../lib/local-request";
import {
  analysisTitle,
  buildAnalysisId,
  buildAnalysisPrompt,
  buildClaudeArgs,
  buildScenarioArgs,
  interpretClaudeOutput,
  isAnalysisId,
  parseAnalysisRequest,
  wasGeneratedMidMonth,
} from "../lib/monthly-analysis";

const now = new Date(2026, 4, 15); // 15/05/2026
const may = { year: 2026, month: 5 };
const april = { year: 2026, month: 4 };

describe("parseAnalysisRequest", () => {
  it("aceita um mês, com ou sem comparação", () => {
    expect(parseAnalysisRequest({ period: may }, now)).toEqual({ ok: true, period: may, compareWith: null });
    expect(parseAnalysisRequest({ period: may, compareWith: april }, now)).toEqual({ ok: true, period: may, compareWith: april });
  });

  it("recusa período ausente, inválido, futuro ou repetido", () => {
    for (const body of [
      null,
      {},
      { period: { year: "2026", month: 5 } },
      { period: { year: 2026, month: 13 } },
      { period: { year: 2026, month: 6 } },
      { period: may, compareWith: { year: 2027, month: 1 } },
      { period: may, compareWith: { year: 2026 } },
      { period: may, compareWith: may },
    ]) {
      expect(parseAnalysisRequest(body, now).ok).toBe(false);
    }
  });

  it("não repassa campos extras", () => {
    const parsed = parseAnalysisRequest({ period: { ...may, extra: "x" }, prompt: "outro pedido" }, now);
    expect(parsed).toEqual({ ok: true, period: may, compareWith: null });
  });
});

describe("identificação", () => {
  it("gera ids aceitos como nome de arquivo", () => {
    expect(buildAnalysisId(may, null)).toBe("2026-05");
    expect(buildAnalysisId(may, april)).toBe("2026-05_2026-04");
    expect(isAnalysisId("2026-05")).toBe(true);
    expect(isAnalysisId("2026-05_2026-04")).toBe(true);
  });

  it("recusa ids fora do formato", () => {
    for (const id of ["../2026-05", "2026-13", "2026-05.json", "", "2026-05_", "2026-05\n"]) {
      expect(isAnalysisId(id)).toBe(false);
    }
  });

  it("monta títulos e sinaliza mês em andamento", () => {
    expect(analysisTitle({ period: may, compareWith: april })).toBe("Maio de 2026 × abril de 2026");
    const at = (d: Date) => ({ period: april, compareWith: null, generatedAt: d.toISOString() });
    expect(wasGeneratedMidMonth(at(new Date(2026, 3, 30, 12)))).toBe(true);
    expect(wasGeneratedMidMonth(at(new Date(2026, 4, 1, 12)))).toBe(false);
  });
});

describe("chamada ao Claude Code", () => {
  it("escreve o pedido para a skill", () => {
    expect(buildAnalysisPrompt(may, null)).toContain("/analise-mensal Faça a análise de maio de 2026");
    expect(buildAnalysisPrompt(may, april)).toContain("/analise-mensal Compare maio de 2026 com abril de 2026");
  });

  it("não libera nenhuma ferramenta", () => {
    const args = buildClaudeArgs("pedido");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).not.toContain("--allowedTools");
    expect(args[args.indexOf("--permission-mode") + 1]).toBe("dontAsk");
  });

  it("monta os cenários com os dados da coleta", () => {
    const collected = {
      mercado: { selicAnnual: 12 },
      performance: {
        netIncomeDiscountPercent: 15,
        investments: [
          { balance: 3000, contractedCdiPercent: 100 },
          { balance: 1000, contractedCdiPercent: 120 },
          { balance: 0, contractedCdiPercent: 200 },
        ],
      },
      projecao_patrimonio: { currentBalance: 4000, pace: { monthlyContribution: -50 } },
      focus: { "Selic 2027": { mediana: 11 }, "IPCA 2027": { mediana: 4 }, "Selic 2026": { mediana: 12 } },
    };
    expect(buildScenarioArgs(collected, now)).toEqual([
      "--saldo=4000", "--aporte=-50", "--selic=12", "--selic-fim=11", "--ipca=4", "--pct-cdi=105.0000", "--ir=15",
    ]);
    expect(buildScenarioArgs({ ...collected, focus: {} }, now)).toBeNull();
    expect(buildScenarioArgs(null, now)).toBeNull();
  });

  it("lê o relatório e traduz as falhas", () => {
    expect(interpretClaudeOutput(JSON.stringify({ is_error: false, result: "# Renda R$ 10,00\n" }))).toEqual({
      ok: true,
      markdown: "# Renda R$ 10,00",
    });
    const failure = (result: string) => {
      const outcome = interpretClaudeOutput(JSON.stringify({ is_error: true, result }));
      return outcome.ok ? "" : outcome.error;
    };
    expect(failure("API Error: User OAuth refresh failed (HTTP 400)")).toContain("claude auth login");
    expect(failure("You've hit your session limit")).toContain("limite de uso");
    expect(failure("algo inesperado")).toContain("não conseguiu gerar");
    expect(interpretClaudeOutput(JSON.stringify({ is_error: false, result: "Não foi possível coletar os dados." })).ok).toBe(false);
    expect(interpretClaudeOutput("").ok).toBe(false);
    expect(interpretClaudeOutput(JSON.stringify({ is_error: false, result: " " })).ok).toBe(false);
  });
});

describe("isLocalHost", () => {
  it("aceita só endereços do próprio computador", () => {
    expect(["localhost:3000", "127.0.0.1:3001", "[::1]:3000", "localhost"].every(isLocalHost)).toBe(true);
    expect([null, "exemplo.com", "localhost.exemplo.com", "192.168.0.10:3000"].some(isLocalHost)).toBe(false);
  });
});
