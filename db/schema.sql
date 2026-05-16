CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL DEFAULT '__legacy__',
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('rss', 'reddit', 'google-news', 'bing-news', 'reddit-search')),
  category TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  topic_id INTEGER REFERENCES topics(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS raw_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES sources(id),
  headline TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  snippet TEXT,
  published_at TEXT,
  ingested_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clusters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_headline TEXT NOT NULL,
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  source_count INTEGER NOT NULL DEFAULT 1,
  velocity REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cluster_items (
  cluster_id INTEGER NOT NULL REFERENCES clusters(id),
  raw_item_id INTEGER NOT NULL REFERENCES raw_items(id),
  PRIMARY KEY (cluster_id, raw_item_id)
);

CREATE TABLE IF NOT EXISTS topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  keywords TEXT NOT NULL,
  alert_level INTEGER NOT NULL DEFAULT 3 CHECK (alert_level BETWEEN 1 AND 5),
  discovery_status TEXT NOT NULL DEFAULT 'idle' CHECK (discovery_status IN ('idle','pending','running','done','failed')),
  discovery_last_run_at TEXT
);

CREATE TABLE IF NOT EXISTS source_discovery_jobs (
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

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  cluster_id INTEGER NOT NULL REFERENCES clusters(id),
  topic_id INTEGER NOT NULL REFERENCES topics(id),
  sent_at TEXT NOT NULL DEFAULT (datetime('now')),
  channel TEXT,
  acted_on INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_settings (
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

CREATE TABLE IF NOT EXISTS content_channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  instructions TEXT NOT NULL,
  include_in_alerts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  title TEXT,
  window_hours INTEGER NOT NULL DEFAULT 24,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  tools_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, id);

CREATE TABLE IF NOT EXISTS content_skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS content_channel_skills (
  channel_id INTEGER NOT NULL REFERENCES content_channels(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES content_skills(id) ON DELETE CASCADE,
  PRIMARY KEY (channel_id, skill_id)
);

CREATE TABLE IF NOT EXISTS topic_channels (
  topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  channel_id INTEGER NOT NULL REFERENCES content_channels(id) ON DELETE CASCADE,
  PRIMARY KEY (topic_id, channel_id)
);
CREATE INDEX IF NOT EXISTS idx_topic_channels_channel ON topic_channels(channel_id);

CREATE TABLE IF NOT EXISTS ai_usage (
  user_id TEXT NOT NULL,
  hour_bucket TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, hour_bucket)
);
