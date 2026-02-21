import path from "node:path";
import { promises as fs } from "node:fs";
import { DEFAULT_CONFIG_YAML, DEFAULT_TEMPLATE_YAML, TEMPLATE_GUIDE_MD } from "../scaffold.js";
import { ensureDir, writeTextFile } from "../lib/io.js";

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function initCommand(force: boolean): Promise<void> {
  const root = process.cwd();
  const metaloopDir = path.join(root, ".metaloop");
  const templateDir = path.join(metaloopDir, "templates");
  const docsDir = path.join(metaloopDir, "docs");

  const configPath = path.join(metaloopDir, "config.yaml");
  const templatePath = path.join(templateDir, "review-template.yaml");
  const guidePath = path.join(docsDir, "review-template-guide.md");

  await ensureDir(templateDir);
  await ensureDir(docsDir);

  const existing = await Promise.all([fileExists(configPath), fileExists(templatePath), fileExists(guidePath)]);
  if (!force && existing.some(Boolean)) {
    throw new Error(
      `One or more files already exist under ${metaloopDir}. Use --force to overwrite scaffold files.`,
    );
  }

  await writeTextFile(configPath, DEFAULT_CONFIG_YAML);
  await writeTextFile(templatePath, DEFAULT_TEMPLATE_YAML);
  await writeTextFile(guidePath, TEMPLATE_GUIDE_MD);

  console.log(`Initialized metaloop scaffold:`);
  console.log(`- ${configPath}`);
  console.log(`- ${templatePath}`);
  console.log(`- ${guidePath}`);
}
