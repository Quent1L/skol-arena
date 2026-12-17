-- What an AI connected through /mcp may do, per role and per user. No row = the default.
CREATE TABLE IF NOT EXISTS "mcp_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "role" "user_role",
  "user_id" uuid REFERENCES "app_users"("id") ON DELETE cascade,
  "permission" text NOT NULL,
  "allowed" boolean NOT NULL,
  "updated_by" uuid REFERENCES "app_users"("id") ON DELETE set null,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "mcp_permissions_role_or_user" CHECK (num_nonnulls("role", "user_id") = 1),
  CONSTRAINT "mcp_permissions_role_permission_unique" UNIQUE ("role", "permission"),
  CONSTRAINT "mcp_permissions_user_permission_unique" UNIQUE ("user_id", "permission")
);
--> statement-breakpoint
-- Personal tokens. Only their SHA-256 is kept.
CREATE TABLE IF NOT EXISTS "mcp_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "app_users"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "token_hash" text NOT NULL UNIQUE,
  "scopes" text[] NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "last_used_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mcp_tokens_user_idx" ON "mcp_tokens" ("user_id");
--> statement-breakpoint
-- Messages written without a proposal, so each write can be undone.
CREATE TABLE IF NOT EXISTS "rule_changes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "rule_id" uuid REFERENCES "rules"("id") ON DELETE set null,
  "before" jsonb,
  "after" jsonb NOT NULL,
  "source" text NOT NULL,
  "created_by" uuid NOT NULL REFERENCES "app_users"("id") ON DELETE restrict,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rule_changes_created_idx" ON "rule_changes" ("created_at" DESC);
