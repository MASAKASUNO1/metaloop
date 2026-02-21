import { describe, expect, it } from "vitest";
import { parseReviewResult } from "../src/review.js";
import type { ReviewTemplate } from "../src/types.js";

describe("parseReviewResult", () => {
  const template: ReviewTemplate = {
    name: "test",
    scoreMin: 0,
    scoreMax: 5,
    criteria: [
      { id: "a", title: "A", description: "", weight: 1 },
      { id: "b", title: "B", description: "", weight: 2 },
    ],
  };

  it("fills missing criteria and computes weighted score", () => {
    const input = {
      summary: "ok",
      criticalIssues: [],
      criteria: [
        {
          id: "a",
          status: "pass",
          score: 4,
          rationale: "good",
          improvements: [],
        },
      ],
    };

    const parsed = parseReviewResult(template, input, "");
    expect(parsed.criteria).toHaveLength(2);
    expect(parsed.criteria.find((item) => item.id === "b")?.score).toBe(0);
    expect(parsed.overallScore).toBeCloseTo(1.333, 3);
  });
});
