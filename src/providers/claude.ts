import { query, type SDKMessage, type PermissionMode } from "@anthropic-ai/claude-agent-sdk";
import type { AgentProvider, AgentRunRequest, AgentRunResponse } from "../types.js";

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function parseAssistantText(message: SDKMessage): string[] {
  if (message.type !== "assistant") {
    return [];
  }

  const chunks: string[] = [];
  for (const part of message.message.content) {
    if (part.type === "text") {
      chunks.push(part.text);
    }
  }

  return chunks;
}

export class ClaudeProvider implements AgentProvider {
  readonly name = "claude" as const;

  async run(request: AgentRunRequest): Promise<AgentRunResponse> {
    const options = request.options ?? {};
    const permissionModeDefault: PermissionMode = "bypassPermissions";

    // Remove CLAUDECODE env var to avoid nested session detection
    const env: Record<string, string | undefined> = { ...process.env };
    delete env.CLAUDECODE;

    const stream = query({
      prompt: request.prompt,
      options: {
        cwd: request.projectRoot,
        model: request.model,
        env,
        permissionMode: (asString(options.permissionMode) as PermissionMode | undefined) ?? permissionModeDefault,
        allowDangerouslySkipPermissions:
          typeof options.allowDangerouslySkipPermissions === "boolean"
            ? options.allowDangerouslySkipPermissions
            : true,
        maxTurns: asNumber(options.maxTurns),
        outputFormat: request.outputSchema
          ? {
              type: "json_schema",
              schema: request.outputSchema,
            }
          : undefined,
        stderr: (data: string) => {
          process.stderr.write(`[claude:${request.role}] ${data}\n`);
        },
      },
    });

    const textChunks: string[] = [];
    let resultText = "";
    let structured: unknown;

    try {
      for await (const message of stream) {
        textChunks.push(...parseAssistantText(message));

        if (message.type === "result") {
          if (message.subtype !== "success") {
            const details = message.errors.join("; ");
            throw new Error(`Claude execution failed: ${details || message.subtype}`);
          }
          resultText = message.result;
          structured = message.structured_output;
        }
      }
    } finally {
      stream.close();
    }

    return {
      text: resultText || textChunks.join("\n\n"),
      structured,
    };
  }
}
