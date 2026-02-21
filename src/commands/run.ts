import path from "node:path";
import chalk from "chalk";
import { ensureConfigExists, loadConfig } from "../config.js";
import { runLoop } from "../loop.js";

function resolveCliPath(value: string): string {
  if (path.isAbsolute(value)) {
    return path.normalize(value);
  }
  return path.resolve(process.cwd(), value);
}

export async function runCommand(configPath: string, templatePathOverride?: string): Promise<void> {
  const exists = await ensureConfigExists(configPath);
  if (!exists) {
    throw new Error(
      `Config file not found: ${path.resolve(process.cwd(), configPath)}. Run 'metaloop init' first.`,
    );
  }

  const loaded = await loadConfig(configPath);
  if (templatePathOverride) {
    loaded.templatePath = resolveCliPath(templatePathOverride);
  }

  console.log(chalk.cyan(`metaloop run started`));
  console.log(`- projectRoot: ${loaded.projectRoot}`);
  console.log(`- template: ${loaded.templatePath}`);
  console.log(`- reviewer: ${loaded.value.reviewer.provider}/${loaded.value.reviewer.model}`);
  console.log(`- improver: ${loaded.value.improver.provider}/${loaded.value.improver.model}`);
  console.log(`- passScore: ${loaded.value.passScore}`);
  console.log(`- maxIterations: ${loaded.value.maxIterations}`);

  const summary = await runLoop(loaded);

  console.log("");
  console.log(chalk.bold(`Run ID: ${summary.runId}`));
  console.log(`Run dir: ${summary.runDir}`);

  for (const item of summary.iterations) {
    const status = item.passed ? chalk.green("PASS") : chalk.yellow("RETRY");
    console.log(
      `- Iteration ${item.iteration}: score=${item.score.toFixed(2)} ${status} ` +
        `(issues=${item.review.criteria.filter((c) => c.status === "issue").length})`,
    );
  }

  if (summary.passed) {
    console.log(chalk.green(`\nCompleted: target score reached (${summary.finalScore.toFixed(2)}).`));
  } else {
    console.log(
      chalk.red(
        `\nStopped without reaching target score (${summary.finalScore.toFixed(2)} / ${summary.passScore}).`,
      ),
    );
  }
}
