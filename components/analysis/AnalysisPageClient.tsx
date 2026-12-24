"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { monthNameFull } from "../../lib/formatters";
import { analysisTitle, buildAnalysisId, wasGeneratedMidMonth } from "../../lib/monthly-analysis";
import { AnalysisPeriod, MonthlyAnalysisReport, MonthlyAnalysisStatusPayload } from "../../types";
import { Card } from "../ui/Card";
import { AnalysisCharts, AnalysisTiles } from "./AnalysisCharts";
import { MarkdownReport } from "./MarkdownReport";

const POLL_MS = 3000;
const YEARS_SHOWN = 8;
const SELECT_CLASS =
  "rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-50";

function previousMonth({ year, month }: AnalysisPeriod): AnalysisPeriod {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** Período escolhido no cabeçalho; sem seleção válida, o mês atual. */
function initialPeriod(yearParam: string | null, monthParam: string | null): AnalysisPeriod {
  const now = new Date();
  const current = { year: now.getFullYear(), month: now.getMonth() + 1 };
  const year = Number(yearParam);
  const month = Number(monthParam);
  const picked = {
    year: Number.isInteger(year) && year >= 2000 && year <= current.year ? year : current.year,
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : current.month,
  };
  return picked.year === current.year && picked.month > current.month ? current : picked;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function PeriodSelect({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: AnalysisPeriod;
  onChange: (next: AnalysisPeriod) => void;
  disabled: boolean;
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const years = Array.from({ length: YEARS_SHOWN }, (_, i) => currentYear - i);
  if (!years.includes(value.year)) years.push(value.year);

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={`${label}: mês`}
        className={SELECT_CLASS}
        disabled={disabled}
        value={value.month}
        onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
      >
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <option key={m} value={m} disabled={value.year === currentYear && m > currentMonth}>
            {monthNameFull(m)}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: ano`}
        className={SELECT_CLASS}
        disabled={disabled}
        value={value.year}
        onChange={(e) => {
          const year = Number(e.target.value);
          onChange({ year, month: year === currentYear ? Math.min(value.month, currentMonth) : value.month });
        }}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

export function AnalysisPageClient() {
  const searchParams = useSearchParams();
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");

  const [period, setPeriod] = useState<AnalysisPeriod>(() => initialPeriod(yearParam, monthParam));
  const [comparing, setComparing] = useState(false);
  const [compareWith, setCompareWith] = useState<AnalysisPeriod>(() =>
    previousMonth(initialPeriod(yearParam, monthParam)),
  );
  const [status, setStatus] = useState<MonthlyAnalysisStatusPayload | null>(null);
  const [report, setReport] = useState<MonthlyAnalysisReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  // O seletor do cabeçalho também muda o mês analisado aqui.
  useEffect(() => {
    const next = initialPeriod(yearParam, monthParam);
    setPeriod(next);
    setCompareWith(previousMonth(next));
  }, [yearParam, monthParam]);

  const selectedId = buildAnalysisId(period, comparing ? compareWith : null);
  const samePeriod = comparing && period.year === compareWith.year && period.month === compareWith.month;
  const job = status?.job ?? null;
  const running = job?.status === "running";
  const saved = useMemo(() => status?.reports.find((r) => r.id === selectedId) ?? null, [status, selectedId]);
  const savedAt = saved?.generatedAt ?? null;

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/monthly-analysis", { cache: "no-store" });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      setStatus(payload as MonthlyAnalysisStatusPayload);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não foi possível carregar as análises.");
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const startedAt = running ? job.startedAt : null;
  useEffect(() => {
    if (!startedAt) return;
    const tick = () => setElapsed(Math.max(0, Math.round((Date.now() - new Date(startedAt).getTime()) / 1000)));
    tick();
    const clock = window.setInterval(tick, 1000);
    const poll = window.setInterval(() => void loadStatus(), POLL_MS);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
    };
  }, [startedAt, loadStatus]);

  // Mostra a análise salva do período escolhido (e a nova, assim que fica pronta).
  useEffect(() => {
    if (!savedAt) {
      setReport(null);
      return;
    }
    let active = true;
    fetch(`/api/monthly-analysis/${selectedId}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (active) setReport(payload as MonthlyAnalysisReport | null);
      })
      .catch(() => {
        if (active) setError("Não foi possível abrir a análise salva.");
      });
    return () => {
      active = false;
    };
  }, [selectedId, savedAt]);

  const generate = async () => {
    setError(null);
    try {
      const res = await fetch("/api/monthly-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period, compareWith: comparing ? compareWith : null }),
      });
      if (!res.ok) setError((await res.json()).error ?? "Não foi possível iniciar a análise.");
    } catch {
      setError("Não foi possível iniciar a análise.");
    }
    await loadStatus();
  };

  const cancel = async () => {
    await fetch("/api/monthly-analysis", { method: "DELETE" }).catch(() => null);
    await loadStatus();
  };

  const open = (item: { period: AnalysisPeriod; compareWith: AnalysisPeriod | null }) => {
    setPeriod(item.period);
    setComparing(item.compareWith !== null);
    if (item.compareWith) setCompareWith(item.compareWith);
  };

  const failure = error ?? (job?.status === "failed" && job.id === selectedId ? job.error : null);
  const unavailable = status?.unavailableReason ?? null;

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-lg font-bold text-slate-50">Análise do Mês</h2>
        <p className="text-sm text-slate-400">
          Gráficos com os números do app e um resumo escrito pelo Claude. Ao gerar, os dados da carteira são enviados à Anthropic e
          a geração usa o limite do seu plano do Claude.
        </p>
      </header>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-300">Mês</span>
          <PeriodSelect label="Mês da análise" value={period} onChange={setPeriod} disabled={running} />
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={comparing}
              disabled={running}
              onChange={(e) => setComparing(e.target.checked)}
            />
            Comparar com
          </label>
          {comparing && (
            <PeriodSelect label="Mês de comparação" value={compareWith} onChange={setCompareWith} disabled={running} />
          )}
          <button
            type="button"
            onClick={generate}
            disabled={running || !status || unavailable !== null || samePeriod}
            className="rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saved ? "Gerar de novo" : comparing ? "Gerar comparação" : "Gerar análise"}
          </button>
        </div>
        {samePeriod && <p className="text-sm text-amber-300">Escolha dois meses diferentes para comparar.</p>}
        {unavailable && <p className="text-sm text-amber-300">{unavailable}</p>}
        <div role="status" aria-live="polite">
          {running && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
              <span>Gerando a análise… Costuma levar cerca de 1 minuto; você pode usar as outras páginas.</span>
              <span aria-hidden="true" className="tabular-nums text-slate-500">
                {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={cancel}
                className="rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
              >
                Cancelar
              </button>
            </div>
          )}
          {!running && failure && <p className="text-sm text-rose-400">{failure}</p>}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <Card>
          {report && report.id === selectedId ? (
            <article className="space-y-4">
              <div className="border-b border-slate-800 pb-3">
                <p className="text-sm font-semibold text-slate-100">{analysisTitle(report)}</p>
                <p className="text-xs text-slate-500">
                  Gerada em {formatDateTime(report.generatedAt)}
                  {wasGeneratedMidMonth(report) && " · com o mês ainda em andamento: gere de novo após o fechamento"}
                </p>
              </div>
              {report.charts && <AnalysisTiles charts={report.charts} />}
              <MarkdownReport markdown={report.markdown} />
              {report.charts ? (
                <AnalysisCharts charts={report.charts} />
              ) : (
                <p className="text-xs text-slate-500">
                  Esta análise foi salva antes dos gráficos. Gere de novo para vê-los.
                </p>
              )}
            </article>
          ) : (
            <p className="text-sm text-slate-400">
              {saved ? "Abrindo a análise…" : "Ainda não há análise salva para esta seleção."}
            </p>
          )}
        </Card>

        <Card className="self-start">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">Análises salvas</h3>
          {status && status.reports.length > 0 ? (
            <ul className="space-y-1">
              {status.reports.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => open(item)}
                    disabled={running}
                    className={`w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-800 disabled:opacity-50 ${
                      item.id === selectedId ? "bg-slate-800 text-slate-50" : "text-slate-300"
                    }`}
                  >
                    {analysisTitle(item)}
                    <span className="block text-xs text-slate-500">{formatDateTime(item.generatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">Ficam guardadas só neste Mac.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
