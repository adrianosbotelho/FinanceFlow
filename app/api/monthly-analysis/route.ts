import { NextResponse } from "next/server";
import { isLocalHost } from "../../../lib/local-request";
import { parseAnalysisRequest } from "../../../lib/monthly-analysis";
import {
  cancelAnalysis,
  getAnalysisJob,
  getUnavailableReason,
  startAnalysis,
} from "../../../lib/monthly-analysis-runner";
import { listAnalyses } from "../../../lib/monthly-analysis-store";
import { MonthlyAnalysisStatusPayload } from "../../../types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function denyRemote(req: Request) {
  if (isLocalHost(req.headers.get("host"))) return null;
  return NextResponse.json({ error: "Disponível só no próprio computador." }, { status: 403 });
}

// GET: disponibilidade, geração em andamento e análises salvas.
export async function GET(req: Request) {
  const denied = denyRemote(req);
  if (denied) return denied;
  const payload: MonthlyAnalysisStatusPayload = {
    unavailableReason: getUnavailableReason(),
    job: getAnalysisJob(),
    reports: await listAnalyses(),
  };
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}

// POST { period, compareWith? }: inicia a geração (uma por vez). O texto do pedido é montado no servidor.
export async function POST(req: Request) {
  const denied = denyRemote(req);
  if (denied) return denied;
  // Exigir JSON impede que outro site dispare a geração com um formulário comum.
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Envie os dados em JSON." }, { status: 415 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }
  const parsed = parseAnalysisRequest(body, new Date());
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const unavailable = getUnavailableReason();
  if (unavailable) return NextResponse.json({ error: unavailable }, { status: 503 });

  const job = startAnalysis(parsed.period, parsed.compareWith);
  if (!job) return NextResponse.json({ error: "Já há uma análise em andamento." }, { status: 409 });
  return NextResponse.json({ job }, { status: 202 });
}

// DELETE: cancela a geração em andamento (não apaga análises salvas).
export async function DELETE(req: Request) {
  const denied = denyRemote(req);
  if (denied) return denied;
  if (!cancelAnalysis()) return NextResponse.json({ error: "Não há análise em andamento." }, { status: 404 });
  return NextResponse.json({ job: getAnalysisJob() });
}
