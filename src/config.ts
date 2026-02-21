import path from "node:path";
import { promises as fs } from "node:fs";
import YAML from "yaml";
import { z } from "zod";
import type { LoadedConfig, MetaloopConfig } from "./types.js";

const AgentConfigSchema = z.object({
  provider: z.enum(["claude", "codex", "opencode"]),
  model: z.string().min(1),
  options: z.record(z.string(), z.unknown()).optional(),
});

const MetaloopConfigSchema = z.object({
  projectRoot: z.string().default("."),
  reviewTemplatePath: z.string().default("./templates/review-template.yaml"),
  templatePageIds: z.array(z.string()).optional(),
  reviewer: AgentConfigSchema,
  improver: AgentConfigSchema,
  passScore: z.number().min(0).max(5).default(4),
  maxIterations: z.number().int().min(1).max(50).default(3),
  runOutputDir: z.string().default(".metaloop/runs"),
  stopOnNoDiff: z.boolean().default(true),
  reviewerInstruction: z.string().optional(),
  improverInstruction: z.string().optional(),
});

function toAbsolute(basePath: string, targetPath: string): string {
  if (path.isAbsolute(targetPath)) {
    return path.normalize(targetPath);
  }
  return path.resolve(basePath, targetPath);
}

export async function loadConfig(configPathInput: string): Promise<LoadedConfig> {
  const configPath = path.resolve(process.cwd(), configPathInput);
  const source = await fs.readFile(configPath, "utf8");
  const raw = YAML.parse(source) ?? {};
  const parsed: MetaloopConfig = MetaloopConfigSchema.parse(raw);
  const baseDir = path.dirname(configPath);

  const projectRoot = toAbsolute(baseDir, parsed.projectRoot);
  const templatePath = toAbsolute(baseDir, parsed.reviewTemplatePath);
  const runOutputDir = toAbsolute(baseDir, parsed.runOutputDir);

  return {
    configPath,
    templatePath,
    runOutputDir,
    projectRoot,
    value: parsed,
  };
}

export async function ensureConfigExists(configPathInput: string): Promise<boolean> {
  const configPath = path.resolve(process.cwd(), configPathInput);
  try {
    await fs.access(configPath);
    return true;
  } catch {
    return false;
  }
}
