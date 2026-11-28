import { NextResponse } from "next/server";
import { supabase } from "../../../../lib/supabase";
import { BalanceInvestmentRow, BalanceReturnRow, BalanceCashEventRow, buildBalanceContexts } from "../../../../lib/balance-history";
import { resolveCdiAnnualReference } from "../../../../lib/cdi-reference";
import {
  WealthCashEvent,
  buildWealthHistory,
  buildWealthPace,
  monthlyRateFromAnnual,
} from "../../../../lib/wealth-projection";
import { WealthProjectionPayload } from "../../../../types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function saoPauloYearMonth(reference = new Date()): { year: number; month: number } {
  const [year, month] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  })
    .format(reference)
    .split("-")
    .map(Number);
  return { year, month };
}

// Histórico do patrimônio (12 meses) e ritmo do ano (aporte líquido e rentabilidade médios dos meses
// fechados) para a projeção de evolução patrimonial da tela de Investimentos.
export async function GET() {
  const { year, month } = saoPauloYearMonth();
  const [investmentsRes, returnsRes, cashEventsRes, cdiAnnual] = await Promise.all([
    supabase.from("investments").select("id,type,institution,name,amount_invested,cdi_rate"),
    supabase.from("monthly_returns").select("investment_id,year,month,income_value"),
    supabase.from("investment_cash_events").select("investment_id,year,month,type,amount"),
    resolveCdiAnnualReference(),
  ]);
  if (investmentsRes.error || returnsRes.error || cashEventsRes.error) {
    console.error(investmentsRes.error ?? returnsRes.error ?? cashEventsRes.error);
    return NextResponse.json({ error: "Erro ao carregar a evolução patrimonial." }, { status: 500 });
  }

  const investments = (investmentsRes.data ?? []) as BalanceInvestmentRow[];
  const returns = (returnsRes.data ?? []) as BalanceReturnRow[];
  const cashEvents = (cashEventsRes.data ?? []) as BalanceCashEventRow[];
  // Patrimônio = todas as aplicações (CDBs e FIIs); a rentabilidade vem só dos CDBs (renda reinvestida).
  const cdbContexts = buildBalanceContexts(investments, returns, cashEvents, "CDB");
  const allContexts = [...cdbContexts, ...buildBalanceContexts(investments, returns, cashEvents, "FII")];

  const pace = buildWealthPace({
    contexts: cdbContexts,
    cashEvents: cashEvents as WealthCashEvent[],
    year,
    month,
  });

  const payload: WealthProjectionPayload = {
    year,
    month,
    currentBalance: investments.reduce((acc, inv) => acc + (Number(inv.amount_invested) || 0), 0),
    history: buildWealthHistory(allContexts, year, month, 12),
    pace,
    fallbackMonthlyRatePercent: monthlyRateFromAnnual(cdiAnnual),
  };
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
