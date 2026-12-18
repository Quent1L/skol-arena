import type { Context, Next } from "hono";
import { z } from "zod";
import { cors } from "hono/cors";
import { serveStatic, upgradeWebSocket, websocket } from "hono/bun";
import type { WSContext } from "hono/ws";
import { HTTPException } from "hono/http-exception";
import { auth } from "./config/auth";
import { buildVersionApp } from "./api/build";
import { assertEveryVersionMounted } from "./api/registry";
import { mountApiDocs } from "./api/openapi";
import { INTERNAL_PREFIX, PUBLIC_PREFIX, UNSUPPORTED_VERSION_PATH, withApiVersion } from "./api/dispatch";
import { API_VERSIONS, API_VERSION_REQUEST_HEADER, API_VERSION_RESPONSE_HEADER } from "./api/versions";
import { BadRequestError, ErrorCode } from "./types/errors";
import { addUserContext } from "./middleware/auth";
import { errorHandler } from "./middleware/error";
import { spaSecurityHeaders } from "./middleware/security-headers";
import { i18nMiddleware } from "./middleware/i18n";
import { createAppHonoOptional } from "./types/hono";
import { webSocketService } from "./services/websocket.service";
import { emailService } from "./services/email.service";
import { userService } from "./services/user.service";
import { tournamentService } from "./services/tournament.service";
import { startJobScheduler } from "./jobs/scheduler";
import { socketAddressOf, withResolvedClientIp } from "./utils/client-ip";
import { normalizeAuthRateLimitResponse } from "./utils/auth-rate-limit";
import { runMigrations } from "./utils/migrate";
import { detectAccentFolding } from "./utils/accent-folding";
import { initializeAdminIfNeeded } from "./utils/init-admin";
import { initializeDemoDataIfRequested } from "./utils/init-demo-data";
import { clearStaleRecalcMarkers, recalculateOutdatedRankedSeasons } from "./utils/init-mmr-engine";
import { logger } from "./utils/logger";
import { run, type Runner } from "graphile-worker";
import { taskList } from "./workers/mmr-recalculation.worker";
import { migrateStoredRules } from "./services/rules-migration.service";
import { initAvatarStorage } from "./storage";
import { avatarStorageMigrationService } from "./services/avatar-storage-migration.service";
import avatarFiles from "./routes/avatar-files.route";
import mcp from "./routes/mcp.route";
import { isMcpOAuthAvailable } from "./config/mcp";

await runMigrations();
// After migrations: 0085 may have been allowed to skip `unaccent`; logs a warning if so.
await detectAccentFolding();
// Rules are data, so they migrate like the schema does: forward-only, at startup,
// before anything can read or validate them against the current fact catalog.
await migrateStoredRules();
// Fails the boot when a filesystem avatar store is missing its volume or is read-only.
// Ahead of the demo data, which uploads avatars.
await initAvatarStorage();
// Before the bootstrap admin: the demo brings its own super admin.
await initializeDemoDataIfRequested();
await initializeAdminIfNeeded();
// Avatars left in another store after AVATAR_STORAGE changed: warns, never blocks.
await avatarStorageMigrationService.detectMismatch();

// Non-blocking canary: surfaces a broken SMTP setup at boot instead of at the first
// password reset. verifyConnection() swallows its own error and returns false.
if (!process.env.SMTP_HOST) {
  logger.warn("SMTP_HOST not set — password reset emails cannot be sent");
} else {
  void emailService.verifyConnection().then((ok) => {
    if (!ok) {
      logger.warn("SMTP unreachable — password reset emails will fail");
    }
  });
}

let workerRunner: Runner | null = null;
try {
  workerRunner = await run({
    connectionString: process.env.DATABASE_URL!,
    taskList,
    // No cron jobs: an explicit empty list stops the worker probing for a
    // `./crontab` file and logging "cron is disabled" on every boot.
    parsedCronItems: [],
    concurrency: 1,
  });
  logger.info("Graphile Worker started");

  // Queued only once the worker is up, and non-blocking: a season replay must
  // never hold the server off its port, and a failure here leaves the stamps
  // untouched so the next boot retries.
  void recalculateOutdatedRankedSeasons().catch((err) =>
    logger.error({ err }, "Failed to queue the MMR engine upgrade recalculation"),
  );

  // A worker that died mid-replay leaves its competition flagged as recalculating.
  void clearStaleRecalcMarkers().catch((err) =>
    logger.error({ err }, "Failed to clear abandoned recalculation markers"),
  );
} catch (err) {
  logger.error({ err }, "Failed to start Graphile Worker — MMR jobs will not be processed");
}

/**
 * What a client may send over the socket. The browser WebSocket API cannot carry
 * headers, so nothing upstream validates this frame — it arrives exactly as typed.
 */
const wsClientMessageSchema = z.object({
  event: z.enum(["subscribe_tournament", "unsubscribe_tournament"]),
  tournamentId: z.uuid(),
});

const app = createAppHonoOptional();

// HTTP request logger middleware - logs at debug level.
// Matches both prefixes: version negotiation rewrites /api/... to the internal
// per-version mount before Hono ever sees the request.
app.use(`${PUBLIC_PREFIX}/*`, requestLogger);
app.use(`${INTERNAL_PREFIX}/*`, requestLogger);

async function requestLogger(c: Context, next: Next) {
  const method = c.req.method;
  const path = c.req.path;
  logger.debug(`<-- ${method} ${path}`);
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  logger.debug(`--> ${method} ${path} ${c.res.status} ${ms}ms`);
}

// In production the frontend is normally served by this same process, so its origin
// is the app's own URL. Only an API-only container (empty FRONTEND_BUILD_PATH) serving
// a frontend hosted elsewhere needs FRONTEND_URL: say so at boot rather than leaving it
// to be diagnosed from the browser console.
const productionFrontendOrigin =
  process.env.FRONTEND_URL || process.env.BETTER_AUTH_URL || process.env.BASE_URL || "http://localhost:3000";
if (process.env.NODE_ENV === "production" && !process.env.FRONTEND_URL && !process.env.FRONTEND_BUILD_PATH) {
  logger.warn(
    `FRONTEND_URL is not set while the frontend is served separately: CORS falls back to ${productionFrontendOrigin}, ` +
      "so requests from another origin will be refused.",
  );
}

// CORS configuration in development mode
app.use(
  "*",
  cors({
    origin: process.env.NODE_ENV === "production" ? productionFrontendOrigin : "http://localhost:5173",
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", API_VERSION_REQUEST_HEADER],
    // Without this the browser hides X-API-VERSION from page scripts entirely,
    // so a client could never read back the version it was actually served.
    // Retry-After joins it for the same reason: a throttled call has to be able to
    // tell the user how long to wait, and a header the browser hides is a header the
    // page does not have.
    exposeHeaders: [API_VERSION_RESPONSE_HEADER, "Retry-After"],
  }),
);

// Avatar images: registered ahead of the session and i18n middleware on purpose, see
// the route file. Exempt from version negotiation in api/dispatch.ts.
app.route("/api/avatars", avatarFiles);

// AI clients. Ahead of the session middleware too: it answers to its own tokens only.
app.route("/mcp", mcp);

// i18n middleware (must be before routes to set language)
app.use("*", i18nMiddleware);

// Middleware to set user and session from BetterAuth
app.use("*", addUserContext);

// OAuth discovery for AI clients, served by Better Auth's provider. Exempt from the API
// prefix: clients look for it at the site root. Without OAuth, a 404 rather than the SPA
// shell, which a client would read as a malformed discovery document.
app.get("/.well-known/*", async (c) => {
  if (!isMcpOAuthAvailable()) return c.text("Not found", 404);
  return auth.handler(c.req.raw);
});

// Better Auth 1.6 called back on /oauth2/callback/:id, the URL KEYCLOAK_* installs
// registered with their IdP (config/auth.ts keeps it as their redirect_uri). 1.7 answers
// on /callback/:id only: forward, query string included, so the IdP config stays as is.
app.get("/api/auth/oauth2/callback/:id", (c) => {
  const { search } = new URL(c.req.url);
  return c.redirect(`/api/auth/callback/${encodeURIComponent(c.req.param("id"))}${search}`, 302);
});

// The request is re-headed with the address this process resolved before Better Auth
// sees it: its rate limiter would otherwise read x-forwarded-for itself, and a caller
// who sends one can then decide which window everyone's sign-in attempts land in.
app.on(["POST", "GET"], "/api/auth/*", async (c) => {
  const response = await auth.handler(withResolvedClientIp(c.req.raw, socketAddressOf(c)));

  // Its throttle response is the one thing it answers that no client can use as it
  // stands — untyped body, no error code, non-standard delay header.
  return normalizeAuthRateLimitResponse(response);
});

// OpenAPI specs and the Scalar reference. Exempt from version negotiation: they
// describe the versions rather than living inside one.
mountApiDocs(app);

// Business routes live under the internal per-version prefix. Clients never see it:
// withApiVersion() rewrites /api/... onto it from the accept-version header, and
// refuses any request that tries to address it directly.
assertEveryVersionMounted();
for (const version of API_VERSIONS) {
  app.route(`${INTERNAL_PREFIX}/${version}`, buildVersionApp(version));
}

// Reached only through a rewrite, when accept-version names a version we do not
// serve. Throwing routes the refusal through errorHandler, so it gets the same
// translated envelope as every other failure.
app.all(UNSUPPORTED_VERSION_PATH, (c) => {
  throw new BadRequestError(ErrorCode.UNSUPPORTED_API_VERSION, {
    requested: c.req.header(API_VERSION_REQUEST_HEADER) ?? "",
    supported: API_VERSIONS.join(", "),
  });
});

app.get(
  "/api/ws",
  upgradeWebSocket(async (c) => {
    const user = c.get("user");
    const session = c.get("session");

    logger.debug(`[WS] Upgrade request - BetterAuth User: ${user?.id} Session: ${session?.id}`);

    if (!user) {
      logger.error("[WS] No user in context, rejecting connection");
      throw new HTTPException(401, { message: "Unauthorized" });
    }

    const appUserId = await userService.getOrCreateAppUser(user.id, user.name || user.email);

    logger.debug(`[WS] BetterAuth user ${user.id} mapped to App user ${appUserId}`);

    // hono/bun wraps the socket in a new WSContext on every event: the one from onOpen
    // is kept so close and unsubscribe find the object the service registered.
    let socket: WSContext;
    return {
      onOpen(_event, ws) {
        logger.debug(`[WS] App user ${appUserId} connected (BetterAuth: ${user.id})`);
        socket = ws;
        webSocketService.handleConnection(ws, appUserId);
      },
      async onMessage(event, _ws) {
        // Binary frames never carried JSON: they used to fail the parse below.
        if (typeof event.data !== "string") return;
        let raw: unknown;
        try {
          raw = JSON.parse(event.data);
        } catch {
          return;
        }

        const parsed = wsClientMessageSchema.safeParse(raw);
        if (!parsed.success) return;
        const msg = parsed.data;

        if (msg.event === "unsubscribe_tournament") {
          webSocketService.unsubscribeFromTournament(msg.tournamentId, socket);
          return;
        }

        // Subscribing is a read: it opens a feed of everything happening in that
        // competition, so it answers to the same rule as reading it over HTTP.
        // The protocol has no error channel, so a refusal is simply not subscribing.
        try {
          await tournamentService.assertCanAccess(msg.tournamentId, appUserId);
        } catch {
          logger.debug(`[WS] App user ${appUserId} refused subscription to ${msg.tournamentId}`);
          return;
        }
        webSocketService.subscribeToTournament(msg.tournamentId, socket);
      },
      onClose(_event, _ws) {
        logger.debug(`[WS] App user ${appUserId} disconnected`);
        webSocketService.handleClose(socket, appUserId);
      },
      onError(event, _ws) {
        logger.error(`[WS] Error for app user ${appUserId}: %o`, event);
      },
    };
  }),
);

// An unmatched API path must fail as an API path. Without this it falls through to
// the SPA catch-all below and answers 200 text/html, which reads to a client as a
// working endpoint returning nonsense. Registered after /api/ws so the upgrade
// route still wins.
const apiNotFound = (c: Context) => c.json({ error: { code: ErrorCode.NOT_FOUND, message: "Not found" } }, 404);

app.all(`${INTERNAL_PREFIX}/*`, apiNotFound);
app.all(`${PUBLIC_PREFIX}/*`, apiNotFound);

// Serve static files from frontend build directory
// Only serve if FRONTEND_BUILD_PATH is configured
const frontendBuildPath = process.env.FRONTEND_BUILD_PATH;
let _indexHtmlCache: string | null = null;
/** Everything vite emits under /assets/ carries a content hash, so it can never go stale. */
const isHashedAssetPath = (path: string): boolean => path.startsWith("/assets/");

if (frontendBuildPath) {
  app.use("/*", spaSecurityHeaders);

  // Serve static assets (JS, CSS, images…) — serveStatic calls next() when file not found
  app.use(
    "/*",
    serveStatic({
      root: frontendBuildPath,
      onFound: (_path, c) => {
        // index.html, sw.js, manifest.webmanifest and version.json must revalidate on every
        // load, otherwise a client can stay pinned to a deployment it has already replaced.
        c.header("Cache-Control", isHashedAssetPath(c.req.path) ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );

  // Reaching this point for a hashed asset means the file is genuinely gone (usually a client
  // still running a previous deployment). Answering with the SPA shell hands the browser HTML
  // where it expects a font or a script: fonts then fail to decode and render as tofu, and
  // scripts surface as "Unexpected token '<'". Fail honestly instead.
  app.use("/*", async (c, next) => {
    if (isHashedAssetPath(c.req.path)) return c.text("Not found", 404);
    return next();
  });

  // SPA fallback: all unmatched routes serve index.html (cached in memory)
  app.use("/*", async (c) => {
    if (_indexHtmlCache === null) {
      const indexFile = Bun.file(`${frontendBuildPath}/index.html`);
      if (!(await indexFile.exists())) {
        logger.error("index.html not found in: %s", frontendBuildPath);
        return c.text("Frontend not found", 404);
      }
      _indexHtmlCache = await indexFile.text();
    }
    c.header("Cache-Control", "no-cache");
    return c.html(_indexHtmlCache);
  });
} else {
  app.get("/", (c) => {
    return c.text("Hello Hono!");
  });
}

app.onError(errorHandler);

if (typeof process !== "undefined") {
  process.on("uncaughtException", (err: Error) => {
    logger.fatal(err, "UNCAUGHT EXCEPTION");
  });

  process.on("unhandledRejection", (reason: unknown, _promise: Promise<unknown>) => {
    logger.fatal({ reason }, "UNHANDLED PROMISE REJECTION");
  });

  process.on("SIGTERM", async () => {
    logger.info("SIGTERM received, shutting down gracefully");
    cronJob.stop();
    if (workerRunner) await workerRunner.stop();
    process.exit(0);
  });
}

logger.info("Hono server initialized");
logger.info("Log level: %s", logger.level);
logger.info("Error handler configured");
if (frontendBuildPath) {
  logger.info(`Static files serving enabled from: ${frontendBuildPath}`);
} else {
  logger.info("Static files serving disabled (FRONTEND_BUILD_PATH not set)");
}

// Start job scheduler for auto-finalization
const cronJob = startJobScheduler();

export default {
  fetch: withApiVersion(app.fetch),
  websocket,
};
