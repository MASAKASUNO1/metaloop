import { Codex } from "@openai/codex-sdk";
import type { AgentProvider, AgentRunRequest, AgentRunResponse } from "../types.js";

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function toCodexConfigValue(value: unknown): unknown {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toCodexConfigValue(item)).filter((item) => item !== undefined);
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      const converted = toCodexConfigValue(entry);
      if (converted !== undefined) {
        result[key] = converted;
      }
    }
    return result;
  }
  return undefined;
}

export class CodexProvider implements AgentProvider {
  readonly name = "codex" as const;

  async run(request: AgentRunRequest): Promise<AgentRunResponse> {
    const options = request.options ?? {};
    const codexConfig = toCodexConfigValue(options.config);

    const codex = new Codex({
      baseUrl: asString(options.baseUrl),
      apiKey: asString(options.apiKey),
      config:
        codexConfig && typeof codexConfig === "object"
          ? (codexConfig as any)
          : undefined,
    });

    const roleSandboxDefault = request.role === "reviewer" ? "read-only" : "workspace-write";

    const thread = codex.startThread({
      model: request.model,
      workingDirectory: request.projectRoot,
      sandboxMode: (asString(options.sandboxMode) as "read-only" | "workspace-write" | "danger-full-access") ??
        roleSandboxDefault,
      approvalPolicy:
        (asString(options.approvalPolicy) as
          | "never"
          | "on-request"
          | "on-failure"
          | "untrusted"
          | undefined) ?? "never",
      skipGitRepoCheck: asBoolean(options.skipGitRepoCheck) ?? true,
      networkAccessEnabled: asBoolean(options.networkAccessEnabled),
      webSearchEnabled: asBoolean(options.webSearchEnabled),
      additionalDirectories: Array.isArray(options.additionalDirectories)
        ? options.additionalDirectories.filter((item): item is string => typeof item === "string")
        : undefined,
    });

    const turn = await thread.run(request.prompt, {
      outputSchema: request.outputSchema,
    });

    return {
      text: turn.finalResponse,
    };
  }
}
