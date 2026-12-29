const SARVAM_API_BASE = "https://api.sarvam.ai/v2";
const CHAT_MODEL = "sarvam-105b";
const EMBEDDING_MODEL = "embeddinggemma-2";

function getApiKey() {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) throw new Error("Set SARVAM_API_KEY in your environment before using the RAG app.");
  return apiKey;
}

async function postSarvam(path: string, body: unknown) {
  const response = await fetch(`${SARVAM_API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": getApiKey() },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 402 && errorText.includes("insufficient_quota_error")) {
      throw new Error("Your Sarvam AI account has no API credits. Add credits in the Sarvam dashboard, then try again.");
    }
    throw new Error(`Sarvam API request failed: ${response.status} ${errorText}`);
  }
  return response.json() as Promise<Record<string, unknown>>;
}

export async function generateWithSarvam(prompt: string): Promise<string> {
  const payload = await postSarvam("/chat/completions", {
    model: CHAT_MODEL,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.2,
    reasoning_effort: "medium",
    max_tokens: 2048,
  });
  const choices = payload.choices as Array<{
    message?: { content?: unknown; reasoning_content?: unknown };
    finish_reason?: unknown;
  }> | undefined;
  const choice = choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    const finishReason = typeof choice?.finish_reason === "string"
      ? ` (finish reason: ${choice.finish_reason})`
      : "";
    throw new Error(`Sarvam returned no visible answer${finishReason}. Try again, or reduce the document context.`);
  }
  return content.trim();
}

export async function embedWithSarvam(texts: string[], task: "document" | "query"): Promise<number[][]> {
  if (!texts.length) return [];
  const input = texts.map((text) => task === "query"
    ? `task: search result | query: ${text}`
    : `title: none | text: ${text}`);
  const payload = await postSarvam("/embeddings", { model: EMBEDDING_MODEL, input });
  const data = payload.data as Array<{ index?: number; embedding?: unknown }> | undefined;
  if (!Array.isArray(data) || data.length !== texts.length) throw new Error("Sarvam returned an invalid embeddings response.");
  return [...data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((item) => {
    if (!Array.isArray(item.embedding) || !item.embedding.every((value) => typeof value === "number")) {
      throw new Error("Sarvam returned an invalid embedding vector.");
    }
    return item.embedding as number[];
  });
}
