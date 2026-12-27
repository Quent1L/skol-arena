import type { Context, Next } from "hono";
import { assertPlayerVisible } from "../services/visibility";
import { resolveOptionalViewer } from "./auth";

/** Answers 404 on a player's route when the caller shares no competition or organization with them. */
export function requirePlayerAccess(param = "id") {
  return async (c: Context, next: Next) => {
    await assertPlayerVisible(c.req.param(param)!, await resolveOptionalViewer(c));
    await next();
  };
}
