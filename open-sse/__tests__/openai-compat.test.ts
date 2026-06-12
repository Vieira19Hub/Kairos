import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { fetch } from "undici";

const BASE_URL = process.env.OPENAI_COMPAT_TEST_URL || "http://localhost:20128";

describe.skip("OpenAI Compatibility Suite", () => {
  const apiKey = "test-key";
  let server: Awaited<ReturnType<typeof import("../testServer")>> | null = null;

  beforeAll(async () => {
    // In real tests, start a mock server
  });

  afterAll(async () => {
    // Cleanup
  });

  describe("POST /v1/chat/completions", () => {
    it("should handle non-streaming request", async () => {
      const response = await fetch(`${BASE_URL}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [{ role: "user", content: "Hello" }],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty("choices");
      expect(data).toHaveProperty("usage");
      expect(data.choices[0]).toHaveProperty("message");
    });

    it("should handle streaming request", async () => {
      const response = await fetch(`${BASE_URL}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [{ role: "user", content: "Count to 3" }],
          stream: true,
        }),
      });

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("text/event-stream");

      const body = response.body;
      const reader = body?.getReader();
      expect(reader).toBeDefined();

      let chunkCount = 0;
      const decoder = new TextDecoder();
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value);
          if (text.includes("data:")) chunkCount++;
        }
      }
      expect(chunkCount).toBeGreaterThan(0);
    });

    it("should return error in OpenAI format", async () => {
      const response = await fetch(`${BASE_URL}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "invalid-model",
          messages: [{ role: "user", content: "test" }],
        }),
      });

      const data = await response.json();
      expect(data).toHaveProperty("error");
      expect(data.error).toHaveProperty("message");
      expect(data.error).toHaveProperty("type");
      expect(data.error).toHaveProperty("code");
      expect(data.error).toHaveProperty("param");
    });
  });

  describe("GET /v1/models", () => {
    it("should return valid model list", async () => {
      const response = await fetch(`${BASE_URL}/v1/models`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty("data");
      expect(Array.isArray(data.data)).toBe(true);
      if (data.data.length > 0) {
        expect(data.data[0]).toHaveProperty("id");
        expect(data.data[0]).toHaveProperty("object");
        expect(data.data[0]).toHaveProperty("created");
      }
    });
  });
});
