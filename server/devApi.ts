import { existsSync } from "node:fs";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";
import type { ApiHandler, ApiRequest, ApiResponse } from "../api/_lib/http";

/** Serves the api/ folder during `npm run dev` the way Vercel does in production. */
export function devApi(): Plugin {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, server.config.root, ""), { ...process.env });
      server.middlewares.use(async (rawReq, rawRes, next) => {
        const url = new URL(rawReq.url ?? "/", "http://localhost");
        if (!url.pathname.startsWith("/api/")) return next();
        const segments = url.pathname.slice(5).split("/");
        const query: ApiRequest["query"] = Object.fromEntries(url.searchParams);
        let file = path.join(server.config.root, "api", `${segments.join("/")}.ts`);
        if (segments.length === 2) {
          const name = segments[0] === "auth" ? "action" : "task";
          query[name] = segments[1];
          file = path.join(server.config.root, "api", segments[0], `[${name}].ts`);
        }
        const req = rawReq as ApiRequest;
        const res = rawRes as ApiResponse;
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (body) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(body)); return res; };
        if (segments.some((segment) => segment.startsWith("_")) || !existsSync(file)) return res.status(404).json({ error: { code: "not_found", message: "Not found" } });
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const body = Buffer.concat(chunks).toString();
        try { req.body = body ? JSON.parse(body) : undefined; } catch { return res.status(400).json({ error: { code: "bad_json", message: "Bad JSON" } }); }
        req.query = query;
        const module = await server.ssrLoadModule(file);
        await (module.default as ApiHandler)(req, res);
      });
    },
  };
}
