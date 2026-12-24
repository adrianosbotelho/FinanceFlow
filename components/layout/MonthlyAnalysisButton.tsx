"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { buildMonthlyAnalysisRequest, resolveAnalysisPeriod } from "../../lib/monthly-analysis-request";

type CopyStatus = "idle" | "copied" | "failed";

const SUCCESS_VISIBLE_MS = 8000;

/** Copia o pedido de análise do mês selecionado, para colar no Claude Code. */
export function MonthlyAnalysisButton() {
  const searchParams = useSearchParams();
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");
  const [status, setStatus] = useState<CopyStatus>("idle");
  const [requestText, setRequestText] = useState("");

  // Ao trocar o período, a mensagem anterior deixa de valer.
  useEffect(() => {
    setStatus("idle");
  }, [yearParam, monthParam]);

  useEffect(() => {
    if (status !== "copied") return;
    const timer = window.setTimeout(() => setStatus("idle"), SUCCESS_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  const handleCopy = async () => {
    const text = buildMonthlyAnalysisRequest(resolveAnalysisPeriod(yearParam, monthParam, new Date()));
    setRequestText(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleCopy}
        title="Copiar o pedido de análise do mês selecionado para colar no Claude Code"
        className="whitespace-nowrap rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
      >
        Análise do mês
      </button>
      <div role="status" aria-live="polite">
        {status !== "idle" && (
          <div className="absolute right-0 top-full z-40 mt-2 w-72 rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-slate-200 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              {status === "copied" ? (
                <p>
                  <span className="font-semibold text-emerald-300">Pedido copiado.</span> Cole em uma nova sessão do
                  Claude Code neste Mac, com o FinanceFlow aberto.
                </p>
              ) : (
                <p>
                  <span className="font-semibold text-rose-300">Não foi possível copiar.</span> Selecione o texto
                  abaixo, copie e cole em uma nova sessão do Claude Code neste Mac, com o FinanceFlow aberto.
                </p>
              )}
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setStatus("idle")}
                className="rounded px-1 text-slate-400 hover:text-slate-100"
              >
                ✕
              </button>
            </div>
            {status === "failed" && (
              <p className="mt-2 select-all rounded border border-slate-700 bg-slate-950 p-2 text-slate-100">
                {requestText}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
