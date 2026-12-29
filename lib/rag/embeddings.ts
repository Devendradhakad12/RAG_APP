import { embedWithSarvam } from "@/lib/rag/sarvamApi";

export async function embedText(text: string): Promise<number[]> {
  const [embedding] = await embedWithSarvam([text], "query");
  return embedding;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  return embedWithSarvam(texts, "document");
}
