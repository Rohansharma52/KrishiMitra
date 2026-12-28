import type { IncomingMessage, ServerResponse } from "node:http";

/** The subset of Vercel's Node request/response helpers this API relies on. */
export interface ApiRequest extends IncomingMessage {
  query: Record<string, string | string[] | undefined>;
  body: unknown;
}
export interface ApiResponse extends ServerResponse {
  status(code: number): ApiResponse;
  json(body: unknown): ApiResponse;
}
export type ApiHandler = (req: ApiRequest, res: ApiResponse) => Promise<unknown>;

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const isProduction = () =>
  process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

export function clientIp(req: ApiRequest): string {
  const real = req.headers["x-real-ip"] ?? req.headers["x-forwarded-for"];
  const value = Array.isArray(real) ? real[0] : real;
  return value?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
}

export function param(req: ApiRequest, name: string): string {
  const value = req.query[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** Browsers send Origin on every cross-site write, so a mismatch is a forged request. */
function assertSameOrigin(req: ApiRequest) {
  const { origin, host } = req.headers;
  if (!origin || req.method === "GET") return;
  if (new URL(origin).host !== host) throw new ApiError(403, "bad_origin", "Request blocked");
}

export function handler(methods: string[], run: ApiHandler): ApiHandler {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method ?? "")) {
        res.setHeader("Allow", methods.join(", "));
        throw new ApiError(405, "method_not_allowed", "Method not allowed");
      }
      assertSameOrigin(req);
      if (!res.hasHeader("Cache-Control")) res.setHeader("Cache-Control", "no-store");
      await run(req, res);
    } catch (error) {
      if (error instanceof ApiError) {
        res.setHeader("Cache-Control", "no-store");
        return res.status(error.status).json({ error: { code: error.code, message: error.message } });
      }
      console.error(`${req.method} ${req.url} failed`, error);
      res.setHeader("Cache-Control", "no-store");
      return res.status(500).json({ error: { code: "internal", message: "Something went wrong on the server" } });
    }
  };
}
