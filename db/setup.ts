import Database from "better-sqlite3";
import { mkdirSync, readFileSync } from "fs";
import { dirname, join } from "path";

const DB_PATH = process.env.DB_PATH || join(__dirname, "trend-radar.db");
const SCHEMA_PATH = join(__dirname, "schema.sql");

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Run schema
const schema = readFileSync(SCHEMA_PATH, "utf-8");
db.exec(schema);
console.log("✓ Created tables: sources, raw_items, clusters, cluster_items, topics, alerts, user_settings, content_channels, chat_sessions, chat_messages");

// Migrate: add google-news type and topic_id to existing sources table
const cols = db.prepare("PRAGMA table_info(sources)").all() as { name: string }[];
if (!cols.some((c) => c.name === "topic_id")) {
  db.pragma("foreign_keys = OFF");
  db.exec(`
    BEGIN;
    CREATE TABLE sources_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('rss', 'reddit', 'google-news')),
      category TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      topic_id INTEGER REFERENCES topics(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO sources_new (id, name, url, type, category, active, created_at)
      SELECT id, name, url, type, category, active, created_at FROM sources;
    DROP TABLE sources;
    ALTER TABLE sources_new RENAME TO sources;
    COMMIT;
  `);
  db.pragma("foreign_keys = ON");
  console.log("✓ Migrated sources: added google-news type and topic_id column");
}

// Migrate: expand sources.type CHECK to allow bing-news + reddit-search.
// Detect by inspecting the stored CREATE TABLE SQL; rebuild table if the new types aren't there.
const sourcesSql = db
  .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='sources'")
  .get() as { sql: string } | undefined;
if (sourcesSql && !sourcesSql.sql.includes("bing-news")) {
  db.pragma("foreign_keys = OFF");
  db.exec(`
    BEGIN;
    CREATE TABLE sources_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('rss', 'reddit', 'google-news', 'bing-news', 'reddit-search')),
      category TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      topic_id INTEGER REFERENCES topics(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO sources_new (id, name, url, type, category, active, topic_id, created_at)
      SELECT id, name, url, type, category, active, topic_id, created_at FROM sources;
    DROP TABLE sources;
    ALTER TABLE sources_new RENAME TO sources;
    COMMIT;
  `);
  db.pragma("foreign_keys = ON");
  console.log("✓ Migrated sources: expanded type CHECK to include bing-news + reddit-search");
}

const clusterCols = db.prepare("PRAGMA table_info(clusters)").all() as { name: string }[];
if (!clusterCols.some((c) => c.name === "velocity")) {
  db.exec("ALTER TABLE clusters ADD COLUMN velocity REAL NOT NULL DEFAULT 0");
  console.log("✓ Migrated clusters: added velocity column (default 0)");
}

const settingsCols = db.prepare("PRAGMA table_info(user_settings)").all() as { name: string }[];
if (!settingsCols.some((c) => c.name === "email")) {
  db.exec("ALTER TABLE user_settings ADD COLUMN email TEXT");
  console.log("✓ Migrated user_settings: added email column (nullable)");
}

const topicColsRound2 = db.prepare("PRAGMA table_info(topics)").all() as { name: string }[];
if (!topicColsRound2.some((c) => c.name === "discovery_status")) {
  db.exec(
    "ALTER TABLE topics ADD COLUMN discovery_status TEXT NOT NULL DEFAULT 'idle' " +
    "CHECK (discovery_status IN ('idle','pending','running','done','failed'))"
  );
  console.log("✓ Migrated topics: added discovery_status column (default 'idle')");
}
if (!topicColsRound2.some((c) => c.name === "discovery_last_run_at")) {
  db.exec("ALTER TABLE topics ADD COLUMN discovery_last_run_at TEXT");
  console.log("✓ Migrated topics: added discovery_last_run_at column (nullable)");
}

const discoveryJobsTable = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='source_discovery_jobs'")
  .get();
if (!discoveryJobsTable) {
  db.exec(`
    CREATE TABLE source_discovery_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic_id INTEGER NOT NULL REFERENCES topics(id),
      status TEXT NOT NULL CHECK (status IN ('pending','running','done','failed')),
      started_at TEXT,
      finished_at TEXT,
      feeds_found INTEGER NOT NULL DEFAULT 0,
      feeds_added INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_discovery_jobs_topic ON source_discovery_jobs(topic_id, id);
  `);
  console.log("✓ Created source_discovery_jobs table");
}

// Migrate: collapse legacy (priority, sensitivity) into a single alert_level (1..5).
// Mapping: core+aggressive→5, core+balanced→4, core+relaxed→3,
//          *+aggressive→4, *+balanced→3, *+relaxed→2.
const topicColsFinal = db.prepare("PRAGMA table_info(topics)").all() as { name: string }[];
const hasAlertLevel = topicColsFinal.some((c) => c.name === "alert_level");
const hasLegacyPriority = topicColsFinal.some((c) => c.name === "priority");
const hasLegacySensitivity = topicColsFinal.some((c) => c.name === "sensitivity");

if (!hasAlertLevel || hasLegacyPriority || hasLegacySensitivity) {
  const levelExpr = hasLegacyPriority && hasLegacySensitivity
    ? `CASE
         WHEN priority = 'core' AND sensitivity = 'aggressive' THEN 5
         WHEN priority = 'core' AND sensitivity = 'balanced'   THEN 4
         WHEN priority = 'core' AND sensitivity = 'relaxed'    THEN 3
         WHEN sensitivity = 'aggressive' THEN 4
         WHEN sensitivity = 'balanced'   THEN 3
         WHEN sensitivity = 'relaxed'    THEN 2
         ELSE 3
       END`
    : hasLegacySensitivity
      ? `CASE
           WHEN sensitivity = 'aggressive' THEN 4
           WHEN sensitivity = 'balanced'   THEN 3
           WHEN sensitivity = 'relaxed'    THEN 2
           ELSE 3
         END`
      : `3`;

  db.pragma("foreign_keys = OFF");
  db.exec(`
    BEGIN;
    CREATE TABLE topics_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      keywords TEXT NOT NULL,
      alert_level INTEGER NOT NULL DEFAULT 3 CHECK (alert_level BETWEEN 1 AND 5),
      discovery_status TEXT NOT NULL DEFAULT 'idle' CHECK (discovery_status IN ('idle','pending','running','done','failed')),
      discovery_last_run_at TEXT
    );
    INSERT INTO topics_new (id, name, keywords, alert_level, discovery_status, discovery_last_run_at)
      SELECT
        id, name, keywords,
        ${levelExpr} AS alert_level,
        discovery_status, discovery_last_run_at
      FROM topics;
    DROP TABLE topics;
    ALTER TABLE topics_new RENAME TO topics;
    COMMIT;
  `);
  db.pragma("foreign_keys = ON");
  console.log("✓ Migrated topics: collapsed priority+sensitivity into alert_level (1..5)");
}

// Multi-tenancy migration: add user_id to user-scoped tables for existing DBs.
// New schema (above) already has user_id columns; this catches legacy DBs.
const LEGACY_USER = "__legacy__";
const scopedTables = ["topics", "alerts", "chat_sessions", "content_channels", "content_skills", "sources"];

for (const table of scopedTables) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === "user_id")) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN user_id TEXT NOT NULL DEFAULT '${LEGACY_USER}'`);
    console.log(`✓ Migrated ${table}: added user_id column (legacy rows backfilled to '${LEGACY_USER}')`);
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_user ON ${table}(user_id)`);
}

// Backfill sources.user_id from topic_id ownership. Sources auto-created by
// syncAggregators or AI source-discovery BEFORE the per-user-sources change
// landed got tagged '__legacy__' by the column default; re-attribute them to
// their topic's owner so users don't lose access to feeds they created.
const sourcesBackfill = db.prepare(
  `UPDATE sources
   SET user_id = (SELECT user_id FROM topics WHERE topics.id = sources.topic_id)
   WHERE topic_id IS NOT NULL
     AND user_id = '${LEGACY_USER}'
     AND (SELECT user_id FROM topics WHERE topics.id = sources.topic_id) IS NOT NULL
     AND (SELECT user_id FROM topics WHERE topics.id = sources.topic_id) <> '${LEGACY_USER}'`
).run();
if (sourcesBackfill.changes > 0) {
  console.log(`✓ Backfilled sources.user_id from topic ownership: ${sourcesBackfill.changes} rows`);
}

// user_settings: rebuild legacy singleton (id=1 PK) into per-user (user_id PK)
const userSettingsCols = db.prepare("PRAGMA table_info(user_settings)").all() as { name: string }[];
const settingsHasIdCol = userSettingsCols.some((c) => c.name === "id");

if (settingsHasIdCol) {
  db.pragma("foreign_keys = OFF");
  db.exec(`
    BEGIN;
    CREATE TABLE user_settings_new (
      user_id TEXT PRIMARY KEY,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      email TEXT,
      quiet_from TEXT,
      quiet_to TEXT,
      slack_webhook_url TEXT,
      paused INTEGER NOT NULL DEFAULT 0,
      digest_enabled INTEGER NOT NULL DEFAULT 1,
      digest_time TEXT NOT NULL DEFAULT '07:00',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO user_settings_new (user_id, timezone, email, quiet_from, quiet_to, slack_webhook_url, paused, digest_enabled, digest_time, updated_at)
      SELECT '${LEGACY_USER}', timezone, email, quiet_from, quiet_to, slack_webhook_url, paused, digest_enabled, digest_time, updated_at FROM user_settings;
    DROP TABLE user_settings;
    ALTER TABLE user_settings_new RENAME TO user_settings;
    COMMIT;
  `);
  db.pragma("foreign_keys = ON");
  console.log("✓ Migrated user_settings: rebuilt singleton into per-user (legacy row backfilled)");
}

// Diagnostic: surface user_settings state on each boot so we can tell from
// Railway logs whether emails survive deploys. No PII logged.
const settingsSnapshot = db
  .prepare(
    "SELECT COUNT(*) AS rows, SUM(CASE WHEN email IS NOT NULL AND email != '' THEN 1 ELSE 0 END) AS with_email FROM user_settings"
  )
  .get() as { rows: number; with_email: number };
console.log(
  `[diag] user_settings: ${settingsSnapshot.rows} row(s), ${settingsSnapshot.with_email} with email`
);

console.log(`\n✓ Database ready at ${DB_PATH}`);
db.close();
