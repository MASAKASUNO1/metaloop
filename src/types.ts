export type ProviderName = "claude" | "codex" | "opencode";

export type AgentRole = "reviewer" | "improver";

export interface AgentConfig {
  provider: ProviderName;
  model: string;
  options?: Record<string, unknown>;
}

export interface MetaloopConfig {
  projectRoot: string;
  reviewTemplatePath: string;
  templatePageIds?: string[];
  reviewer: AgentConfig;
  improver: AgentConfig;
  passScore: number;
  maxIterations: number;
  runOutputDir: string;
  stopOnNoDiff: boolean;
  reviewerInstruction?: string;
  improverInstruction?: string;
}

export interface LoadedConfig {
  configPath: string;
  templatePath: string;
  runOutputDir: string;
  projectRoot: string;
  value: MetaloopConfig;
}

export interface ReviewCriterion {
  id: string;
  title: string;
  description: string;
  weight: number;
  pageId?: string;
  pageName?: string;
  checkId?: string;
}

export interface ReviewTemplate {
  name: string;
  version?: string;
  scoreMin: number;
  scoreMax: number;
  criteria: ReviewCriterion[];
}

export type ReviewCriterionStatus = "pass" | "issue" | "na";

export interface ReviewCriterionResult {
  id: string;
  status: ReviewCriterionStatus;
  score: number;
  rationale: string;
  improvements: string[];
}

export interface ReviewResult {
  summary: string;
  overallScore?: number;
  criticalIssues: string[];
  criteria: ReviewCriterionResult[];
}

export interface NormalizedReviewResult {
  summary: string;
  overallScore: number;
  criticalIssues: string[];
  criteria: Array<ReviewCriterionResult & { weight: number; title: string }>;
  evaluatedCount: number;
}

export interface ImproveResult {
  summary: string;
  changes: string[];
  unresolvedRisks: string[];
}

export interface AgentRunRequest {
  role: AgentRole;
  model: string;
  projectRoot: string;
  prompt: string;
  outputSchema?: Record<string, unknown>;
  options?: Record<string, unknown>;
}

export interface AgentRunResponse {
  text: string;
  structured?: unknown;
}

export interface AgentProvider {
  readonly name: ProviderName;
  run(request: AgentRunRequest): Promise<AgentRunResponse>;
}

export interface IterationSummary {
  iteration: number;
  score: number;
  passed: boolean;
  review: NormalizedReviewResult;
  improve?: ImproveResult;
  changedFiles?: string[];
}

export interface RunSummary {
  runId: string;
  runDir: string;
  passed: boolean;
  passScore: number;
  maxIterations: number;
  iterations: IterationSummary[];
  finalScore: number;
}
