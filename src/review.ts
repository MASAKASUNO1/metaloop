import { z } from "zod";
import type {
  NormalizedReviewResult,
  ReviewResult,
  ReviewTemplate,
  ReviewCriterionResult,
  ImproveResult,
} from "./types.js";

const ReviewResultSchema = z.object({
  summary: z.string(),
  overallScore: z.number().min(0).max(5).optional(),
  criticalIssues: z.array(z.string()).default([]),
  criteria: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["pass", "issue", "na"]),
      score: z.number().min(0).max(5),
      rationale: z.string(),
      improvements: z.array(z.string()).default([]),
    }),
  ),
});

const ImproveResultSchema = z.object({
  summary: z.string(),
  changes: z.array(z.string()).default([]),
  unresolvedRisks: z.array(z.string()).default([]),
});

export function reviewOutputSchema(scaleMin = 0, scaleMax = 5): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    required: ["summary", "overallScore", "criticalIssues", "criteria"],
    properties: {
      summary: { type: "string" },
      overallScore: { type: "number", minimum: scaleMin, maximum: scaleMax },
      criticalIssues: { type: "array", items: { type: "string" } },
      criteria: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["id", "status", "score", "rationale", "improvements"],
          properties: {
            id: { type: "string" },
            status: { type: "string", enum: ["pass", "issue", "na"] },
            score: { type: "number", minimum: scaleMin, maximum: scaleMax },
            rationale: { type: "string" },
            improvements: { type: "array", items: { type: "string" } },
          },
        },
      },
    },
  };
}

export function improveOutputSchema(): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    required: ["summary", "changes", "unresolvedRisks"],
    properties: {
      summary: { type: "string" },
      changes: { type: "array", items: { type: "string" } },
      unresolvedRisks: { type: "array", items: { type: "string" } },
    },
  };
}

function extractJsonCandidate(text: string): string {
  const trimmed = text.trim();

  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }

  const fenced = trimmed.match(/```json\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  throw new Error("Response does not contain a JSON object.");
}

function parseJsonLoose<T>(value: unknown, schema: z.ZodType<T>): T {
  if (value && typeof value === "object") {
    return schema.parse(value);
  }
  if (typeof value !== "string") {
    throw new Error("Expected string or object response.");
  }
  const candidate = extractJsonCandidate(value);
  return schema.parse(JSON.parse(candidate));
}

function normalizeCriterionResult(
  criteria: ReviewTemplate["criteria"],
  review: ReviewResult,
): NormalizedReviewResult {
  const resultById = new Map<string, ReviewCriterionResult>();
  for (const item of review.criteria) {
    resultById.set(item.id, item);
  }

  const normalized = criteria.map((criterion) => {
    const matched =
      resultById.get(criterion.id) ??
      resultById.get(criterion.checkId ?? "") ??
      resultById.get(criterion.id.split(".").at(-1) ?? "");

    if (!matched) {
      return {
        id: criterion.id,
        title: criterion.title,
        weight: criterion.weight,
        status: "issue" as const,
        score: 0,
        rationale: "Reviewer did not provide this criterion.",
        improvements: ["Evaluate this criterion explicitly and apply fixes."],
      };
    }

    return {
      ...matched,
      id: criterion.id,
      title: criterion.title,
      weight: criterion.weight,
    };
  });

  const evaluable = normalized.filter((item) => item.status !== "na");
  const weightedTotal = evaluable.reduce((sum, item) => sum + item.score * item.weight, 0);
  const weightSum = evaluable.reduce((sum, item) => sum + item.weight, 0);
  const computedScore = weightSum === 0 ? 0 : weightedTotal / weightSum;

  return {
    summary: review.summary,
    overallScore: Number(computedScore.toFixed(3)),
    criticalIssues: review.criticalIssues,
    criteria: normalized,
    evaluatedCount: evaluable.length,
  };
}

export function parseReviewResult(
  template: ReviewTemplate,
  structured: unknown,
  fallbackText: string,
): NormalizedReviewResult {
  const parsed = parseJsonLoose(structured ?? fallbackText, ReviewResultSchema);
  return normalizeCriterionResult(template.criteria, parsed);
}

export function parseImproveResult(structured: unknown, fallbackText: string): ImproveResult {
  return parseJsonLoose(structured ?? fallbackText, ImproveResultSchema);
}
