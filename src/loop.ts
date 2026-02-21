import path from "node:path";
import { promises as fs } from "node:fs";
import {
  changedFilesDelta,
  ensureDir,
  listChangedFiles,
  nowRunId,
  writeJsonFile,
  writeTextFile,
} from "./lib/io.js";
import { createProvider } from "./providers/index.js";
import { buildImprovePrompt, buildReviewPrompt } from "./prompts.js";
import {
  improveOutputSchema,
  parseImproveResult,
  parseReviewResult,
  reviewOutputSchema,
} from "./review.js";
import { loadReviewTemplate } from "./template.js";
import type { ImproveResult, LoadedConfig, RunSummary } from "./types.js";

function indexLabel(iteration: number): string {
  return String(iteration).padStart(2, "0");
}

function safeParseImprove(structured: unknown, text: string): ImproveResult {
  try {
    return parseImproveResult(structured, text);
  } catch {
    return {
      summary: text.trim().slice(0, 2000) || "Improver response was not valid JSON.",
      changes: [],
      unresolvedRisks: ["Could not parse improver output as structured JSON."],
    };
  }
}

function clampScore(score: number, min: number, max: number): number {
  if (!Number.isFinite(score)) {
    return min;
  }
  if (score < min) {
    return min;
  }
  if (score > max) {
    return max;
  }
  return score;
}

export async function runLoop(loadedConfig: LoadedConfig): Promise<RunSummary> {
  const template = await loadReviewTemplate(loadedConfig);
  const runId = nowRunId();
  const runDir = path.join(loadedConfig.runOutputDir, runId);

  await ensureDir(runDir);
  await ensureDir(loadedConfig.runOutputDir);

  const templateSource = await fs.readFile(loadedConfig.templatePath, "utf8");
  const configSource = await fs.readFile(loadedConfig.configPath, "utf8");

  await writeTextFile(path.join(runDir, "config.snapshot.yaml"), configSource);
  await writeTextFile(path.join(runDir, "template.snapshot.yaml"), templateSource);

  const iterations: RunSummary["iterations"] = [];

  for (let i = 1; i <= loadedConfig.value.maxIterations; i += 1) {
    const label = indexLabel(i);

    const reviewPrompt = buildReviewPrompt({
      template,
      iteration: i,
      extraInstruction: loadedConfig.value.reviewerInstruction,
    });

    await writeTextFile(path.join(runDir, `${label}-review-prompt.txt`), reviewPrompt);

    const reviewer = createProvider(loadedConfig.value.reviewer.provider);
    const reviewResponse = await reviewer.run({
      role: "reviewer",
      model: loadedConfig.value.reviewer.model,
      projectRoot: loadedConfig.projectRoot,
      prompt: reviewPrompt,
      outputSchema: reviewOutputSchema(template.scoreMin, template.scoreMax),
      options: loadedConfig.value.reviewer.options,
    });

    await writeTextFile(path.join(runDir, `${label}-review-raw.txt`), reviewResponse.text);

    const review = parseReviewResult(template, reviewResponse.structured, reviewResponse.text);
    const score = clampScore(review.overallScore, template.scoreMin, template.scoreMax);
    const passed = score >= loadedConfig.value.passScore;

    await writeJsonFile(path.join(runDir, `${label}-review.json`), {
      ...review,
      computedScore: score,
      passScore: loadedConfig.value.passScore,
      passed,
    });

    const iterationSummary: RunSummary["iterations"][number] = {
      iteration: i,
      score,
      passed,
      review,
    };

    iterations.push(iterationSummary);

    if (passed) {
      break;
    }

    const improvePrompt = buildImprovePrompt({
      template,
      review,
      passScore: loadedConfig.value.passScore,
      iteration: i,
      extraInstruction: loadedConfig.value.improverInstruction,
    });

    await writeTextFile(path.join(runDir, `${label}-improve-prompt.txt`), improvePrompt);

    const beforeFiles = await listChangedFiles(loadedConfig.projectRoot);

    const improver = createProvider(loadedConfig.value.improver.provider);
    const improveResponse = await improver.run({
      role: "improver",
      model: loadedConfig.value.improver.model,
      projectRoot: loadedConfig.projectRoot,
      prompt: improvePrompt,
      outputSchema: improveOutputSchema(),
      options: loadedConfig.value.improver.options,
    });

    await writeTextFile(path.join(runDir, `${label}-improve-raw.txt`), improveResponse.text);

    const improve = safeParseImprove(improveResponse.structured, improveResponse.text);
    await writeJsonFile(path.join(runDir, `${label}-improve.json`), improve);

    const afterFiles = await listChangedFiles(loadedConfig.projectRoot);
    const changedFiles = changedFilesDelta(beforeFiles, afterFiles);

    iterationSummary.improve = improve;
    iterationSummary.changedFiles = changedFiles;

    if (loadedConfig.value.stopOnNoDiff && Array.isArray(changedFiles) && changedFiles.length === 0) {
      break;
    }
  }

  const finalIteration = iterations.at(-1);
  const finalScore = finalIteration?.score ?? 0;
  const passed = Boolean(finalIteration?.passed);

  const summary: RunSummary = {
    runId,
    runDir,
    passed,
    passScore: loadedConfig.value.passScore,
    maxIterations: loadedConfig.value.maxIterations,
    iterations,
    finalScore,
  };

  await writeJsonFile(path.join(runDir, "summary.json"), summary);
  return summary;
}
