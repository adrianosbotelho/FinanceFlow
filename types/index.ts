export type InvestmentType = "CDB" | "FII";

export interface Investment {
  id: string;
  type: InvestmentType;
  institution: string;
  name: string;
  amount_invested: number;
  cdi_rate?: number | null;
  benchmark?: string | null;
  start_date?: string | null;
  liquidity?: string | null;
  maturity_date?: string | null;
  created_at?: string;
}

export interface MonthlyReturn {
  id: string;
  investment_id: string;
  month: number;
  year: number;
  income_value: number;
}

export interface MonthlyReturnRevision {
  id: string;
  monthly_return_id?: string | null;
  investment_id: string;
  year: number;
  month: number;
  previous_income_value?: number | null;
  new_income_value: number;
  delta_income_value: number;
  action: "CREATE" | "UPDATE";
  created_at?: string;
}

export interface InvestmentGoal {
  investment_id: string;
  monthly_target: number;
  created_at?: string;
  updated_at?: string;
}

export interface MonthlyInvestmentGoal {
  investment_id: string;
  year: number;
  month: number;
  monthly_target: number;
  created_at?: string;
  updated_at?: string;
}

export interface AnnualInvestmentGoal {
  investment_id: string;
  year: number;
  annual_target: number;
  created_at?: string;
  updated_at?: string;
}

export interface MonthlyClosure {
  year: number;
  month: number;
  is_closed: boolean;
  closed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface MonthlyPosition {
  investment_id: string;
  year: number;
  month: number;
  market_value: number;
  taxes_paid: number;
  fees_paid: number;
  created_at?: string;
  updated_at?: string;
}

export interface MonthlyMacro {
  year: number;
  month: number;
  inflation_rate: number;
  created_at?: string;
  updated_at?: string;
}

export type CashEventType = "APORTE" | "RESGATE" | "IMPOSTO" | "TAXA";

export interface InvestmentCashEvent {
  id: string;
  investment_id: string;
  event_date: string;
  year: number;
  month: number;
  type: CashEventType;
  amount: number;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

/** Per-CDB income entry inside a monthly bucket */
export interface CdbMonthlyEntry {
  investment_id: string;
  label: string;
  income: number;
  /** Mês em andamento: projeção de fechamento do investimento. */
  projected?: number;
}

export interface PassiveIncomeByMonth {
  month: number;
  year: number;
  /** Dynamic per-CDB breakdown */
  cdb_items: CdbMonthlyEntry[];
  fii_dividends: number;
  total: number;
  mom_growth?: number | null;
  yoy_growth?: number | null;
  /** Mês em andamento: projeção de fechamento usada como base das variações. */
  projected_total?: number;
  /** Mês em andamento: projeção de fechamento dos dividendos de FIIs. */
  projected_fii?: number;
}

/** Per-CDB KPI entry */
export interface CdbKpiEntry {
  investment_id: string;
  label: string;
  currentMonth: number;
  momGrowth: number | null;
  momDelta: number | null;
  /** Mês em andamento: projeção de fechamento do CDB e sua variação vs mês anterior. */
  projectedMonth?: number;
  projectedMomGrowth?: number | null;
  projectedMomDelta?: number | null;
}

/** Card de destaque: renda do mês somada por instituição, comparada mês a mês. */
export interface InstitutionKpi {
  institution: string;
  investmentCount: number;
  labels: string[];
  currentMonth: number;
  previousMonth: number | null;
  momGrowth: number | null;
  momDelta: number | null;
  /** Mês em andamento: soma das projeções de fechamento das aplicações. */
  projectedMonth: number | null;
  projectedMomGrowth: number | null;
}

export interface DashboardKPIs {
  totalPassiveIncomeCurrentMonth: number;
  cdbTotalYieldCurrentMonth: number;
  fiiDividendsCurrentMonth: number;
  momGrowth: number | null;
  cdbMomGrowth: number | null;
  fiiMomGrowth: number | null;
  /** Dynamic per-CDB KPIs */
  cdbItems: CdbKpiEntry[];
  yoyGrowth: number | null;
  ytdPassiveIncome: number;
  portfolioYield: number;
  passiveIncomeCAGR: number | null;
  rolling12Months: number;
  annualProjection: number;
  investedCapital: number;
  currentMarketValue: number;
  capitalGain: number;
  capitalGainPct: number;
  totalProfit: number;
  totalProfitPct: number;
  /** "projection": mês em andamento; os campos projected* trazem a comparação da projeção de fechamento. */
  comparisonBasis?: "projection" | "realized";
  projectedCurrentMonth?: number;
  momDeltaValue?: number | null;
  projectedMomGrowth?: number | null;
  projectedMomDelta?: number | null;
  projectedCdbMomGrowth?: number | null;
  projectedFiiMomGrowth?: number | null;
  projectedYoyGrowth?: number | null;
  hasActiveFii?: boolean;
  institutionHighlight?: InstitutionKpi | null;
}

/** Per-CDB distribution entry */
export interface CdbDistributionEntry {
  investment_id: string;
  label: string;
  value: number;
}

export interface IncomeDistribution {
  /** Dynamic per-CDB distribution */
  cdbItems: CdbDistributionEntry[];
  fii: number;
}

export interface FinancialInsights {
  growthTrend: string;
  bestSource: string;
  fiiToCdbRatio: number;
  cdiAnnualReference: number;
  fiiReinvestment: {
    tijoloPercent: number;
    papelPercent: number;
    confidencePercent: number;
    marketRegime: "JUROS_RESTRITIVOS" | "AFROUXAMENTO_MONETARIO" | "INFLACAO_REACELERANDO" | "EQUILIBRADO";
    realRatePercent: number;
    selicMetaPercent: number;
    ipca12mPercent: number;
    selicTrend3mPercent: number | null;
    ipcaTrend3mPercent: number | null;
    rationale: string;
    updatedAt: string;
  };
  forecastNextMonth: number;
  forecastRangeMin: number;
  forecastRangeMax: number;
  forecastConfidence: number;
  seasonalityFactor: number;
  volatilityPercent: number;
  anomalyDetected: boolean;
  anomalyReason: string | null;
  commentary: string;
}

export interface GoalProgress {
  // Soma das metas mensais de renda do ano (ou meta via env quando não há metas cadastradas).
  annualIncomeTarget: number;
  // Projeção de renda nos mesmos meses que têm meta.
  annualProjection: number;
  progressPercent: number;
  gapToTarget: number;
  onTrack: boolean;
  source?: "monthly_goals" | "env";
  monthsWithGoal?: number;
  remainingMonthsWithGoal?: number;
}

export interface ConsistencyAlert {
  code:
    | "MISSING_MONTHS"
    | "MOM_SHARP_DROP"
    | "YOY_NEGATIVE"
    | "NO_DATA_YEAR";
  severity: "info" | "warning" | "critical";
  message: string;
}

/** Per-CDB comparison entry for a given month */
export interface CdbComparisonEntry {
  investment_id: string;
  label: string;
  prev: number;
  curr: number;
}

/** Comparativo mês a mês entre ano anterior e ano atual, por tipo de lançamento */
export interface MonthComparisonPoint {
  month: number;
  monthName: string;
  yearPrev: number;
  yearCurr: number;
  /** Dynamic per-CDB comparison */
  cdbItems: CdbComparisonEntry[];
  fiiPrev: number;
  fiiCurr: number;
  totalPrev: number;
  totalCurr: number;
}

// Proventos + aportes por mês (card do Dashboard), ver lib/contribution-flow.ts.
export interface ContributionFlowMonth {
  year: number;
  month: number;
  /** Proventos: renda dos CDBs + dividendos de FIIs. */
  income: number;
  contributions: number;
  withdrawals: number;
  /** Aportes − resgates. */
  netContributions: number;
  /** Proventos + aportes líquidos. */
  total: number;
  inProgress: boolean;
}

export interface ContributionFlowTotals {
  income: number;
  contributions: number;
  withdrawals: number;
  netContributions: number;
  total: number;
}

export interface ContributionFlowPayload {
  /** 12 meses de calendário terminando no mês de análise. */
  months: ContributionFlowMonth[];
  last12: ContributionFlowTotals;
  ytd: ContributionFlowTotals;
  /** Média dos meses fechados da janela. */
  monthlyAverage: { income: number; netContributions: number; total: number };
  averageMonths: number;
}

export interface DashboardPayload {
  kpis: DashboardKPIs;
  monthPace?: MonthPace;
  monthlySeries: PassiveIncomeByMonth[];
  yoySeries: PassiveIncomeByMonth[];
  /** Comparativo mesmo mês em ano anterior vs ano atual, por tipo (Itaú, Santander, FIIs) */
  comparisonByMonth: MonthComparisonPoint[];
  distribution: IncomeDistribution;
  monthlyYieldSummary: {
    month: number | null;
    year: number;
    totalInvested: number;
    totalMonthlyIncome: number;
    portfolioMonthlyYieldPct: number | null;
    items: Array<{
      key: string;
      label: string;
      investedAmount: number;
      monthlyIncome: number;
      monthlyYieldPct: number | null;
      forecastMonthlyIncome: number | null;
      forecastMonthlyYieldPct: number | null;
    }>;
  };
  insights: FinancialInsights;
  goalProgress: GoalProgress;
  alerts: ConsistencyAlert[];
  contributionFlow?: ContributionFlowPayload;
}

export type DailyInsightRadarStatus = "VERDE" | "AMARELO" | "VERMELHO";
export type DailyInsightPriority = "high" | "medium" | "low";
export type DailyInsightRiskLevel = "low" | "medium" | "high";
export type DailyInsightSource = "rule" | "llm";

export interface DailyInsightAction {
  id: string;
  title: string;
  rationale: string;
  expectedImpact: string;
  priority: DailyInsightPriority;
}

export interface DailyInsightRisk {
  id: string;
  title: string;
  level: DailyInsightRiskLevel;
  description: string;
  trigger: string;
}

export interface DailyInsightEvidence {
  id: string;
  label: string;
  value: string;
  context: string;
}

export interface DailyInsightGoalContext {
  month: number;
  monthlyIncomeTarget: number | null;
  monthlyIncomeRealized: number;
  monthlyIncomeGap: number | null;
  monthlyIncomeProgressPercent: number | null;
  annualCapitalTarget: number | null;
  annualCapitalCurrent: number;
  annualCapitalGap: number | null;
  annualCapitalProgressPercent: number | null;
}

export interface DailyInsightReport {
  runDate: string;
  year: number;
  generatedAt: string;
  generatedBy: DailyInsightSource;
  model: string | null;
  engineVersion?: string;
  dataSignature?: string;
  goalContext?: DailyInsightGoalContext;
  radarStatus: DailyInsightRadarStatus;
  confidencePercent: number;
  headline: string;
  summary: string;
  priorityAction: string;
  actions: DailyInsightAction[];
  risks: DailyInsightRisk[];
  evidence: DailyInsightEvidence[];
}

// Ritmo do mês: lançamentos são o acumulado até o dia útil anterior (D−1).
export interface MonthPaceInvestment {
  investmentId: string;
  label: string;
  type: InvestmentType;
  invested: number;
  realized: number;
  asOfDate: string | null;
  elapsedBusinessDays: number;
  remainingBusinessDays: number;
  dailyRate: number;
  projected: number;
}

export interface MonthPaceClosedMonth {
  year: number;
  month: number;
  total: number;
  businessDays: number;
}

export interface MonthPace {
  year: number;
  month: number;
  isCurrentMonth: boolean;
  asOfDate: string | null;
  totalBusinessDays: number;
  elapsedBusinessDays: number;
  remainingBusinessDays: number;
  elapsedRatio: number;
  realized: number;
  projected: number;
  dailyRate: number;
  previousMonthTotal: number | null;
  previousMonthBusinessDays: number;
  // Renda esperada até a data-base de cada investimento, no ritmo por dia útil do mês anterior.
  expectedToDate: number | null;
  sameMonthLastYearTotal: number | null;
  projectedVsPreviousPercent: number | null;
  paceDeltaPercent: number | null;
  yoyPercent: number | null;
  anomaly: { detected: boolean; reason: string | null };
  volatilityPercent: number;
  ytdRealized: number;
  annualProjection: number;
  hasActiveFii: boolean;
  bestInvestment: { investmentId: string; label: string } | null;
  bestYieldInvestment: { investmentId: string; label: string; monthlyYieldPercent: number } | null;
  investments: MonthPaceInvestment[];
  closedMonths: MonthPaceClosedMonth[];
}

export interface DailyInsightHistoryItem {
  runDate: string;
  radarStatus: DailyInsightRadarStatus;
  confidencePercent: number;
  headline: string;
  generatedBy: DailyInsightSource;
}

export interface DailyInsightApiPayload {
  source: "cache" | "generated";
  warnings: string[];
  report: DailyInsightReport;
  history: DailyInsightHistoryItem[];
}

export interface MarketSnapshotPayload {
  generatedAt: string;
  selicPercent: number | null;
  cdiDailyPercent: number | null;
  cdiAnnualizedPercent: number | null;
  ibovespaPreviousClose: number | null;
  ibovespaDate: string | null;
  ibovespaDayChangePercent: number | null;
  ifixPreviousClose: number | null;
  ifixDate: string | null;
  ifixDayChangePercent: number | null;
  warnings: string[];
}

export interface ProfessionalForecastMetric {
  key: string;
  label: string;
  sampleSize: number;
  mapePercent: number | null;
  maeValue: number | null;
  biasValue: number | null;
  directionAccuracyPercent: number | null;
}

export interface ProfessionalGoalProbability {
  label: string;
  targetValue: number | null;
  realizedValue: number;
  projectedValue: number;
  probabilityPercent: number | null;
  confidenceBand: {
    pessimistic: number;
    base: number;
    optimistic: number;
  } | null;
}

export interface ProfessionalAttributionItem {
  key: string;
  label: string;
  currentValue: number;
  previousValue: number;
  deltaValue: number;
  shareCurrentPercent: number;
  contributionToDeltaPercent: number | null;
}

export interface ProfessionalDataQuality {
  grade: "A" | "B" | "C";
  completenessPercent: number;
  expectedMonths: number;
  monthsWithData: number;
  missingMonths: number[];
  duplicateRows: number;
  outlierCount: number;
  stalenessDays: number | null;
  latestEntryAt: string | null;
  warnings: string[];
}

export interface ProfessionalBenchmarkItem {
  key: string;
  label: string;
  monthlyYieldPercent: number | null;
  percentOfCdi: number | null;
  contractedCdiPercent: number | null;
}

export interface ProfessionalBenchmark {
  referenceMonthLabel: string;
  // Rendimento do mês sobre o capital aplicado (%), projetado quando o mês está em andamento.
  portfolioMomPercent: number | null;
  // CDI acumulado nos dias úteis do mês (%).
  cdiMomPercent: number | null;
  portfolioPercentOfCdi?: number | null;
  items?: ProfessionalBenchmarkItem[];
  ifixMomPercent: number | null;
  ibovMomPercent: number | null;
  excessVsCdiPercent: number | null;
  excessVsIfixPercent: number | null;
  excessVsIbovPercent: number | null;
  warnings: string[];
}

export interface ProfessionalRiskRadar {
  regime: "ESTAVEL" | "ATENCAO" | "ESTRESSADO";
  score: number;
  volatility3mPercent: number;
  volatility6mPercent: number;
  maxDrawdownPercent: number;
  trendPerMonthPercent: number;
}

export interface ProfessionalRecommendationItem {
  key: string;
  label: string;
  score: number;
  momentumPercent: number | null;
  monthlyYieldPercent: number | null;
  stabilityPercent: number;
  rationale: string;
}

export interface ProfessionalRecommendationBacktestItem {
  fromMonthLabel: string;
  toMonthLabel: string;
  predictedKey: string;
  predictedLabel: string;
  actualBestKey: string;
  actualBestLabel: string;
  hit: boolean;
  chosenValue: number;
  bestValue: number;
  edgeValue: number;
}

export interface ProfessionalRecommendation {
  bestAssetKey: string;
  bestAssetLabel: string;
  action: string;
  items: ProfessionalRecommendationItem[];
  backtest: {
    sampleSize: number;
    hitRatePercent: number | null;
    cumulativeEdgeValue: number;
    averageEdgeValue: number | null;
    evaluations: ProfessionalRecommendationBacktestItem[];
    diagnosis: {
      headline: string;
      strengths: string[];
      weaknesses: string[];
      nextAdjustment: string;
    };
  };
}

export interface ProfessionalDiagnosisHistoryItem {
  runDate: string;
  year: number;
  month: number;
  hitRatePercent: number | null;
  cumulativeEdgeValue: number;
  riskScore: number;
  riskRegime: "ESTAVEL" | "ATENCAO" | "ESTRESSADO";
  headline: string;
}

export interface ProfessionalDiagnosticAlert {
  id: string;
  severity: "low" | "medium" | "high";
  title: string;
  message: string;
  trigger: string;
}

export interface ProfessionalInsightsPayload {
  year: number;
  month: number;
  generatedAt: string;
  warnings: string[];
  forecastQuality: {
    metrics: ProfessionalForecastMetric[];
  };
  goalProbabilities: {
    monthlyIncome: ProfessionalGoalProbability;
    annualCapital: ProfessionalGoalProbability;
  };
  attribution: {
    monthLabel: string;
    previousMonthLabel: string | null;
    totalCurrent: number;
    totalPrevious: number;
    totalDelta: number;
    items: ProfessionalAttributionItem[];
  };
  benchmark: ProfessionalBenchmark;
  riskRadar: ProfessionalRiskRadar;
  recommendation: ProfessionalRecommendation;
  diagnosisHistory: ProfessionalDiagnosisHistoryItem[];
  diagnosticAlerts: ProfessionalDiagnosticAlert[];
  dataQuality: ProfessionalDataQuality;
}

export interface HealthTableCheck {
  table: string;
  status: "ok" | "error";
  count: number | null;
  latencyMs: number;
  error: string | null;
}

export interface HealthApiCheck {
  name: string;
  panel: string;
  source: "internal" | "external";
  endpoint: string;
  method: "GET";
  status: "ok" | "error";
  httpStatus: number | null;
  latencyMs: number;
  error: string | null;
}

export interface HealthCheckPayload {
  status: "ok" | "degraded";
  generatedAt: string;
  app: {
    name: string;
    version: string;
    nodeEnv: string;
    uptimeSec: number;
    nextPublicBaseUrl: string | null;
    financeflowPort: string | null;
  };
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    pid: number;
  };
  environment: {
    required: Record<string, boolean>;
    missing: string[];
    optional: Record<string, string | null>;
    supabaseHost: string | null;
  };
  database: {
    status: "ok" | "error";
    latencyMs: number | null;
    error: string | null;
    tables: HealthTableCheck[];
  };
  api: {
    status: "ok" | "error";
    checks: HealthApiCheck[];
  };
}

// Performance da renda fixa (CDBs). Saldos reconstruídos a partir do saldo atual (amount_invested),
// aportes/resgates e renda lançada; rentabilidade mensal encadeada (TWR) vs CDI (BCB 4391) e IPCA (BCB 433).
export interface PerformanceKPIs {
  currentBalance: number;
  openingBalance: number;
  netContributions: number;
  unrecordedApplications: number;
  grossIncome: number;
  netIncomeAfterTax: number;
  estimatedTaxRatePercent: number;
  estimatedTaxOnRedemption: number;
  balanceAfterTax: number;
  returnPercent: number | null;
  cdiPercent: number | null;
  percentOfCdi: number | null;
  ipcaPercent: number | null;
  realReturnPercent: number | null;
  closedThroughMonth: number | null;
  fiiDividends: number;
}

export interface PerformanceMonthPoint {
  month: number;
  year: number;
  status: "closed" | "in_progress" | "future";
  closingBalance: number | null;
  netContributions: number;
  grossIncome: number;
  /** Rendimento bruto menos o desconto da página Configurações. */
  netIncome: number;
  returnPercent: number | null;
  cdiPercent: number | null;
  percentOfCdi: number | null;
  ipcaPercent: number | null;
  accumulatedReturnPercent: number | null;
  accumulatedCdiPercent: number | null;
  accumulatedIpcaPercent: number | null;
}

export interface PerformanceInvestmentItem {
  investmentId: string;
  label: string;
  institution: string;
  balance: number;
  sharePercent: number;
  grossIncome: number;
  returnPercent: number | null;
  percentOfCdi: number | null;
  contractedCdiPercent: number | null;
  estimatedTax: number;
  returnMonths: number;
}

export interface PerformanceInstitutionItem {
  institution: string;
  balance: number;
  sharePercent: number;
  fgcLimit: number;
  fgcUsagePercent: number;
  fgcStatus: "ok" | "atencao" | "acima";
}

export interface PerformancePayload {
  year: number;
  kpis: PerformanceKPIs;
  monthlySeries: PerformanceMonthPoint[];
  /** Desconto (%) usado em netIncome; vem da página Configurações. */
  netIncomeDiscountPercent: number;
  investments: PerformanceInvestmentItem[];
  institutions: PerformanceInstitutionItem[];
  inflationSource: "bcb" | "manual" | "none";
  warnings: string[];
}

// Histórico de renda passiva (página Histórico de Performance). O cliente agrega por filtro.
export interface PerformanceHistoryInvestment {
  id: string;
  label: string;
  type: InvestmentType;
  institution: string;
  active: boolean;
}

export interface PerformanceHistoryMonth {
  year: number;
  month: number;
  status: "closed" | "in_progress";
  byInvestment: Record<string, number>;
  /** Só no mês em andamento: projeção de fechamento por investimento (lib/month-pace). */
  projectedByInvestment: Record<string, number> | null;
}

export interface PerformanceHistoryGap {
  investmentId: string;
  label: string;
  months: Array<{ year: number; month: number }>;
}

export interface PerformanceHistoryPayload {
  currentYear: number;
  currentMonth: number;
  asOfDate: string | null;
  investments: PerformanceHistoryInvestment[];
  months: PerformanceHistoryMonth[];
  currentMonthBusinessDays: number;
  remainingYearBusinessDays: number;
  gaps: PerformanceHistoryGap[];
  warnings: string[];
}

// Página de Metas: meta mensal de renda e meta anual de patrimônio (CDBs).
export type GoalMonthlyStatus = "atingida" | "no_ritmo" | "perto" | "abaixo" | "sem_meta";
export type GoalAnnualStatus = "atingida" | "no_ritmo" | "abaixo" | "sem_meta";

export interface GoalsMonthlySummary {
  target: number | null;
  realized: number;
  projected: number;
  status: GoalMonthlyStatus;
  neededPerBusinessDay: number | null;
}

export interface GoalsAnnualSummary {
  target: number | null;
  balance: number;
  gap: number;
  progressPercent: number | null;
  expectedIncomeUntilYearEnd: number;
  requiredMonthlyContribution: number | null;
  recentMonthlyContribution: number;
  eta: { year: number; month: number } | null;
  status: GoalAnnualStatus;
}

export interface GoalsMonthCell {
  month: number;
  status: "closed" | "in_progress" | "future";
  target: number | null;
  /** Renda lançada (meses fechados e o atual); null no futuro. */
  realized: number | null;
  /** Projeção de fechamento (só no mês atual). */
  projected: number | null;
  /** Renda possível com o saldo e a taxa contratada, sem novos aportes (mês atual e futuros). */
  possible: number | null;
}

export interface GoalsInvestmentRow {
  investmentId: string;
  label: string;
  institution: string;
  monthly: GoalsMonthlySummary;
  annual: GoalsAnnualSummary;
  monthlyHits: number;
  monthlyGoalMonths: number;
  /** % do CDI contratado (null: sem cadastro; a renda possível usa 100%). */
  contractedCdiPercent: number | null;
  /** Renda possível no mês atual com o saldo e a taxa contratada. */
  possibleMonthlyIncome: number;
  /** Saldo necessário para a meta do mês render sozinha. */
  balanceForMonthlyTarget: number | null;
  /** A meta do mês cabe no que o saldo rende? null sem meta. */
  monthlyTargetReachable: boolean | null;
  /** Folga no FGC da instituição (R$ 250 mil por CPF). */
  fgcHeadroom: number;
  months: GoalsMonthCell[];
}

export interface GoalsMonthlyHistoryPoint {
  month: number;
  status: "closed" | "in_progress";
  target: number | null;
  realized: number;
  projected: number | null;
  hit: boolean | null;
}

export interface GoalsBalancePoint {
  month: number;
  total: number;
  byInvestment: Record<string, number>;
}

export interface GoalsOverviewPayload {
  year: number;
  month: number;
  asOfDate: string | null;
  businessDaysRemaining: number;
  contributionMonthsRemaining: number;
  monthly: GoalsMonthlySummary;
  annual: GoalsAnnualSummary;
  investments: GoalsInvestmentRow[];
  monthlyHistory: GoalsMonthlyHistoryPoint[];
  balanceHistory: GoalsBalancePoint[];
  annualTargets: Record<string, number>;
  /** Meta anual de renda: mesmo cálculo do Dashboard e dos Insights (lib/goal-progress). */
  annualIncome: GoalProgress | null;
  cdiAnnualReference: number;
  warnings: string[];
}

// Liquidez, vencimentos e tributação no resgate (IR regressivo por lote + IOF).
export type LiquidityBucketKey = "d0" | "ate30" | "ate90" | "ate365" | "acima365" | "nao_informada";

export interface LiquidityInvestmentItem {
  investmentId: string;
  label: string;
  institution: string;
  balance: number;
  principal: number;
  gain: number;
  iof: number;
  incomeTax: number;
  net: number;
  effectiveTaxRatePercent: number | null;
  averageDaysInvested: number | null;
  nextTaxBracket: { ratePercent: number; inDays: number } | null;
  hasEstimatedDates: boolean;
  liquidityLabel: string;
  liquidityKind: "diaria" | "prazo" | "vencimento" | "nao_informada";
  availableInDays: number | null;
  bucket: LiquidityBucketKey;
  maturityDate: string | null;
  daysToMaturity: number | null;
  contractedCdiPercent: number | null;
  maturityGrossValue: number | null;
  maturityNetValue: number | null;
  missing: Array<"start_date" | "maturity_date" | "liquidity">;
}

export interface LiquidityBucket {
  key: LiquidityBucketKey;
  label: string;
  gross: number;
  net: number;
}

export interface LiquidityPayload {
  generatedAt: string;
  today: string;
  cdiAnnualRatePct: number;
  summary: {
    gross: number;
    iof: number;
    incomeTax: number;
    net: number;
    effectiveTaxRatePercent: number | null;
    availableNowNet: number;
    maturingIn90DaysGross: number;
    maturingIn90DaysCount: number;
  };
  buckets: LiquidityBucket[];
  investments: LiquidityInvestmentItem[];
  warnings: string[];
}

// Importação de arquivos (rendimentos em lote e aportes/resgates).
export type ImportKind = "returns" | "cash_events";
export type ImportFormat = "csv" | "ofx";

export interface ImportPreviewRow {
  line: number;
  investmentId: string | null;
  investmentLabel: string;
  year: number | null;
  month: number | null;
  date: string | null;
  type: "APORTE" | "RESGATE" | "IMPOSTO" | "TAXA" | null;
  value: number | null;
  previousValue: number | null;
  description: string | null;
  status: "novo" | "atualiza" | "igual" | "duplicado" | "fechado" | "erro" | "ignorado";
  importable: boolean;
  message: string | null;
}

export interface ImportPreviewPayload {
  kind: ImportKind;
  format: ImportFormat;
  rows: ImportPreviewRow[];
  counts: Record<ImportPreviewRow["status"], number>;
  error: string | null;
}

export interface ImportCommitPayload {
  created: number;
  updated: number;
  skipped: number;
  balanceAdjusted: boolean;
}

export interface MarketReferencePayload {
  cdiAnnual: number;
  selicAnnual: number;
  ipca12m: number;
  sources: { cdi: string; selic: string; ipca: string };
}

// ─── Ganho por dia útil (Dashboard) ─── ver lib/daily-income.ts

export type DailyIncomePoint = {
  month: number;
  status: "closed" | "in_progress";
  income: number;
  businessDays: number;
  dailyIncome: number;
  /** Capital médio que rendeu no mês (saldo de abertura + ½ fluxo; na estreia, o valor aplicado). */
  balanceBase: number;
  dailyPer10k: number | null;
  /** Mês de estreia sem start_date no mês: valor por dia subestimado. */
  partialDebut: boolean;
  /** Variação do R$/dia útil contra o mês anterior (só entre meses comparáveis). */
  changePercent: number | null;
  changePer10kPercent: number | null;
};

export type DailyIncomeSeries = {
  investmentId: string;
  label: string;
  points: Array<DailyIncomePoint | null>;
  /** Primeiro e último mês fechado comparáveis do ano (para a variação no ano). */
  fromMonth: number | null;
  toMonth: number | null;
  yearChangePercent: number | null;
  yearChangePer10kPercent: number | null;
};

export type DailyIncomePayload = {
  year: number;
  months: number[];
  dataThroughISO: string | null;
  series: DailyIncomeSeries[];
  total: Array<{ month: number; dailyIncome: number; dailyPer10k: number | null; status: "closed" | "in_progress" } | null>;
};

// ─── Retornos: ritmo do mês e lançamento rápido ─── ver app/api/returns/pace

/** Resposta de POST/PUT/DELETE em /api/returns: ajustes no saldo dos CDBs (renda reinvestida). */
export interface ReturnSaveResponse {
  balance_adjustments?: Array<{ investmentId: string; delta: number; balance: number }>;
  warnings?: string[];
}

export interface ReturnsPacePayload {
  pace: MonthPace;
  warnings: string[];
  closed: boolean;
  /** Hoje em São Paulo (aaaa-mm-dd). */
  today: string;
}

/** Evolução patrimonial (Investimentos): histórico recente e ritmo do ano para a projeção. */
export interface WealthProjectionPayload {
  year: number;
  month: number;
  currentBalance: number;
  history: Array<{ year: number; month: number; balance: number; inProgress: boolean }>;
  pace: {
    /** Média dos últimos 3 meses fechados (padrão da projeção). */
    monthlyContribution: number;
    contributionMonths: number;
    /** Média dos meses fechados do ano (referência). */
    yearMonthlyContribution: number;
    monthlyIncome: number;
    monthlyRatePercent: number | null;
    basis: "year" | "last12";
    referenceMonths: number;
  };
  /** Taxa mensal usada quando não há rentabilidade realizada: CDI de referência a 100%. */
  fallbackMonthlyRatePercent: number;
}

/** Mês de referência de uma análise. */
export interface AnalysisPeriod {
  year: number;
  month: number;
}

/** Análise gerada pela skill `analise-mensal`, sem o texto (lista de análises salvas). */
export interface MonthlyAnalysisSummary {
  /** "2026-05" ou, com comparação, "2026-05_2026-04". */
  id: string;
  period: AnalysisPeriod;
  compareWith: AnalysisPeriod | null;
  generatedAt: string;
}

/** Números de um mês para os gráficos da análise. */
export interface AnalysisMonthFigures extends AnalysisPeriod {
  inProgress: boolean;
  /** Data-base dos valores (AAAA-MM-DD). */
  asOfDate: string | null;
  income: number | null;
  /** Só no mês em andamento. */
  projectedIncome: number | null;
  incomePerBusinessDay: number | null;
  returnPercent: number | null;
  cdiPercent: number | null;
  /** null no mês em andamento, quando a comparação com o CDI não é confiável. */
  percentOfCdi: number | null;
  netContributions: number | null;
  closingBalance: number | null;
  incomeByInvestment: Array<{ id: string; label: string; income: number; projectedIncome: number | null }>;
}

export interface AnalysisIncomePoint extends AnalysisPeriod {
  income: number;
  projectedIncome: number | null;
  selected: boolean;
}

/** Dados dos gráficos da análise, gravados junto com o texto. Listas vazias = gráfico oculto. */
export interface AnalysisCharts {
  /** Mês analisado e, se houver, o de comparação. */
  months: AnalysisMonthFigures[];
  incomeHistory: AnalysisIncomePoint[];
  accumulated: Array<{ month: number; portfolio: number; cdi: number; ipca: number | null }>;
  allocation: Array<{ id: string; label: string; balance: number; sharePercent: number }>;
  cdiByInvestment: {
    throughMonth: number | null;
    items: Array<{ id: string; label: string; obtained: number; contracted: number | null }>;
  };
  goals: Array<{ label: string; target: number; current: number; projected: number | null }>;
  fgc: Array<{ institution: string; balance: number; limit: number; usagePercent: number }>;
  scenarios: Array<{
    label: string;
    finalSelic: number | null;
    monthlyAverage: number;
    finalBalance: number;
    realGainPercent: number | null;
  }>;
}

export interface MonthlyAnalysisReport extends MonthlyAnalysisSummary {
  markdown: string;
  /** Ausente nas análises salvas antes dos gráficos. */
  charts?: AnalysisCharts;
}

export interface MonthlyAnalysisJob {
  id: string;
  status: "running" | "done" | "failed" | "cancelled";
  startedAt: string;
  error: string | null;
}

export interface MonthlyAnalysisStatusPayload {
  /** Motivo pelo qual a análise não pode ser gerada neste computador; null quando pode. */
  unavailableReason: string | null;
  job: MonthlyAnalysisJob | null;
  reports: MonthlyAnalysisSummary[];
}
