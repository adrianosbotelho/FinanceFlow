import { monthNameFull } from "./formatters";

export interface AnalysisPeriod {
  year: number;
  month: number;
}

const MIN_YEAR = 2000;

function parseInteger(value: string | null | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  return Number(value);
}

/**
 * Período selecionado na tela (parâmetros `year` e `month` da URL).
 * Sem seleção, ou com valor inválido, vale o ano/mês atual; mês futuro vira o mês atual.
 */
export function resolveAnalysisPeriod(
  yearParam: string | null | undefined,
  monthParam: string | null | undefined,
  now: Date,
): AnalysisPeriod {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const parsedYear = parseInteger(yearParam);
  const year =
    parsedYear !== null && parsedYear >= MIN_YEAR && parsedYear <= currentYear ? parsedYear : currentYear;

  const parsedMonth = parseInteger(monthParam);
  const month = parsedMonth !== null && parsedMonth >= 1 && parsedMonth <= 12 ? parsedMonth : currentMonth;

  return { year, month: year === currentYear ? Math.min(month, currentMonth) : month };
}

/**
 * Pedido para colar no Claude Code, atendido pela skill pessoal `analise-mensal` (fora do repositório).
 * Leva só o mês e o ano: nenhum valor ou nome da carteira entra no texto.
 */
export function buildMonthlyAnalysisRequest({ year, month }: AnalysisPeriod): string {
  return `/analise-mensal Faça a análise de ${monthNameFull(month)} de ${year}.`;
}
