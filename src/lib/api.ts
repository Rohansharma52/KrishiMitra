export class RequestError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new RequestError(0, "offline", navigator.onLine ? "The server is not answering. Please try again." : "You are offline. Check your internet connection.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new RequestError(response.status, data?.error?.code ?? "unknown", data?.error?.message ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");
