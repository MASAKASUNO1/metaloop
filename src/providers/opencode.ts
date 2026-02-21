import {
  createOpencodeServer,
  createOpencodeClient,
  type Part,
  type Session,
  type SessionStatus,
} from "@opencode-ai/sdk";
import type { AgentProvider, AgentRunRequest, AgentRunResponse } from "../types.js";

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function unwrapResponse<T>(response: unknown, action: string): T {
  if (!response || typeof response !== "object") {
    throw new Error(`${action} returned an empty response.`);
  }

  const record = response as Record<string, unknown>;

  if ("error" in record && record.error) {
    throw new Error(`${action} failed: ${JSON.stringify(record.error)}`);
  }

  if ("data" in record) {
    return record.data as T;
  }

  return response as T;
}

function parseModel(model: string, defaultProviderID?: string): { providerID: string; modelID: string } {
  if (model.includes("/")) {
    const [providerID, ...rest] = model.split("/");
    const modelID = rest.join("/").trim();
    if (!providerID || !modelID) {
      throw new Error(`Invalid opencode model format: ${model}. Expected provider/model.`);
    }
    return { providerID, modelID };
  }

  if (model.includes(":")) {
    const [providerID, ...rest] = model.split(":");
    const modelID = rest.join(":").trim();
    if (!providerID || !modelID) {
      throw new Error(`Invalid opencode model format: ${model}. Expected provider:model.`);
    }
    return { providerID, modelID };
  }

  if (!defaultProviderID) {
    throw new Error(
      `OpenCode model requires provider prefix (provider/model) or options.providerID. Received: ${model}`,
    );
  }

  return {
    providerID: defaultProviderID,
    modelID: model,
  };
}

function extractText(parts: Part[]): string {
  const chunks: string[] = [];

  for (const part of parts) {
    if (part.type === "text") {
      chunks.push(part.text);
      continue;
    }
    if (part.type === "reasoning") {
      chunks.push(part.text);
    }
  }

  return chunks.join("\n\n").trim();
}

function isIdle(status: SessionStatus | undefined): boolean {
  if (!status) {
    return true;
  }
  return status.type === "idle";
}

async function waitForSessionIdle(
  client: ReturnType<typeof createOpencodeClient>,
  sessionId: string,
  timeoutMs: number,
): Promise<void> {
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    const statuses = unwrapResponse<Record<string, SessionStatus>>(await client.session.status({}), "session.status");
    if (isIdle(statuses[sessionId])) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 800));
  }

  throw new Error(`Timed out waiting for OpenCode session to become idle after ${timeoutMs}ms.`);
}

export class OpencodeProvider implements AgentProvider {
  readonly name = "opencode" as const;

  async run(request: AgentRunRequest): Promise<AgentRunResponse> {
    const options = request.options ?? {};

    const server = await createOpencodeServer({
      hostname: asString(options.hostname),
      port: asNumber(options.port),
      timeout: asNumber(options.serverTimeoutMs) ?? 20_000,
      config:
        (options.serverConfig && typeof options.serverConfig === "object"
          ? (options.serverConfig as Record<string, unknown>)
          : undefined) as never,
    });

    try {
      const client = createOpencodeClient({
        baseUrl: server.url,
        directory: request.projectRoot,
      });

      const session = unwrapResponse<Session>(
        await client.session.create({
          body: {
            title: `metaloop-${request.role}-${Date.now()}`,
          },
        }),
        "session.create",
      );

      const model = parseModel(request.model, asString(options.providerID));

      const promptResult = unwrapResponse<{ info: unknown; parts: Part[] }>(
        await client.session.prompt({
          path: { id: session.id },
          body: {
            model,
            parts: [
              {
                type: "text",
                text: request.prompt,
              },
            ],
          },
        }),
        "session.prompt",
      );

      let text = extractText(promptResult.parts);

      if (!text) {
        const timeoutMs = asNumber(options.responseTimeoutMs) ?? 300_000;
        await waitForSessionIdle(client, session.id, timeoutMs);

        const messages = unwrapResponse<Array<{ info: { role: string }; parts: Part[] }>>(
          await client.session.messages({
            path: { id: session.id },
            query: { limit: 50 },
          }),
          "session.messages",
        );

        const latestAssistant = [...messages].reverse().find((item) => item.info.role === "assistant");
        text = latestAssistant ? extractText(latestAssistant.parts) : "";
      }

      if (!text) {
        throw new Error("OpenCode returned an empty assistant response.");
      }

      return {
        text,
      };
    } finally {
      server.close();
    }
  }
}
