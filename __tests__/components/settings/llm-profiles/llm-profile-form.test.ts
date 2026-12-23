import { describe, expect, it } from "vitest";
import { buildProfileLlmConfig } from "#/components/features/settings/llm-profiles/llm-profile-form";
import { LLM_PROVIDER_CONNECTION_KEY } from "#/constants/llm-provider-connection";

const baseOptions = {
  supportsConnections: false,
  isCloud: false,
} as const;

describe("buildProfileLlmConfig", () => {
  it("preserves the Base URL when the OpenAI Compatible model changes in Basic view", () => {
    // Arrange / Act
    const { llmConfig } = buildProfileLlmConfig({
      baseConfig: {
        model: "openai/old-model",
        base_url: "https://api.arena.ai/v1",
        api_key: "gAAAA_encrypted_key",
      },
      dirtyLlm: {
        model: "openai/new-model",
        base_url: "https://api.arena.ai/v1",
        api_key: "sk-arena-key",
      },
      values: {
        "llm.model": "openai/new-model",
        "llm.base_url": "https://api.arena.ai/v1",
        "llm.api_key": "sk-arena-key",
        [LLM_PROVIDER_CONNECTION_KEY]: "",
      },
      view: "basic",
      ...baseOptions,
      isOpenAiCompatible: true,
    });

    // Assert
    expect(llmConfig.model).toBe("openai/new-model");
    expect(llmConfig.base_url).toBe("https://api.arena.ai/v1");
    expect(llmConfig.api_key).toBe("sk-arena-key");
  });

  it("drops the hidden Base URL when a standard provider model changes in Basic view", () => {
    // Arrange / Act
    const { llmConfig } = buildProfileLlmConfig({
      baseConfig: {
        model: "openhands/old-model",
        base_url: "https://stale.example.com/v1",
        api_key: "gAAAA_encrypted_key",
      },
      dirtyLlm: { model: "openhands/new-model" },
      values: {
        "llm.model": "openhands/new-model",
        "llm.base_url": "https://stale.example.com/v1",
        "llm.api_key": "",
        [LLM_PROVIDER_CONNECTION_KEY]: "",
      },
      view: "basic",
      ...baseOptions,
    });

    // Assert
    expect(llmConfig.model).toBe("openhands/new-model");
    expect(llmConfig).not.toHaveProperty("base_url");
  });
});
