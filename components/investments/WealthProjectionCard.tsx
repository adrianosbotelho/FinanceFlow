"use client";

// Evolução patrimonial: patrimônio dos últimos 12 meses e projeção para os próximos anos no ritmo do
// ano (aporte líquido médio e rentabilidade média dos meses fechados), com renda reinvestida.
// Aporte, rentabilidade e horizonte podem ser ajustados na tela (cenário, não é gravado).
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WealthProjectionPayload } from "../../types";
import {
  formatCurrencyBRL,
  formatCurrencyCompactBRL,
  formatPercentageDigits,
  monthLabel,
} from "../../lib/formatters";
import { parseBrNumber } from "../../lib/import-parsers";
import {
  annualizeMonthlyRate,
  findWealthMilestones,
  pickMilestoneStep,
  projectWealth,
} from "../../lib/wealth-projection";

const HORIZONS = [3, 5, 10] as const;

type ChartRow = {
  label: string;
  realizado?: number;
  base?: number;
  aportes?: number;
  rendimentos?: number;
  total?: number;
};

function shortMonth(year: number, month: number): string {
  return `${monthLabel(month).replace(".", "").slice(0, 3)}/${String(year).slice(2)}`;
}

/** "em 3 meses", "em 1 ano", "em 2 anos e 5 meses". */
function timeAhead(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = years > 0 ? `${years} ${years === 1 ? "ano" : "anos"}` : "";
  const m = rest > 0 ? `${rest} ${rest === 1 ? "mês" : "meses"}` : "";
  return `em ${[y, m].filter(Boolean).join(" e ")}`;
}

function toInput(value: number, digits: number): string {
  return value.toFixed(digits).replace(".", ",");
}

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
    data !== null &&
    (toInput(paceContribution, 2) !== contributionInput || toInput(paceRate, 3) !== rateInput);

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

  if (error) {
    return <p className="text-sm text-rose-400">{error}</p>;
  }
  if (!data) {
    return (
      <section className="rounded-xl border border-slate-800 bg-surface/80 p-4 text-sm text-slate-400">
        Carregando evolução patrimonial…
      </section>
    );
  }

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
    <section className="space-y-4 rounded-xl border border-slate-800 bg-surface/80 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Evolução patrimonial</h3>
          <p className="text-[11px] text-slate-400">
            Patrimônio dos últimos 12 meses e projeção no ritmo atual: aporte líquido médio dos últimos 3 meses
            fechados e rentabilidade média do ano, com a renda reinvestida.
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Horizonte da projeção">
          {HORIZONS.map((years) => (
            <button
              key={years}
              type="button"
              onClick={() => setHorizon(years)}
              className={`rounded-md border px-3 py-1 text-xs font-semibold ${
                horizon === years
                  ? "border-accent bg-accent/20 text-slate-50"
                  : "border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {years} anos
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[repeat(2,minmax(0,260px))_1fr] md:items-start">
        <label className="block text-xs text-slate-400">
          Aporte líquido por mês
          <div className="mt-1 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2">
            <span className="text-slate-500">R$</span>
            <input
              inputMode="decimal"
              value={contributionInput}
              onChange={(e) => setContributionInput(e.target.value)}
              className="w-full bg-transparent py-1.5 text-right text-sm text-slate-100 outline-none"
            />
          </div>
          <span className="mt-1 block text-[11px] text-slate-500">
            Padrão: {formatCurrencyBRL(paceContribution)} (média de {contributionWindow}) · média do ano:{" "}
            {formatCurrencyBRL(data.pace.yearMonthlyContribution)}
          </span>
        </label>
        <label className="block text-xs text-slate-400">
          Rentabilidade por mês
          <div className="mt-1 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2">
            <input
              inputMode="decimal"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full bg-transparent py-1.5 text-right text-sm text-slate-100 outline-none"
            />
            <span className="text-slate-500">%</span>
          </div>
          <span className="mt-1 block text-[11px] text-slate-500">
            {rate !== null ? `≈ ${formatPercentageDigits(annualizeMonthlyRate(rate), 2)} a.a. · ` : ""}
            {data.pace.monthlyRatePercent !== null
              ? `padrão: ${formatPercentageDigits(paceRate, 3)} (${rateBasisText})`
              : "sem histórico: CDI de referência"}
          </span>
        </label>
        <div className="flex items-center gap-3 md:pt-5">
          {changed ? (
            <button
              type="button"
              onClick={() => {
                setContributionInput(toInput(paceContribution, 2));
                setRateInput(toInput(paceRate, 3));
              }}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Voltar ao padrão
            </button>
          ) : null}
          {!inputsValid ? <span className="text-xs text-rose-300">Informe aporte e rentabilidade válidos.</span> : null}
        </div>
      </div>

      {projection ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-400">Patrimônio hoje</p>
              <p className="text-lg font-bold text-slate-100">{formatCurrencyBRL(data.currentBalance)}</p>
            </div>
            <div className="rounded-lg border border-cyan-500/40 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-400">Projeção em dez/{endYear}</p>
              <p className="text-lg font-bold text-cyan-300">{formatCurrencyBRL(projection.finalBalance)}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="inline-block h-2 w-2 rounded-sm bg-indigo-400" />
                Aportes até lá
              </p>
              <p className="text-lg font-bold text-indigo-300">{formatCurrencyBRL(projection.contributedTotal)}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="inline-block h-2 w-2 rounded-sm bg-emerald-400" />
                Rendimentos até lá
              </p>
              <p className="text-lg font-bold text-emerald-300">{formatCurrencyBRL(projection.incomeTotal)}</p>
            </div>
          </div>

          <div className="h-80 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows} margin={{ top: 20, right: 28, left: 8, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} minTickGap={24} />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(value: number) => formatCurrencyCompactBRL(value)}
                  width={72}
                />
                <Tooltip
                  contentStyle={{ background: "#020617", border: "1px solid #475569", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
                  formatter={(value: number, name: string) => [formatCurrencyBRL(value), name]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="base"
                  name="Patrimônio hoje"
                  stackId="p"
                  stroke="#64748b"
                  fill="#334155"
                  fillOpacity={0.6}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="aportes"
                  name="Aportes futuros"
                  stackId="p"
                  stroke="#818cf8"
                  fill="#818cf8"
                  fillOpacity={0.45}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="rendimentos"
                  name="Rendimentos futuros"
                  stackId="p"
                  stroke="#34d399"
                  fill="#34d399"
                  fillOpacity={0.45}
                  isAnimationActive={false}
                />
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
                    r={4}
                    fill="#f59e0b"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                    label={{
                      value: formatCurrencyCompactBRL(item.threshold, 2),
                      position: "top",
                      fill: "#fbbf24",
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Projeção"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="realizado"
                  name="Realizado"
                  stroke="#f8fafc"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {milestones.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
                Mudanças de faixa neste ritmo (a cada {formatCurrencyCompactBRL(milestoneStep, 2)})
              </p>
              <ul className="flex flex-wrap gap-2">
                {milestones.map((item) => (
                  <li
                    key={item.threshold}
                    className="rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-xs text-slate-300"
                  >
                    <span className="font-semibold text-amber-300">{formatCurrencyCompactBRL(item.threshold, 2)}</span> em{" "}
                    {item.monthName} <span className="text-slate-500">({timeAhead(item.monthsAhead)})</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2">Ano</th>
                  <th className="py-2">Patrimônio no fim</th>
                  <th className="py-2">Aportes no ano</th>
                  <th className="py-2">Rendimentos no ano</th>
                </tr>
              </thead>
              <tbody>
                {projection.years.map((row) => (
                  <tr key={row.year} className="border-t border-slate-800 text-slate-200">
                    <td className="py-2">
                      {row.year}
                      {row.year === data.year ? (
                        <span className="ml-1 text-[10px] text-slate-500">(a partir de {monthLabel(data.month + 1).replace(".", "").toLowerCase()})</span>
                      ) : null}
                    </td>
                    <td className="py-2 font-semibold text-cyan-300">{formatCurrencyBRL(row.balance)}</td>
                    <td className="py-2 text-indigo-300">{formatCurrencyBRL(row.contributionsInYear)}</td>
                    <td className="py-2 text-emerald-300">{formatCurrencyBRL(row.incomeInYear)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <p className="text-[10px] text-slate-500">
        Projeção a partir do saldo atual, com aporte e rentabilidade constantes. Valores brutos: sem IR, sem
        inflação e sem mudança de taxa. O realizado vem dos saldos reconstruídos mês a mês.
      </p>
    </section>
  );
}
