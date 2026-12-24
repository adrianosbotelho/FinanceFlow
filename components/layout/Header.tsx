import { Suspense } from "react";
import { YearFilter } from "../ui/YearFilter";
import { ProfessionalAlertsBadge } from "./ProfessionalAlertsBadge";
import { DashboardBusinessDaysBadge } from "./DashboardBusinessDaysBadge";
import { MonthlyAnalysisButton } from "./MonthlyAnalysisButton";

export function Header() {
  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/80 px-4 py-3 backdrop-blur-md md:px-8">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-white">
          <span className="text-sm font-semibold">FF</span>
        </div>
        <div>
          <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-50 md:text-xl">
            FinanceFlow
          </h1>
          <p className="text-xs text-slate-500 md:text-sm">Wealth Performance</p>
        </div>
      </div>
      {/* Na linha do título: junto dos filtros, o cabeçalho ganharia uma terceira linha na janela padrão do app. */}
      <div className="ml-auto">
        <Suspense fallback={<div className="h-8 w-28 rounded bg-slate-800" />}>
          <MonthlyAnalysisButton />
        </Suspense>
      </div>
      {/* Quebra de linha quando falta largura (janelas menores), em vez de alargar a página. */}
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
        <Suspense fallback={<div className="hidden h-8 w-[350px] rounded bg-slate-800 lg:block" />}>
          <DashboardBusinessDaysBadge />
        </Suspense>
        <Suspense fallback={<div className="h-8 w-24 rounded bg-slate-800" />}>
          <ProfessionalAlertsBadge />
        </Suspense>
        <Suspense fallback={<div className="h-8 w-44 rounded bg-slate-800" />}>
          <YearFilter />
        </Suspense>
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/40 bg-accent/10 text-xs font-semibold text-accent">
          P
        </div>
      </div>
    </header>
  );
}
