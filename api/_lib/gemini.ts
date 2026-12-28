import { ApiError } from "./http.js";

/**
 * Google retires model names (gemini-2.0-flash stopped working on 1 June 2026),
 * so several are tried in order and the list can be changed with GEMINI_MODELS.
 */
const DEFAULT_MODELS = "gemini-3.6-flash,gemini-3.1-flash-lite,gemini-flash-latest";
/** Google Search is not in the free plan of the Gemini 3 models, so searches try the older ones first. */
const SEARCH_MODELS = "gemini-2.5-flash,gemini-2.5-flash-lite";
const TOTAL_BUDGET_MS = 50_000;

const list = (value: string | undefined) => (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
const keys = () => list(process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY);
export const hasGemini = () => keys().length > 0;

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
export interface Content { role: "user" | "model"; parts: Part[] }
export interface Source { title: string; url: string }

export interface GenerateOptions {
  system: string;
  contents: Content[];
  /** Ask for JSON matching this schema. Cannot be combined with search on every model. */
  schema?: object;
  search?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Prefer the small model for simple, high-volume work. */
  light?: boolean;
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
}

export async function generate(options: GenerateOptions): Promise<{ text: string; sources: Source[] }> {
  const apiKeys = keys();
  if (!apiKeys.length) throw new ApiError(503, "ai_not_configured", "The AI assistant is not set up on this server yet");

  const models = list(process.env.GEMINI_MODELS || (options.search ? `${SEARCH_MODELS},${DEFAULT_MODELS}` : DEFAULT_MODELS));
  if (options.light) models.sort((a, b) => Number(b.includes("lite")) - Number(a.includes("lite")));

  const base = {
    systemInstruction: { parts: [{ text: options.system }] },
    contents: options.contents,
    ...(options.search ? { tools: [{ google_search: {} }] } : {}),
  };
  const generationConfig = {
    temperature: options.temperature ?? 0.4,
    maxOutputTokens: options.maxTokens ?? 4096,
    ...(options.schema && !options.search ? { responseMimeType: "application/json", responseSchema: options.schema } : {}),
  };

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let quota = false;
  for (const model of models) {
    for (const key of apiKeys) {
      for (const thinking of [true, false]) {
        const remaining = deadline - Date.now();
        if (remaining < 2_000) throw new ApiError(504, "ai_timeout", "The AI is taking too long. Please try again.");
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            ...base,
            generationConfig: { ...generationConfig, ...(thinking ? { thinkingConfig: { thinkingLevel: "low" } } : {}) },
          }),
          signal: AbortSignal.timeout(Math.min(remaining, 30_000)),
        }).catch((error) => {
          console.error(`${model} unreachable`, error?.name);
          return null;
        });
        if (!response) break;
        if (response.ok) {
          const candidate = ((await response.json()) as GeminiResponse).candidates?.[0];
          const text = (candidate?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? "").join("").trim();
          if (!text) break;
          const sources = (candidate?.groundingMetadata?.groundingChunks ?? [])
            .flatMap(({ web }) => (web?.uri ? [{ title: web.title || web.uri, url: web.uri }] : []))
            .filter((source, index, all) => all.findIndex((other) => other.title === source.title) === index);
          return { text, sources };
        }
        const detail = (await response.text().catch(() => "")).slice(0, 300);
        console.warn(`${model} answered ${response.status}`, detail);
        if (response.status === 429) quota = true;
        // Some models reject thinkingLevel with 400; every other failure moves on.
        if (response.status !== 400) break;
      }
    }
  }
  if (quota && options.search) throw new ApiError(429, "search_unavailable", "AI search is not available right now. Use the official list for your state, linked above.");
  if (quota) throw new ApiError(429, "ai_quota", "The free AI limit is used up for now. Please try again later.");
  throw new ApiError(502, "ai_failed", "The AI could not answer. Please try again.");
}

/** Reads the first complete JSON value from a model reply that may include prose or code fences. */
export function extractJson(text: string): unknown {
  const start = text.search(/[[{]/);
  if (start >= 0) {
    const close = text[start] === "[" ? "]" : "}";
    for (let end = text.lastIndexOf(close); end > start; end = text.lastIndexOf(close, end - 1)) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        // Keep looking for an earlier closing bracket.
      }
    }
  }
  throw new ApiError(502, "ai_unreadable", "The AI sent an answer that could not be read. Please try again.");
}
