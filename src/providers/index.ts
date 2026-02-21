import type { AgentProvider, ProviderName } from "../types.js";
import { ClaudeProvider } from "./claude.js";
import { CodexProvider } from "./codex.js";
import { OpencodeProvider } from "./opencode.js";

export function createProvider(providerName: ProviderName): AgentProvider {
  switch (providerName) {
    case "claude":
      return new ClaudeProvider();
    case "codex":
      return new CodexProvider();
    case "opencode":
      return new OpencodeProvider();
    default: {
      const exhaustive: never = providerName;
      throw new Error(`Unsupported provider: ${exhaustive as string}`);
    }
  }
}
