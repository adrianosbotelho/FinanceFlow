import { NextResponse } from "next/server";
import { isLocalHost } from "../../../../lib/local-request";
import { isAnalysisId } from "../../../../lib/monthly-analysis";
import { readAnalysis } from "../../../../lib/monthly-analysis-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!isLocalHost(req.headers.get("host"))) {
    return NextResponse.json({ error: "Disponível só no próprio computador." }, { status: 403 });
  }
  if (!isAnalysisId(params.id)) return NextResponse.json({ error: "Análise inválida." }, { status: 400 });
  const report = await readAnalysis(params.id);
  if (!report) return NextResponse.json({ error: "Análise não encontrada." }, { status: 404 });
  return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
}
