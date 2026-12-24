import "server-only";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { MonthlyAnalysisReport, MonthlyAnalysisSummary } from "../types";
import { isAnalysisId } from "./monthly-analysis";

// As análises têm dados reais: ficam só neste Mac, fora do repositório, legíveis apenas pelo usuário.
function analysisDir(): string {
  return (
    process.env.FINANCEFLOW_ANALYSIS_DIR ||
    path.join(os.homedir(), "Library", "Application Support", "FinanceFlow", "analises")
  );
}

export async function saveAnalysis(report: MonthlyAnalysisReport): Promise<void> {
  const dir = analysisDir();
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const target = path.join(dir, `${report.id}.json`);
  const temporary = `${target}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(report, null, 2), { mode: 0o600 });
  await fs.rename(temporary, target);
}

export async function readAnalysis(id: string): Promise<MonthlyAnalysisReport | null> {
  if (!isAnalysisId(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(analysisDir(), `${id}.json`), "utf8")) as MonthlyAnalysisReport;
  } catch {
    return null;
  }
}

/** Análises salvas, da mais recente para a mais antiga. */
export async function listAnalyses(): Promise<MonthlyAnalysisSummary[]> {
  let files: string[];
  try {
    files = await fs.readdir(analysisDir());
  } catch {
    return [];
  }
  const ids = files.filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length));
  const reports = await Promise.all(ids.map(readAnalysis));
  return reports
    .filter((r): r is MonthlyAnalysisReport => r !== null)
    .map(({ id, period, compareWith, generatedAt }) => ({ id, period, compareWith, generatedAt }))
    .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
}
