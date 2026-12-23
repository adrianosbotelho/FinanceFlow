"use client";

// Mesmo card "Evolução patrimonial" da tela de Investimentos do desktop, em layout para telas pequenas:
// patrimônio dos últimos 12 meses e projeção no ritmo do ano (aporte líquido e rentabilidade médios dos
// meses fechados: aporte dos 3 últimos, rentabilidade do ano), com renda reinvestida. Aporte, rentabilidade e horizonte são cenário (não gravados).
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WealthProjectionPayload } from "@/types";
import { formatCurrency, monthLabel } from "@/lib/format";
import { parseBrNumber } from "@/lib/finance/br-number";
import {
  annualizeMonthlyRate,
  findWealthMilestones,
  pickMilestoneStep,
  projectWealth,
} from "@/lib/finance/wealth-projection";

const HORIZONS = [3, 5, 10] as const;

type ChartRow = {
  label: string;
  realizado?: number;
  base?: number;
  aportes?: number;
  rendimentos?: number;
  total?: number;
};

const compactCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

// Faixas com até 2 casas ("R$ 1,25 mi"); no gráfico, sem o "R$" para caber na tela.
const thresholdCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const thresholdNumber = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 2 });

/** "em 3 meses", "em 1 ano", "em 2 anos e 5 meses". */
function timeAhead(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = years > 0 ? `${years} ${years === 1 ? "ano" : "anos"}` : "";
  const m = rest > 0 ? `${rest} ${rest === 1 ? "mês" : "meses"}` : "";
  return `em ${[y, m].filter(Boolean).join(" e ")}`;
}

function shortMonth(year: number, month: number): string {
  return `${monthLabel(month).replace(".", "").slice(0, 3)}/${String(year).slice(2)}`;
}

function toInput(value: number, digits: number): string {
  return value.toFixed(digits).replace(".", ",");
}

function pct(value: number, digits: number): string {
  return `${value.toFixed(digits).replace(".", ",")}%`;
}

const SERIES_NAMES: Record<string, string> = {
  base: "Patrimônio hoje",
  aportes: "Aportes futuros",
  rendimentos: "Rendimentos futuros",
  total: "Projeção",
  realizado: "Realizado",
};

export function WealthProjectionCard() {
  const [data, setData] = useState<WealthProjectionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [horizon, setHorizon] = useState<number>(5);
  const [contributionInput, setContributionInput] = useState("");
  const [rateInput, setRateInput] = useState("");

  const paceRate = data ? data.pace.monthlyRatePercent ?? data.fallbackMonthlyRatePercent : 0;
  const paceContribution = data?.pace.monthlyContribution ?? 0;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/investments/wealth-projection", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error ?? "Falha ao carregar a evolução patrimonial.");
        return body as WealthProjectionPayload;
      })
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setContributionInput(toInput(payload.pace.monthlyContribution, 2));
        setRateInput(toInput(payload.pace.monthlyRatePercent ?? payload.fallbackMonthlyRatePercent, 3));
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const contribution = parseBrNumber(contributionInput);
  const rate = parseBrNumber(rateInput);
  const inputsValid = contribution !== null && rate !== null && rate > -10 && rate < 10;
  const changed =
    data !== null && (toInput(paceContribution, 2) !== contributionInput || toInput(paceRate, 3) !== rateInput);

  const projection = useMemo(() => {
    if (!data || !inputsValid) return null;
    return projectWealth({
      startBalance: data.currentBalance,
      startYear: data.year,
      startMonth: data.month,
      monthlyContribution: contribution ?? 0,
      monthlyRatePercent: rate ?? 0,
      horizonYears: horizon,
    });
  }, [data, inputsValid, contribution, rate, horizon]);

  const chartRows = useMemo<ChartRow[]>(() => {
    if (!data || !projection) return [];
    const rows: ChartRow[] = data.history.map((point) => ({
      label: shortMonth(point.year, point.month),
      realizado: point.balance,
    }));
    // O mês corrente liga o realizado à projeção.
    const last = rows[rows.length - 1];
    if (last) Object.assign(last, { base: data.currentBalance, aportes: 0, rendimentos: 0, total: data.currentBalance });
    for (const point of projection.months) {
      rows.push({
        label: shortMonth(point.year, point.month),
        base: data.currentBalance,
        aportes: point.contributedTotal,
        rendimentos: point.incomeTotal,
        total: point.balance,
      });
    }
    return rows;
  }, [data, projection]);

  // Mudanças de faixa (degraus de R$ 100 mil; maiores quando o horizonte cruza faixas demais).
  const milestoneStep = data && projection ? pickMilestoneStep(data.currentBalance, projection.finalBalance) : 0;
  const milestones = useMemo(() => {
    if (!data || !projection) return [];
    return findWealthMilestones(data.currentBalance, projection.months, milestoneStep).map((item) => ({
      ...item,
      label: shortMonth(item.year, item.month),
      monthName: `${monthLabel(item.month).replace(".", "").toLowerCase()}/${item.year}`,
    }));
  }, [data, projection, milestoneStep]);

  if (error) return <p className="text-sm text-rose-300">{error}</p>;
  if (!data) return <section className="card text-sm text-slate-400">Carregando evolução patrimonial…</section>;

  const endYear = data.year + horizon;
  const rateBasisText =
    data.pace.basis === "year"
      ? `média dos ${data.pace.referenceMonths} meses fechados de ${data.year}`
      : "média dos últimos 12 meses fechados";
  // Janela do aporte padrão: os últimos meses fechados (ex.: "ago–out").
  const contributionWindow = (() => {
    const first = new Date(data.year, data.month - 1 - data.pace.contributionMonths, 1);
    const last = new Date(data.year, data.month - 2, 1);
    const name = (date: Date) => monthLabel(date.getMonth() + 1).replace(".", "").toLowerCase();
    return `${name(first)}–${name(last)}`;
  })();

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-100">Evolução patrimonial</h2>
        <p className="text-[11px] text-slate-400">
          Últimos 12 meses e projeção no ritmo atual (aporte dos últimos 3 meses, rentabilidade do ano), com a renda reinvestida.
        </p>
      </div>

      <div className="flex gap-1" role="group" aria-label="Horizonte da projeção">
        {HORIZONS.map((years) => (
          <button
            key={years}
            type="button"
            onClick={() => setHorizon(years)}
            className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-semibold ${
              horizon === years
                ? "border-indigo-400 bg-indigo-500/20 text-slate-50"
                : "border-slate-700 text-slate-400"
            }`}
          >
            {years} anos
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-xs text-slate-400">
          Aporte por mês
          <div className="mt-1 flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2">
            <span className="text-slate-500">R$</span>
            <input
              inputMode="decimal"
              value={contributionInput}
              onChange={(e) => setContributionInput(e.target.value)}
              className="w-full min-w-0 bg-transparent py-1.5 text-right text-sm text-slate-100 outline-none"
            />
          </div>
        </label>
        <label className="block min-w-0 text-xs text-slate-400">
          Rentabilidade por mês
          <div className="mt-1 flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2">
            <input
              inputMode="decimal"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full min-w-0 bg-transparent py-1.5 text-right text-sm text-slate-100 outline-none"
            />
            <span className="text-slate-500">%</span>
          </div>
        </label>
      </div>
      <p className="text-[11px] text-slate-500">
        Padrão: {formatCurrency(paceContribution)}/mês (média de {contributionWindow}; média do ano{" "}
        {formatCurrency(data.pace.yearMonthlyContribution)}) e{" "}
        {data.pace.monthlyRatePercent !== null ? pct(paceRate, 3) : "CDI de referência"} ({rateBasisText})
        {rate !== null ? ` · taxa ≈ ${pct(annualizeMonthlyRate(rate), 2)} a.a.` : ""}
      </p>
      {changed || !inputsValid ? (
        <div className="flex items-center gap-3">
          {changed ? (
            <button
              type="button"
              onClick={() => {
                setContributionInput(toInput(paceContribution, 2));
                setRateInput(toInput(paceRate, 3));
              }}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Voltar ao padrão
            </button>
          ) : null}
          {!inputsValid ? <span className="text-xs text-rose-300">Informe aporte e rentabilidade válidos.</span> : null}
        </div>
      ) : null}

      {projection ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-900/60 p-2.5">
              <p className="text-[11px] text-slate-400">Patrimônio hoje</p>
              <p className="truncate text-sm font-bold text-slate-100">{formatCurrency(data.currentBalance)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-cyan-500/40 bg-slate-900/60 p-2.5">
              <p className="text-[11px] text-slate-400">Em dez/{endYear}</p>
              <p className="truncate text-sm font-bold text-cyan-300">{formatCurrency(projection.finalBalance)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-900/60 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <span className="inline-block h-2 w-2 rounded-sm bg-indigo-400" />
                Aportes até lá
              </p>
              <p className="truncate text-sm font-bold text-indigo-300">{formatCurrency(projection.contributedTotal)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-900/60 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <span className="inline-block h-2 w-2 rounded-sm bg-emerald-400" />
                Rendimentos até lá
              </p>
              <p className="truncate text-sm font-bold text-emerald-300">{formatCurrency(projection.incomeTotal)}</p>
            </div>
          </div>

          <div className="h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows} margin={{ top: 18, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 9 }} minTickGap={28} />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 9 }}
                  tickFormatter={(value: number) => compactCurrency.format(value)}
                  width={58}
                />
                <Tooltip
                  contentStyle={{ background: "#020617", border: "1px solid #475569", borderRadius: 8, fontSize: 11 }}
                  labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
                  formatter={(value, name) => [formatCurrency(Number(value)), SERIES_NAMES[String(name)] ?? String(name)]}
                />
                <Area type="monotone" dataKey="base" stackId="p" stroke="#64748b" fill="#334155" fillOpacity={0.6} isAnimationActive={false} />
                <Area type="monotone" dataKey="aportes" stackId="p" stroke="#818cf8" fill="#818cf8" fillOpacity={0.45} isAnimationActive={false} />
                <Area type="monotone" dataKey="rendimentos" stackId="p" stroke="#34d399" fill="#34d399" fillOpacity={0.45} isAnimationActive={false} />
                <Line type="monotone" dataKey="total" stroke="#22d3ee" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                {milestones.map((item) => (
                  <ReferenceLine
                    key={`l-${item.threshold}`}
                    x={item.label}
                    stroke="#f59e0b"
                    strokeOpacity={0.35}
                    strokeDasharray="2 4"
                  />
                ))}
                {milestones.map((item) => (
                  <ReferenceDot
                    key={`d-${item.threshold}`}
                    x={item.label}
                    y={item.threshold}
                    r={3.5}
                    fill="#f59e0b"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                    label={{
                      value: thresholdNumber.format(item.threshold),
                      position: "top",
                      fill: "#fbbf24",
                      fontSize: 9,
                      fontWeight: 600,
                    }}
                  />
                ))}
                <Line type="monotone" dataKey="realizado" stroke="#f8fafc" strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
            <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 bg-slate-50" />Realizado</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-slate-600" />Patrimônio hoje</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-indigo-400" />Aportes</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-emerald-400" />Rendimentos</span>
          </p>

          {milestones.length > 0 ? (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                Mudanças de faixa neste ritmo (a cada {thresholdCurrency.format(milestoneStep)})
              </p>
              <ul className="space-y-1">
                {milestones.map((item) => (
                  <li
                    key={item.threshold}
                    className="flex items-baseline justify-between gap-3 rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-amber-300">{thresholdCurrency.format(item.threshold)}</span>
                    <span className="text-right text-slate-300">
                      {item.monthName} <span className="text-slate-500">({timeAhead(item.monthsAhead)})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="space-y-1.5">
            {projection.years.map((row) => (
              <div key={row.year} className="flex items-baseline justify-between gap-3 border-t border-slate-800 pt-1.5 text-xs">
                <span className="text-slate-400">
                  {row.year}
                  {row.year === data.year ? <span className="ml-1 text-[10px] text-slate-500">(parcial)</span> : null}
                </span>
                <span className="text-right">
                  <span className="block font-semibold text-cyan-300">{formatCurrency(row.balance)}</span>
                  <span className="block text-[10px] text-indigo-300/80">+{formatCurrency(row.contributionsInYear)} aportes</span>
                  <span className="block text-[10px] text-emerald-300/80">+{formatCurrency(row.incomeInYear)} rendimentos</span>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <p className="text-[10px] text-slate-500">
        Projeção a partir do saldo atual, com aporte e rentabilidade constantes. Valores brutos: sem IR, sem inflação e
        sem mudança de taxa.
      </p>
    </section>
  );
}
