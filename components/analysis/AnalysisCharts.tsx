"use client";

import { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCurrencyBRL,
  formatCurrencyCompactBRL,
  formatPercentageDigits,
  monthLabel,
  monthNameFull,
} from "../../lib/formatters";
import { AnalysisCharts as ChartsData, AnalysisMonthFigures, AnalysisPeriod } from "../../types";

// Cores fixas por papel: o mês analisado (ou a carteira) em índigo e o contexto em cinza.
const MAIN = "#6366F1";
const MAIN_SOFT = "#3F4287";
const CONTEXT = "#64748B";
const CDI = "#D97706";
const IPCA = "#0D9488";
const TICK = { fill: "#94a3b8", fontSize: 11 };
const TOOLTIP = {
  contentStyle: { background: "#020617", border: "1px solid #475569", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: "#f1f5f9", fontWeight: 600 },
  itemStyle: { color: "#cbd5e1" },
};

const percent = (value: number | null, digits = 2) => formatPercentageDigits(value, digits);
const shortMonth = ({ year, month }: AnalysisPeriod) =>
  `${monthLabel(month).replace(".", "").toLowerCase()}/${String(year).slice(2)}`;
const share = (value: number, max: number) => `${Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0))}%`;

function signed(value: number, format: (abs: number) => string): string {
  return `${value < 0 ? "−" : "+"}${format(Math.abs(value))}`;
}

function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

function Panel({ title, note, wide, children }: { title: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-xl border border-slate-800 bg-slate-900/40 p-4 ${wide ? "md:col-span-2" : ""}`}>
      <h4 className="text-sm font-semibold text-slate-100">{title}</h4>
      {note && <p className="mt-0.5 text-xs text-slate-400">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-slate-300">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

/** Os mesmos valores do gráfico, em tabela. */
function DataTable({ header, rows }: { header: string[]; rows: string[][] }) {
  return (
    <details className="mt-2 text-xs text-slate-400">
      <summary className="cursor-pointer hover:text-slate-200">Ver os números</summary>
      <table className="mt-2 w-full tabular-nums">
        <thead>
          <tr className="border-b border-slate-700">
            {header.map((cell, i) => (
              <th key={cell} className={`py-1 font-semibold ${i === 0 ? "text-left" : "text-right"}`}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-slate-800/70">
              {row.map((cell, i) => (
                <td key={i} className={`py-1 ${i === 0 ? "text-left" : "text-right"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Barra horizontal com nome e valor escritos; `soft` é a parte projetada e `mark`, uma referência. */
function HBar({
  label,
  value,
  detail,
  size,
  soft,
  max,
  mark,
  color = MAIN,
}: {
  label: string;
  value: string;
  detail?: string;
  size: number;
  soft?: number | null;
  max: number;
  mark?: number | null;
  color?: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-semibold tabular-nums text-slate-100">{value}</span>
      </div>
      <div className="relative mt-1 h-3 rounded-r bg-slate-800">
        {soft != null && soft > size && (
          <div className="absolute inset-y-0 left-0 rounded-r" style={{ width: share(soft, max), background: MAIN_SOFT }} />
        )}
        <div className="absolute inset-y-0 left-0 rounded-r" style={{ width: share(size, max), background: color }} />
        {mark != null && (
          <div className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-slate-100" style={{ left: share(mark, max) }} />
        )}
      </div>
      {detail && <p className="mt-1 text-xs text-slate-400">{detail}</p>}
    </div>
  );
}

function Tile({ label, value, detail }: { label: string; value: string; detail?: string | null }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-50">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-slate-400">{detail}</p>}
    </div>
  );
}

/** Números principais do mês, acima do texto. */
export function AnalysisTiles({ charts }: { charts: ChartsData }) {
  const month = charts.months[0];
  if (charts.months.length !== 1 || !month) return null;
  const index = charts.incomeHistory.findIndex((p) => p.year === month.year && p.month === month.month);
  const previous = index > 0 ? charts.incomeHistory[index - 1] : null;
  const change =
    previous && previous.income > 0 && month.income !== null
      ? `${signed((month.income / previous.income - 1) * 100, (v) => percent(v, 1))} contra ${shortMonth(previous)}`
      : null;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {month.income !== null && (
        <Tile
          label={month.inProgress && month.asOfDate ? `Renda até ${shortDate(month.asOfDate)}` : "Renda do mês"}
          value={formatCurrencyBRL(month.income)}
          detail={month.projectedIncome !== null ? `Projeção: ${formatCurrencyBRL(month.projectedIncome)}` : change}
        />
      )}
      {month.closingBalance !== null && (
        <Tile label={month.inProgress ? "Patrimônio atual" : "Patrimônio no fim do mês"} value={formatCurrencyBRL(month.closingBalance)} />
      )}
      {month.netContributions !== null && (
        <Tile label="Aportes líquidos" value={formatCurrencyBRL(month.netContributions)} detail="Dinheiro novo, fora o rendimento" />
      )}
      {month.returnPercent !== null && (
        <Tile
          label="Rentabilidade"
          value={percent(month.returnPercent)}
          detail={
            month.percentOfCdi !== null
              ? `${percent(month.percentOfCdi, 1)} do CDI`
              : month.inProgress
                ? "Parcial, mês em andamento"
                : null
          }
        />
      )}
    </div>
  );
}

function IncomeHistory({ charts }: { charts: ChartsData }) {
  const data = charts.incomeHistory.map((point) => ({
    ...point,
    label: shortMonth(point),
    pending: Math.max(0, (point.projectedIncome ?? point.income) - point.income),
  }));
  if (data.length < 2) return null;
  const hasProjection = data.some((p) => p.pending > 0);
  return (
    <Panel wide title="Renda mês a mês" note="Total da carteira em cada mês">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
        <Swatch color={MAIN} label={charts.months.length > 1 ? "Meses comparados" : "Mês analisado"} />
        <Swatch color={CONTEXT} label="Outros meses" />
        {hasProjection && <Swatch color={MAIN_SOFT} label="Falta até o fim do mês (projeção)" />}
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#1e293b" vertical={false} />
            <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: "#334155" }} tickLine={false} />
            <YAxis width={72} tick={TICK} axisLine={false} tickLine={false} tickFormatter={(v: number) => formatCurrencyCompactBRL(v)} />
            <Tooltip
              {...TOOLTIP}
              cursor={{ fill: "#1e293b", opacity: 0.5 }}
              formatter={(value: number, name: string) => [formatCurrencyBRL(value), name]}
            />
            <Bar dataKey="income" name="Renda" stackId="income" maxBarSize={24} isAnimationActive={false}>
              {data.map((p) => (
                <Cell key={p.label} fill={p.selected ? MAIN : CONTEXT} />
              ))}
            </Bar>
            {hasProjection && (
              <Bar dataKey="pending" name="Falta (projeção)" stackId="income" maxBarSize={24} fill={MAIN_SOFT} isAnimationActive={false} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable
        header={["Mês", "Renda", "Projeção"]}
        rows={data.map((p) => [p.label, formatCurrencyBRL(p.income), p.projectedIncome === null ? "–" : formatCurrencyBRL(p.projectedIncome)])}
      />
    </Panel>
  );
}

function Accumulated({ data }: { data: ChartsData["accumulated"] }) {
  if (data.length < 2) return null;
  const last = data[data.length - 1];
  const rows = data.map((p) => ({ ...p, label: monthLabel(p.month).replace(".", "").toLowerCase() }));
  return (
    <Panel wide title="Rentabilidade no ano" note={`Acumulada até ${monthNameFull(last.month)}, só meses fechados`}>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
        <Swatch color={MAIN} label={`Carteira ${percent(last.portfolio)}`} />
        <Swatch color={CDI} label={`CDI ${percent(last.cdi)}`} />
        {last.ipca !== null && <Swatch color={IPCA} label={`Inflação (IPCA) ${percent(last.ipca)}`} />}
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#1e293b" vertical={false} />
            <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: "#334155" }} tickLine={false} />
            <YAxis width={48} tick={TICK} axisLine={false} tickLine={false} tickFormatter={(v: number) => percent(v, 0)} />
            <Tooltip {...TOOLTIP} formatter={(value: number, name: string) => [percent(value), name]} />
            <Line dataKey="ipca" name="IPCA" stroke={IPCA} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="cdi" name="CDI" stroke={CDI} strokeWidth={4} dot={false} isAnimationActive={false} />
            <Line dataKey="portfolio" name="Carteira" stroke={MAIN} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable
        header={["Mês", "Carteira", "CDI", "IPCA"]}
        rows={rows.map((p) => [p.label, percent(p.portfolio), percent(p.cdi), percent(p.ipca)])}
      />
    </Panel>
  );
}

const FGC_ATTENTION_PERCENT = 80;

function MonthCharts({ charts }: { charts: ChartsData }) {
  const { allocation, cdiByInvestment, goals, fgc, scenarios } = charts;
  const largest = Math.max(0, ...allocation.map((i) => i.balance));
  const cdiMax = Math.max(0, ...cdiByInvestment.items.flatMap((i) => [i.obtained, i.contracted ?? 0])) * 1.05;
  const scenarioMax = Math.max(0, ...scenarios.map((s) => s.monthlyAverage));
  return (
    <>
      <IncomeHistory charts={charts} />
      <Accumulated data={charts.accumulated} />
      {goals.length > 0 && (
        <Panel title="Metas" note={goals.some((g) => (g.projected ?? 0) > g.current) ? "Parte mais escura da barra: projeção" : undefined}>
          <div className="space-y-4">
            {goals.map((goal) => {
              const expected = goal.projected ?? goal.current;
              const gap = goal.target - expected;
              const outlook = goal.projected !== null ? "Projeção" : "Atual";
              return (
                <HBar
                  key={goal.label}
                  label={goal.label}
                  value={`${percent((expected / goal.target) * 100, 0)} da meta`}
                  size={goal.current}
                  soft={goal.projected}
                  max={goal.target}
                  detail={`${outlook}: ${formatCurrencyBRL(expected)} de ${formatCurrencyBRL(goal.target)}${
                    gap > 0 ? ` · faltam ${formatCurrencyBRL(gap)}` : ""
                  }`}
                />
              );
            })}
          </div>
        </Panel>
      )}
      {allocation.length > 0 && (
        <Panel title="Onde está o dinheiro" note="Saldo de cada investimento">
          <div className="space-y-4">
            {allocation.map((item) => (
              <HBar
                key={item.id}
                label={item.label}
                value={formatCurrencyBRL(item.balance)}
                detail={`${percent(item.sharePercent, 1)} da carteira`}
                size={item.balance}
                max={largest}
              />
            ))}
          </div>
        </Panel>
      )}
      {cdiByInvestment.items.length > 0 && (
        <Panel
          title="% do CDI: obtido e contratado"
          note={`No ano${cdiByInvestment.throughMonth ? `, até ${monthNameFull(cdiByInvestment.throughMonth)}` : ""}. O traço branco é a taxa contratada.`}
        >
          <div className="space-y-4">
            {cdiByInvestment.items.map((item) => (
              <HBar
                key={item.id}
                label={item.label}
                value={percent(item.obtained, 1)}
                detail={item.contracted !== null ? `Contratado: ${percent(item.contracted, 0)}` : "Taxa contratada não cadastrada"}
                size={item.obtained}
                max={cdiMax}
                mark={item.contracted}
              />
            ))}
          </div>
        </Panel>
      )}
      {fgc.length > 0 && (
        <Panel title="Cobertura do FGC" note={`Quanto do limite de ${formatCurrencyCompactBRL(fgc[0].limit)} por instituição já está usado`}>
          <div className="space-y-4">
            {fgc.map((item) => (
              <HBar
                key={item.institution}
                label={item.institution}
                value={percent(item.usagePercent, 0)}
                detail={
                  item.usagePercent > 100
                    ? `⚠ ${formatCurrencyBRL(item.balance - item.limit)} acima do limite`
                    : `${item.usagePercent >= FGC_ATTENTION_PERCENT ? "⚠ Perto do limite: cabem" : "Ainda cabem"} ${formatCurrencyBRL(
                        item.limit - item.balance,
                      )}`
                }
                size={item.balance}
                max={item.limit}
                color={item.usagePercent > 100 ? "#EF4444" : item.usagePercent >= FGC_ATTENTION_PERCENT ? "#F59E0B" : MAIN}
              />
            ))}
          </div>
        </Panel>
      )}
      {scenarios.length > 0 && (
        <Panel wide title="Próximos 12 meses" note="Renda bruta média por mês em cada cenário de Selic. São simulações, não previsões.">
          <div className="space-y-4">
            {scenarios.map((s) => (
              <HBar
                key={s.label}
                label={`${s.label.charAt(0).toUpperCase()}${s.label.slice(1)}${s.finalSelic !== null ? ` · Selic em ${percent(s.finalSelic)}` : ""}`}
                value={formatCurrencyBRL(s.monthlyAverage)}
                detail={`Patrimônio ao final: ${formatCurrencyBRL(s.finalBalance)}${
                  s.realGainPercent !== null ? ` · ganho acima da inflação, após IR: ${percent(s.realGainPercent)}` : ""
                }`}
                size={s.monthlyAverage}
                max={scenarioMax}
              />
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function PairPanel({
  title,
  note,
  months,
  pick,
  projected,
  format,
  difference = "relative",
  wide,
}: {
  title: string;
  note?: string;
  months: AnalysisMonthFigures[];
  pick: (month: AnalysisMonthFigures) => number | null;
  projected?: (month: AnalysisMonthFigures) => number | null;
  format: (value: number) => string;
  difference?: "relative" | "points";
  wide?: boolean;
}) {
  const [a, b] = months.map(pick);
  if (a === null || b === null) return null;
  const soft = months.map((m) => projected?.(m) ?? null);
  const max = Math.max(a, b, soft[0] ?? 0, soft[1] ?? 0);
  const delta =
    difference === "points"
      ? `${signed(a - b, (v) => percent(v).replace("%", ""))} p.p.`
      : `${signed(a - b, format)}${b > 0 ? ` (${signed((a / b - 1) * 100, (v) => percent(v, 1))})` : ""}`;
  return (
    <Panel title={title} note={note} wide={wide}>
      <div className="space-y-3">
        {[a, b].map((value, i) => (
          <HBar
            key={i}
            label={`${shortMonth(months[i])}${months[i].inProgress ? " (parcial)" : ""}`}
            value={format(value)}
            detail={soft[i] !== null ? `Projeção do mês cheio: ${format(soft[i] as number)}` : undefined}
            size={value}
            soft={soft[i]}
            max={max}
            color={i === 0 ? MAIN : CONTEXT}
          />
        ))}
      </div>
      <p className="mt-3 border-t border-slate-800 pt-2 text-xs text-slate-300">
        Diferença: <span className="font-semibold text-slate-50">{delta}</span>
      </p>
    </Panel>
  );
}

function ComparisonCharts({ charts }: { charts: ChartsData }) {
  const { months } = charts;
  const [a, b] = months;
  const partial = months.some((m) => m.inProgress);
  const rows = new Map<string, { label: string; values: [number, number]; soft: [number | null, number | null] }>();
  months.forEach((month, i) => {
    for (const item of month.incomeByInvestment) {
      const row = rows.get(item.id) ?? { label: item.label, values: [0, 0], soft: [null, null] };
      row.values[i] = item.income;
      row.soft[i] = item.projectedIncome;
      rows.set(item.id, row);
    }
  });
  const investments = Array.from(rows.entries()).sort(([, x], [, y]) => Math.max(...y.values) - Math.max(...x.values));
  const max = Math.max(0, ...investments.flatMap(([, r]) => [...r.values, r.soft[0] ?? 0, r.soft[1] ?? 0]));
  return (
    <>
      <PairPanel title="Renda" months={months} pick={(m) => m.income} projected={(m) => m.projectedIncome} format={formatCurrencyBRL} />
      <PairPanel
        title="Renda por dia útil"
        note="A comparação mais justa: os meses têm números diferentes de dias úteis"
        months={months}
        pick={(m) => m.incomePerBusinessDay}
        format={formatCurrencyBRL}
      />
      <PairPanel title="Patrimônio" months={months} pick={(m) => m.closingBalance} format={formatCurrencyBRL} />
      <PairPanel title="Aportes líquidos" note="Dinheiro novo, fora o rendimento" months={months} pick={(m) => m.netContributions} format={formatCurrencyBRL} />
      <PairPanel
        title="Rentabilidade"
        wide={months.some((m) => m.percentOfCdi === null)}
        note={partial ? "O mês em andamento ainda não rendeu tudo" : undefined}
        months={months}
        pick={(m) => m.returnPercent}
        format={(v) => percent(v)}
        difference="points"
      />
      <PairPanel title="% do CDI" months={months} pick={(m) => m.percentOfCdi} format={(v) => percent(v, 1)} difference="points" />
      {investments.length > 0 && (
        <Panel wide title="Renda por investimento" note={partial ? "Parte mais escura da barra: projeção até o fim do mês" : undefined}>
          <div className="mb-3 flex gap-4">
            <Swatch color={MAIN} label={shortMonth(a)} />
            <Swatch color={CONTEXT} label={shortMonth(b)} />
          </div>
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {investments.map(([id, row]) => (
              <div key={id} className="space-y-2">
                <p className="text-xs font-semibold text-slate-100">{row.label}</p>
                {[0, 1].map((i) => (
                  <HBar
                    key={i}
                    label={shortMonth(months[i])}
                    value={formatCurrencyBRL(row.values[i])}
                    size={row.values[i]}
                    soft={row.soft[i]}
                    max={max}
                    color={i === 0 ? MAIN : CONTEXT}
                  />
                ))}
              </div>
            ))}
          </div>
        </Panel>
      )}
      <IncomeHistory charts={charts} />
    </>
  );
}

export function AnalysisCharts({ charts }: { charts: ChartsData }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {charts.months.length > 1 ? <ComparisonCharts charts={charts} /> : <MonthCharts charts={charts} />}
    </div>
  );
}
