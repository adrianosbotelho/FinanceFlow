import { AnalysisPeriod, MonthlyAnalysisSummary } from "../types";
import { monthNameFull } from "./formatters";

// Regras puras da página "Análise do Mês": pedido, identificação e leitura da resposta do Claude Code.

export const ANALYSIS_SKILL_NAME = "analise-mensal";
const MIN_YEAR = 2000;

function isFuture(period: AnalysisPeriod, now: Date): boolean {
  return period.year * 12 + period.month > now.getFullYear() * 12 + now.getMonth() + 1;
}

function readPeriod(value: unknown): AnalysisPeriod | null {
  if (!value || typeof value !== "object") return null;
  const { year, month } = value as { year?: unknown; month?: unknown };
  if (typeof year !== "number" || typeof month !== "number") return null;
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (year < MIN_YEAR || year > 9999 || month < 1 || month > 12) return null;
  return { year, month };
}

export type ParsedAnalysisRequest =
  | { ok: true; period: AnalysisPeriod; compareWith: AnalysisPeriod | null }
  | { ok: false; error: string };

export function parseAnalysisRequest(body: unknown, now: Date): ParsedAnalysisRequest {
  const input = (body ?? {}) as { period?: unknown; compareWith?: unknown };
  const period = readPeriod(input.period);
  if (!period) return { ok: false, error: "Informe o mês e o ano da análise." };
  if (isFuture(period, now)) return { ok: false, error: "O mês da análise ainda não começou." };
  if (input.compareWith === undefined || input.compareWith === null) return { ok: true, period, compareWith: null };

  const compareWith = readPeriod(input.compareWith);
  if (!compareWith) return { ok: false, error: "Mês de comparação inválido." };
  if (isFuture(compareWith, now)) return { ok: false, error: "O mês de comparação ainda não começou." };
  if (compareWith.year === period.year && compareWith.month === period.month) {
    return { ok: false, error: "Escolha dois meses diferentes para comparar." };
  }
  return { ok: true, period, compareWith };
}

function periodKey({ year, month }: AnalysisPeriod): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function buildAnalysisId(period: AnalysisPeriod, compareWith: AnalysisPeriod | null): string {
  return compareWith ? `${periodKey(period)}_${periodKey(compareWith)}` : periodKey(period);
}

/** O id vira nome de arquivo: só o formato gerado por buildAnalysisId() é aceito. */
export function isAnalysisId(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])(_\d{4}-(0[1-9]|1[0-2]))?$/.test(value);
}

export function periodLabel({ year, month }: AnalysisPeriod): string {
  return `${monthNameFull(month)} de ${year}`;
}

export function analysisTitle(summary: Pick<MonthlyAnalysisSummary, "period" | "compareWith">): string {
  const label = summary.compareWith
    ? `${periodLabel(summary.period)} × ${periodLabel(summary.compareWith)}`
    : periodLabel(summary.period);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Gerada antes do fim do mês analisado: os números daquele mês ainda eram parciais. */
export function wasGeneratedMidMonth(summary: Pick<MonthlyAnalysisSummary, "period" | "compareWith" | "generatedAt">): boolean {
  const generated = new Date(summary.generatedAt);
  return [summary.period, summary.compareWith].some(
    (p) => p !== null && generated < new Date(p.year, p.month, 1),
  );
}

export function buildAnalysisPrompt(period: AnalysisPeriod, compareWith: AnalysisPeriod | null): string {
  if (!compareWith) {
    return (
      `/${ANALYSIS_SKILL_NAME} Faça a análise de ${periodLabel(period)}, em versão curta. ` +
      "Escreva só: a conclusão em até duas frases (foi bem ou não, e por quê); a seção \"Destaques\", com até três itens; " +
      "e a seção \"O que conferir\", com até três itens. Ignore as demais seções do relatório."
    );
  }
  return (
    `/${ANALYSIS_SKILL_NAME} Compare ${periodLabel(period)} com ${periodLabel(compareWith)}, em versão curta. ` +
    "Escreva só: a conclusão em até duas frases (qual mês foi melhor, já considerando os dias úteis); " +
    "e a seção \"O que explica a diferença\", com até três itens. " +
    "Sem riscos, imposto no resgate, liquidez nem cenários futuros."
  );
}

/** Modelo mais capaz do plano: o padrão errou contas e leituras dos campos nos testes. */
const ANALYSIS_MODEL = "opus";

const APP_INSTRUCTIONS = [
  "O texto final será exibido em uma página do FinanceFlow, sem conversa: responda só com o relatório em Markdown " +
    "(parágrafos, listas e títulos de seção; sem título geral, tabelas, HTML nem imagens), sem comentar as etapas e sem perguntas no final.",
  "O app já mostra ao lado do texto os gráficos com renda, rentabilidade, CDI, saldo, metas, FGC e cenários. " +
    "Não repita esses números em sequência: diga o que eles significam, com no máximo um ou dois valores por item. " +
    "Limite: 130 palavras no total, uma frase curta por item.",
  "Os dados já foram coletados pelo app e vêm na entrada, um JSON por mês. Os cenários de 12 meses também já vêm calculados, " +
    "no JSON com premissas e cenarios: use esses valores, sem recalcular. Não rode scripts e não estime o que faltar.",
  "Escreva para quem não programa: não cite nomes de campos, arquivos ou scripts.",
  "Refaça cada diferença, percentual e comparação (dobrou, triplicou, quase todo) antes de escrever, e só afirme causas que os números mostram.",
  "O rendimento líquido mensal usa o desconto configurado no app (netIncomeDiscountPercent); a alíquota estimada no resgate é outra medida.",
  "Volatilidade, anomalia e ritmo diário vindos de ritmo.pace são da carteira inteira: não atribua a um investimento.",
  "Compare cada investimento com a taxa contratada dele, e o % do CDI de um único mês só no total da carteira.",
  "No mês em andamento, o CDI publicado pode incluir um dia a mais que a renda lançada: não conclua que a carteira ficou abaixo do CDI.",
  "Nunca sugira lançar aplicações antigas como aporte comum, porque isso somaria o valor ao saldo de novo: " +
    "o caminho é a página Importar, que por padrão não altera o saldo.",
].join("\n");

/** Pasta da skill pessoal que define o relatório e traz os scripts de leitura. */
export function skillDir(homeDir: string): string {
  return `${homeDir}/.claude/skills/${ANALYSIS_SKILL_NAME}`;
}

/** Argumentos do Claude Code: sem nenhuma ferramenta, ele só escreve a partir dos dados recebidos. */
export function buildClaudeArgs(prompt: string): string[] {
  return [
    "-p", prompt,
    "--model", ANALYSIS_MODEL,
    "--output-format", "json",
    "--no-session-persistence",
    "--setting-sources", "user",
    "--strict-mcp-config",
    "--permission-mode", "dontAsk",
    "--append-system-prompt", APP_INSTRUCTIONS,
    "--tools", "",
  ];
}

interface CollectedData {
  mercado?: { selicAnnual?: unknown };
  performance?: {
    netIncomeDiscountPercent?: unknown;
    investments?: Array<{ balance?: unknown; contractedCdiPercent?: unknown }>;
  };
  projecao_patrimonio?: { currentBalance?: unknown; pace?: { monthlyContribution?: unknown } };
  focus?: Record<string, { mediana?: unknown } | undefined>;
}

/**
 * Parâmetros do script de cenários, a partir da coleta: saldo e aporte médio atuais, Selic de hoje e
 * medianas do Focus para o ano em que terminam os 12 meses. Devolve null se faltar algum dado.
 */
export function buildScenarioArgs(collected: unknown, now: Date): string[] | null {
  const data = (collected ?? {}) as CollectedData;
  const targetYear = now.getFullYear() + 1;
  const required = {
    saldo: data.projecao_patrimonio?.currentBalance,
    aporte: data.projecao_patrimonio?.pace?.monthlyContribution,
    selic: data.mercado?.selicAnnual,
    "selic-fim": data.focus?.[`Selic ${targetYear}`]?.mediana,
    ipca: data.focus?.[`IPCA ${targetYear}`]?.mediana,
  };
  const args: string[] = [];
  for (const [name, value] of Object.entries(required)) {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    args.push(`--${name}=${value}`);
  }

  // % do CDI contratado médio, ponderado pelo saldo; sem cadastro, 100%.
  let balance = 0;
  let weighted = 0;
  for (const item of data.performance?.investments ?? []) {
    if (typeof item.balance !== "number" || item.balance <= 0) continue;
    balance += item.balance;
    weighted += item.balance * (typeof item.contractedCdiPercent === "number" ? item.contractedCdiPercent : 100);
  }
  if (balance > 0) args.push(`--pct-cdi=${(weighted / balance).toFixed(4)}`);

  const discount = data.performance?.netIncomeDiscountPercent;
  if (typeof discount === "number" && Number.isFinite(discount)) args.push(`--ir=${discount}`);
  return args;
}

export type ClaudeOutcome = { ok: true; markdown: string } | { ok: false; error: string };

/** Interpreta a saída JSON do `claude -p` e traduz as falhas conhecidas. */
export function interpretClaudeOutput(stdout: string): ClaudeOutcome {
  let parsed: { is_error?: unknown; result?: unknown } | null = null;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    parsed = null;
  }
  const text = typeof parsed?.result === "string" ? parsed.result.trim() : "";
  if (parsed && parsed.is_error !== true && text) {
    // Um relatório sem nenhum valor é uma recusa ou falha descrita em texto, não uma análise.
    return text.includes("R$")
      ? { ok: true, markdown: text }
      : { ok: false, error: "O Claude Code respondeu sem os números da carteira. Tente de novo." };
  }

  if (/oauth|\/login|login expired|not logged in|authenticat|invalid api key/i.test(text)) {
    return {
      ok: false,
      error: "O login do Claude Code neste Mac expirou. No Terminal, rode: claude auth login. Depois, gere a análise de novo.",
    };
  }
  if (/limit/i.test(text)) {
    return { ok: false, error: "O limite de uso do seu plano do Claude foi atingido. Tente de novo mais tarde." };
  }
  return { ok: false, error: "O Claude Code não conseguiu gerar a análise. Tente de novo." };
}
