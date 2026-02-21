import type { NormalizedReviewResult, ReviewTemplate } from "./types.js";

function renderCriteria(template: ReviewTemplate): string {
  return template.criteria
    .map((criterion) => {
      const lines = [`- id: ${criterion.id}`, `  title: ${criterion.title}`, `  weight: ${criterion.weight}`];
      if (criterion.description.trim()) {
        lines.push(`  description: ${criterion.description}`);
      }
      return lines.join("\n");
    })
    .join("\n");
}

function renderIssues(review: NormalizedReviewResult): string {
  const issueCriteria = review.criteria.filter((item) => item.status === "issue");
  if (issueCriteria.length === 0) {
    return "- No issues found.";
  }

  return issueCriteria
    .map((item) => {
      const improvements = item.improvements.length
        ? item.improvements.map((improvement) => `    - ${improvement}`).join("\n")
        : "    - (No explicit improvement provided)";
      return [
        `- id: ${item.id}`,
        `  score: ${item.score}`,
        `  rationale: ${item.rationale}`,
        `  improvements:`,
        improvements,
      ].join("\n");
    })
    .join("\n");
}

export function buildReviewPrompt(params: {
  template: ReviewTemplate;
  iteration: number;
  extraInstruction?: string;
}): string {
  const scoreRange = `${params.template.scoreMin}-${params.template.scoreMax}`;
  const extra = params.extraInstruction?.trim() ? `\nExtra reviewer instruction:\n${params.extraInstruction}` : "";

  return [
    `You are a strict code and UX reviewer.`,
    `You are in iteration ${params.iteration}.`,
    `Inspect the current repository and evaluate it against every criterion below.`,
    `Do not modify files in this review step.`,
    `Use the scoring range ${scoreRange}.`,
    `Return machine-readable JSON only (no markdown prose around it).`,
    ``,
    `Template: ${params.template.name}${params.template.version ? ` (v${params.template.version})` : ""}`,
    `Criteria:`,
    renderCriteria(params.template),
    extra,
    ``,
    `Output requirements:`,
    `- Include all criteria IDs in the criteria array.`,
    `- status must be pass, issue, or na.`,
    `- score must be a number in ${scoreRange}.`,
    `- rationale should explain evidence in the codebase.`,
    `- improvements should be concrete and actionable.`,
  ].join("\n");
}

export function buildImprovePrompt(params: {
  template: ReviewTemplate;
  review: NormalizedReviewResult;
  passScore: number;
  iteration: number;
  extraInstruction?: string;
}): string {
  const extra = params.extraInstruction?.trim() ? `\nExtra improver instruction:\n${params.extraInstruction}` : "";

  return [
    `You are a code improvement agent.`,
    `Iteration ${params.iteration}.`,
    `Target: modify the repository to improve review score to at least ${params.passScore}.`,
    `Focus on failing criteria and critical issues first.`,
    `Apply changes directly in files under the project root.`,
    `After applying changes, return JSON only.`,
    ``,
    `Current score: ${params.review.overallScore}`,
    `Critical issues:`,
    params.review.criticalIssues.length > 0
      ? params.review.criticalIssues.map((item) => `- ${item}`).join("\n")
      : "- none",
    ``,
    `Issue criteria and required improvements:`,
    renderIssues(params.review),
    extra,
    ``,
    `Output requirements:`,
    `- summary: brief explanation of what was changed`,
    `- changes: list of concrete file-level edits`,
    `- unresolvedRisks: list remaining blockers or compromises`,
  ].join("\n");
}
