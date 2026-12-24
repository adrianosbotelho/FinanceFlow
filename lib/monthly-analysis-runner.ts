import "server-only";
import { ChildProcess, spawn } from "child_process";
import { existsSync, mkdirSync } from "fs";
import os from "os";
import path from "path";
import { AnalysisPeriod, MonthlyAnalysisJob } from "../types";
import {
  ANALYSIS_SKILL_NAME,
  buildAnalysisId,
  buildAnalysisPrompt,
  buildClaudeArgs,
  buildScenarioArgs,
  interpretClaudeOutput,
  skillDir,
} from "./monthly-analysis";
import { buildAnalysisCharts } from "./analysis-charts";
import { saveAnalysis } from "./monthly-analysis-store";

// Gera a análise com o Claude Code instalado neste Mac (login da assinatura), uma por vez.

const COLLECT_TIMEOUT_MS = 2 * 60 * 1000;
const WRITE_TIMEOUT_MS = 10 * 60 * 1000;

interface RunnerState {
  job: MonthlyAnalysisJob | null;
  child: ChildProcess | null;
}

// Cada rota tem o próprio bundle: o estado fica no globalThis para ser o mesmo em todas.
const globalState = globalThis as typeof globalThis & { __financeflowAnalysis?: RunnerState };
const state: RunnerState = (globalState.__financeflowAnalysis ??= { job: null, child: null });

function findClaude(): string | null {
  const candidates = [
    process.env.FINANCEFLOW_CLAUDE_PATH,
    path.join(os.homedir(), ".local", "bin", "claude"),
    "/opt/homebrew/bin/claude",
    "/usr/local/bin/claude",
  ];
  return candidates.find((candidate) => candidate && existsSync(candidate)) ?? null;
}

export function getUnavailableReason(): string | null {
  if (!findClaude()) return "O Claude Code não foi encontrado neste computador.";
  if (!existsSync(path.join(skillDir(os.homedir()), "SKILL.md"))) {
    return `A skill ${ANALYSIS_SKILL_NAME} não está instalada neste computador.`;
  }
  return null;
}

export function getAnalysisJob(): MonthlyAnalysisJob | null {
  return state.job;
}

function killChild(child: ChildProcess) {
  if (!child.pid) return;
  try {
    // Grupo inteiro: encerra também os scripts iniciados pelo Claude Code.
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
}

export function cancelAnalysis(): boolean {
  if (state.job?.status !== "running") return false;
  state.job = { ...state.job, status: "cancelled" };
  if (state.child) killChild(state.child);
  return true;
}

interface CommandResult {
  code: number | null;
  stdout: string;
  timedOut: boolean;
}

/** Executa um comando com ambiente mínimo; fica em state.child para poder ser cancelado. */
function runCommand(file: string, args: string[], input: string, timeoutMs: number): Promise<CommandResult> {
  const home = os.homedir();
  const user = os.userInfo().username;
  const cwd = path.join(os.tmpdir(), "financeflow-analise");
  mkdirSync(cwd, { recursive: true });

  return new Promise((resolve, reject) => {
    // Não repassa as chaves do Supabase nem uma eventual chave de API (que seria cobrada à parte).
    const child = spawn(file, args, {
      cwd,
      detached: true,
      stdio: ["pipe", "pipe", "ignore"],
      env: {
        HOME: home,
        USER: user,
        LOGNAME: user,
        SHELL: "/bin/zsh",
        LANG: "pt_BR.UTF-8",
        TMPDIR: os.tmpdir(),
        // O Python do macOS vem primeiro: o instalado à parte pode não ter os certificados para consultar o BCB.
        PATH: "/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin",
      } as unknown as NodeJS.ProcessEnv,
    });
    state.child = child;

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killChild(child);
    }, timeoutMs);
    const onServerExit = () => killChild(child);
    process.once("exit", onServerExit);
    const release = () => {
      clearTimeout(timer);
      process.removeListener("exit", onServerExit);
      state.child = null;
    };

    const chunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stdin.on("error", () => undefined); // o processo pode encerrar antes de ler a entrada
    child.stdin.end(input);
    child.on("error", (error) => {
      release();
      reject(error);
    });
    child.on("close", (code) => {
      release();
      resolve({ code, stdout: Buffer.concat(chunks).toString("utf8"), timedOut });
    });
  });
}

/** Falha com mensagem para a tela. */
class AnalysisError extends Error {}

async function runSkillScript(name: string, args: string[]): Promise<string | null> {
  const script = path.join(skillDir(os.homedir()), "scripts", name);
  const result = await runCommand("/usr/bin/python3", ["-I", script, ...args], "", COLLECT_TIMEOUT_MS);
  return result.code === 0 && result.stdout.trim() ? result.stdout : null;
}

async function collectMonth({ year, month }: AnalysisPeriod): Promise<string> {
  const output = await runSkillScript("coletar.py", ["--ano", String(year), "--mes", String(month)]);
  if (!output) {
    throw new AnalysisError("Não foi possível coletar os números do app. Confira se o FinanceFlow está aberto e tente de novo.");
  }
  return output;
}

/** Cenários de 12 meses; sem os dados necessários, o relatório sai sem eles. */
async function collectScenarios(collected: string): Promise<string> {
  const args = buildScenarioArgs(JSON.parse(collected), new Date());
  const output = args ? await runSkillScript("cenarios.py", args) : null;
  return output ?? JSON.stringify({ cenarios: null, aviso: "Cenários indisponíveis: faltaram projeções de mercado." });
}

async function generate(claude: string, job: MonthlyAnalysisJob, period: AnalysisPeriod, compareWith: AnalysisPeriod | null) {
  const cancelled = () => state.job?.status !== "running";
  let error: string | null = null;
  try {
    const data: string[] = [];
    for (const target of compareWith ? [period, compareWith] : [period]) {
      data.push(await collectMonth(target));
      if (cancelled()) return;
    }
    const collected = data.map((json) => JSON.parse(json) as unknown);
    let scenarios: unknown = null;
    if (!compareWith) {
      const output = await collectScenarios(data[0]);
      if (cancelled()) return;
      scenarios = JSON.parse(output);
      data.push(output);
    }
    const args = buildClaudeArgs(buildAnalysisPrompt(period, compareWith));
    const result = await runCommand(claude, args, data.join("\n"), WRITE_TIMEOUT_MS);
    if (cancelled()) return;
    if (result.timedOut) throw new AnalysisError("A análise passou de 10 minutos e foi interrompida.");
    const outcome = interpretClaudeOutput(result.stdout);
    if (!outcome.ok) throw new AnalysisError(outcome.error);
    await saveAnalysis({
      id: job.id,
      period,
      compareWith,
      generatedAt: new Date().toISOString(),
      markdown: outcome.markdown,
      charts: buildAnalysisCharts(collected, period, compareWith, scenarios),
    });
  } catch (failure) {
    if (cancelled()) return;
    if (!(failure instanceof AnalysisError)) console.error("[FinanceFlow] Falha ao gerar a análise:", failure);
    error = failure instanceof AnalysisError ? failure.message : "Não foi possível gerar ou salvar a análise.";
  }
  state.job = { ...job, status: error ? "failed" : "done", error };
}

/** Inicia a geração; devolve null se já houver uma em andamento. */
export function startAnalysis(period: AnalysisPeriod, compareWith: AnalysisPeriod | null): MonthlyAnalysisJob | null {
  if (state.job?.status === "running" || state.child) return null;
  const claude = findClaude();
  if (!claude) return null;
  const job: MonthlyAnalysisJob = {
    id: buildAnalysisId(period, compareWith),
    status: "running",
    startedAt: new Date().toISOString(),
    error: null,
  };
  state.job = job;
  void generate(claude, job, period, compareWith);
  return job;
}
