import path from "node:path";
import { promises as fs } from "node:fs";
import YAML from "yaml";
import type { LoadedConfig, ReviewCriterion, ReviewTemplate } from "./types.js";

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function buildDescriptionFromLegacyCheck(check: unknown): string {
  if (!check || typeof check !== "object") {
    return "";
  }

  const record = check as Record<string, unknown>;
  const points = Array.isArray(record.points)
    ? record.points.filter((p): p is string => typeof p === "string").map((p) => `- ${p}`)
    : [];
  const note = asString(record.note);

  const chunks: string[] = [];
  if (note.trim().length > 0) {
    chunks.push(note.trim());
  }
  if (points.length > 0) {
    chunks.push(points.join("\n"));
  }
  return chunks.join("\n\n");
}

function parseGenericCriteria(raw: Record<string, unknown>): ReviewCriterion[] {
  const criteriaValue = raw.criteria;
  if (!Array.isArray(criteriaValue)) {
    return [];
  }

  return criteriaValue
    .map((item): ReviewCriterion | null => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const record = item as Record<string, unknown>;
      const id = normalizeWhitespace(asString(record.id));
      if (!id) {
        return null;
      }
      const title = normalizeWhitespace(asString(record.title, id));
      const description = asString(record.description);
      const weight = asNumber(record.weight, 1);
      return {
        id,
        title,
        description,
        weight,
      };
    })
    .filter((item): item is ReviewCriterion => item !== null);
}

function parseLegacyChecklist(
  raw: Record<string, unknown>,
  selectedPageIds?: string[],
): ReviewCriterion[] {
  const pages = raw.pages;
  if (!pages || typeof pages !== "object") {
    return [];
  }

  const pageEntries = Object.entries(pages as Record<string, unknown>);
  const pageFilter = selectedPageIds?.length ? new Set(selectedPageIds) : null;

  const criteria: ReviewCriterion[] = [];

  for (const [pageId, pageValue] of pageEntries) {
    if (pageFilter && !pageFilter.has(pageId)) {
      continue;
    }

    if (!pageValue || typeof pageValue !== "object") {
      continue;
    }

    const page = pageValue as Record<string, unknown>;
    const pageName = asString(page.name, pageId);
    const checks = page.checks;

    if (!checks || typeof checks !== "object") {
      continue;
    }

    for (const [checkId, checkValue] of Object.entries(checks as Record<string, unknown>)) {
      const description = buildDescriptionFromLegacyCheck(checkValue);
      const criterionId = `${pageId}.${checkId}`;

      criteria.push({
        id: criterionId,
        title: `${pageName} / ${checkId}`,
        description,
        weight: 1,
        pageId,
        pageName,
        checkId,
      });
    }
  }

  return criteria;
}

export async function loadReviewTemplate(
  loadedConfig: LoadedConfig,
): Promise<ReviewTemplate> {
  const source = await fs.readFile(loadedConfig.templatePath, "utf8");
  const rawParsed = YAML.parse(source);

  if (!rawParsed || typeof rawParsed !== "object") {
    throw new Error(`Template must be a YAML object: ${loadedConfig.templatePath}`);
  }

  const raw = rawParsed as Record<string, unknown>;

  const genericCriteria = parseGenericCriteria(raw);
  const legacyCriteria = parseLegacyChecklist(raw, loadedConfig.value.templatePageIds);
  const criteria = genericCriteria.length > 0 ? genericCriteria : legacyCriteria;

  if (criteria.length === 0) {
    throw new Error(
      `No criteria found in template: ${loadedConfig.templatePath}. ` +
        `Use either 'criteria:' list or legacy 'pages.*.checks'.`,
    );
  }

  const meta = (raw.meta && typeof raw.meta === "object"
    ? (raw.meta as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const scale = (raw.scale && typeof raw.scale === "object"
    ? (raw.scale as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const name = asString(meta.name, path.basename(loadedConfig.templatePath));
  const version = asString(meta.version) || asString(meta.spec_version) || undefined;
  const scoreMin = asNumber(scale.min, 0);
  const scoreMax = asNumber(scale.max, 5);

  return {
    name,
    version,
    scoreMin,
    scoreMax,
    criteria,
  };
}
