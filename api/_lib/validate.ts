import type { ZodTypeAny, z } from "zod";
import { ApiError } from "./http.js";

export function parse<S extends ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new ApiError(400, "invalid_input", issue.message);
}
