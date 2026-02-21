#!/usr/bin/env node
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { runCommand } from "./commands/run.js";

const program = new Command();

program
  .name("metaloop")
  .description("Iterative model-review improvement loop CLI")
  .version("0.1.0");

program
  .command("init")
  .description("Create .metaloop scaffold (config + template + guide)")
  .option("-f, --force", "overwrite existing scaffold files", false)
  .action(async (options: { force: boolean }) => {
    await initCommand(options.force);
  });

program
  .command("run")
  .description("Run review/improve loop")
  .option("-c, --config <path>", "config file path", ".metaloop/config.yaml")
  .option("-t, --template <path>", "override review template path for this run")
  .action(async (options: { config: string; template?: string }) => {
    await runCommand(options.config, options.template);
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
