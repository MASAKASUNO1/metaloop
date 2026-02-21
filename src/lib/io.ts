import path from "node:path";
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export function nowRunId(date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export async function writeTextFile(filePath: string, content: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, "utf8");
}

export async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value, null, 2);
  await writeTextFile(filePath, `${json}\n`);
}

async function runCommand(
  command: string,
  args: string[],
  cwd: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return await new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });

    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });

    child.on("error", (error) => {
      resolve({ code: 1, stdout, stderr: String(error) });
    });
  });
}

export async function listChangedFiles(projectRoot: string): Promise<string[] | null> {
  const check = await runCommand("git", ["rev-parse", "--is-inside-work-tree"], projectRoot);
  if (check.code !== 0 || check.stdout.trim() !== "true") {
    return null;
  }

  const diff = await runCommand("git", ["status", "--porcelain"], projectRoot);
  if (diff.code !== 0) {
    return null;
  }

  const files = diff.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 3)
    .map((line) => line.slice(3).trim())
    .filter(Boolean);

  return Array.from(new Set(files)).sort();
}

export function changedFilesDelta(before: string[] | null, after: string[] | null): string[] | undefined {
  if (!before || !after) {
    return undefined;
  }

  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  const delta: string[] = [];

  for (const file of afterSet) {
    if (!beforeSet.has(file)) {
      delta.push(file);
    }
  }

  if (delta.length === 0 && before.length !== after.length) {
    return after;
  }

  return delta.length > 0 ? delta.sort() : [];
}
