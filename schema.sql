-- skyonstudio complete D1 database schema

-- 1. Users & Sessions (Auth)
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,          -- sha256 hex of the session token
  user_id    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);

-- 2. Campaigns (CSV File Ingestion)
CREATE TABLE IF NOT EXISTS campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  filename    TEXT NOT NULL UNIQUE,
  sector      TEXT DEFAULT 'general',
  total_leads INTEGER DEFAULT 0,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Leads (Contacts & AI Research)
CREATE TABLE IF NOT EXISTS leads (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id            INTEGER,
  raw_name               TEXT,
  business_name          TEXT NOT NULL,
  phone                  TEXT NOT NULL UNIQUE,
  display_phone          TEXT,
  sector                 TEXT DEFAULT 'general',
  category               TEXT,
  city                   TEXT DEFAULT 'Delhi NCR',
  locality               TEXT,
  address                TEXT,
  rating                 REAL DEFAULT 5.0,
  reviews_count          INTEGER DEFAULT 0,
  website                TEXT,
  maps_url               TEXT,
  brand_persona          TEXT,
  specialties_found      TEXT,
  research_notes         TEXT,
  custom_message         TEXT,
  research_source        TEXT,
  researched_at          DATETIME,
  status                 TEXT DEFAULT 'Pending',
  whatsapp_opt_in        INTEGER NOT NULL DEFAULT 0,
  whatsapp_opt_in_at     DATETIME,
  whatsapp_opt_in_source TEXT,
  sent_at                DATETIME,
  sender_id              TEXT,
  created_at             DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(campaign_id) REFERENCES campaigns(id)
);

CREATE INDEX IF NOT EXISTS idx_leads_phone    ON leads(phone);
CREATE INDEX IF NOT EXISTS idx_leads_status   ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_sector   ON leads(sector);
CREATE INDEX IF NOT EXISTS idx_leads_campaign ON leads(campaign_id);

-- 4. Dispatch Logs (Outreach Tracking)
CREATE TABLE IF NOT EXISTS dispatch_logs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id         INTEGER NOT NULL,
  sender_id       TEXT NOT NULL,
  phone           TEXT NOT NULL,
  business_name   TEXT,
  message_content TEXT,
  status          TEXT NOT NULL,
  error_message   TEXT,
  sent_at         DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(lead_id) REFERENCES leads(id)
);

-- 5. WhatsApp Senders Status
CREATE TABLE IF NOT EXISTS senders (
  sender_id         TEXT PRIMARY KEY,
  phone_number      TEXT,
  status            TEXT DEFAULT 'disconnected',
  qr_code_data_url  TEXT,
  pairing_code      TEXT,
  last_connected_at DATETIME,
  daily_cap         INTEGER DEFAULT 30,
  sent_today        INTEGER DEFAULT 0
);

-- 6. Inbox Conversations & Messages
CREATE TABLE IF NOT EXISTS conversations (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_wa_id   TEXT NOT NULL,
  contact_name    TEXT,
  phone_number_id TEXT NOT NULL,
  lead_id         INTEGER,
  last_message_at DATETIME NOT NULL,
  unread_count    INTEGER NOT NULL DEFAULT 0,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(phone_number_id, contact_wa_id),
  FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id     INTEGER NOT NULL,
  provider_message_id TEXT UNIQUE,
  client_message_id   TEXT UNIQUE,
  direction           TEXT NOT NULL CHECK(direction IN ('inbound', 'outbound')),
  status              TEXT NOT NULL,
  message_type        TEXT NOT NULL DEFAULT 'text',
  body                TEXT NOT NULL DEFAULT '',
  error_message       TEXT,
  sent_at             DATETIME NOT NULL,
  created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_time ON messages(conversation_id, sent_at);
