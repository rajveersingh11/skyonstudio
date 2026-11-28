/**
 * src/db/connection.js - Native node:sqlite Database Connection & Schema
 */
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const env = require('../config/env');

if (!fs.existsSync(env.DATA_DIR)) {
  fs.mkdirSync(env.DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(env.DATA_DIR, 'skyon.db');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for high concurrency and write speed
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Execute DDL Schema Migrations
db.exec(`
CREATE TABLE IF NOT EXISTS campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    filename TEXT NOT NULL UNIQUE,
    sector TEXT DEFAULT 'general',
    total_leads INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER,
    raw_name TEXT,
    business_name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    display_phone TEXT,
    sector TEXT DEFAULT 'general',
    category TEXT,
    city TEXT DEFAULT 'Delhi NCR',
    locality TEXT,
    address TEXT,
    rating REAL DEFAULT 5.0,
    reviews_count INTEGER DEFAULT 0,
    website TEXT,
    maps_url TEXT,
    
    -- AI Web Research & Persona
    brand_persona TEXT,
    specialties_found TEXT,
    research_notes TEXT,
    custom_message TEXT,
    research_source TEXT,
    researched_at DATETIME,
    
    -- Outreach Status
    status TEXT DEFAULT 'Pending',
    sent_at DATETIME,
    sender_id TEXT,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(campaign_id) REFERENCES campaigns(id)
);

CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_sector ON leads(sector);
CREATE INDEX IF NOT EXISTS idx_leads_campaign ON leads(campaign_id);

CREATE TABLE IF NOT EXISTS dispatch_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL,
    sender_id TEXT NOT NULL,
    phone TEXT NOT NULL,
    business_name TEXT,
    message_content TEXT,
    status TEXT NOT NULL,
    error_message TEXT,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(lead_id) REFERENCES leads(id)
);

CREATE TABLE IF NOT EXISTS senders (
    sender_id TEXT PRIMARY KEY,
    phone_number TEXT,
    status TEXT DEFAULT 'disconnected',
    last_connected_at DATETIME
);

-- RAG Knowledge Base Table
CREATE TABLE IF NOT EXISTS knowledge_base (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    sector TEXT NOT NULL,
    category TEXT NOT NULL,
    tags TEXT NOT NULL,
    summary TEXT NOT NULL,
    metrics TEXT,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- FTS5 Full-Text Search Virtual Table (BM25 Ranked)
CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
    title,
    tags,
    summary,
    content,
    content='knowledge_base',
    content_rowid='id'
);

-- Synchronize knowledge_base with knowledge_fts
CREATE TRIGGER IF NOT EXISTS kb_ai AFTER INSERT ON knowledge_base BEGIN
  INSERT INTO knowledge_fts(rowid, title, tags, summary, content) 
  VALUES (new.id, new.title, new.tags, new.summary, new.content);
END;

CREATE TRIGGER IF NOT EXISTS kb_ad AFTER DELETE ON knowledge_base BEGIN
  INSERT INTO knowledge_fts(knowledge_fts, rowid, title, tags, summary, content) 
  VALUES('delete', old.id, old.title, old.tags, old.summary, old.content);
END;

CREATE TRIGGER IF NOT EXISTS kb_au AFTER UPDATE ON knowledge_base BEGIN
  INSERT INTO knowledge_fts(knowledge_fts, rowid, title, tags, summary, content) 
  VALUES('delete', old.id, old.title, old.tags, old.summary, old.content);
  INSERT INTO knowledge_fts(rowid, title, tags, summary, content) 
  VALUES (new.id, new.title, new.tags, new.summary, new.content);
END;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'agent')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    csrf_token TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_wa_id TEXT NOT NULL,
    contact_name TEXT,
    phone_number_id TEXT NOT NULL,
    lead_id INTEGER,
    last_message_at DATETIME NOT NULL,
    unread_count INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(phone_number_id, contact_wa_id),
    FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    provider_message_id TEXT UNIQUE,
    client_message_id TEXT UNIQUE,
    direction TEXT NOT NULL CHECK(direction IN ('inbound', 'outbound')),
    status TEXT NOT NULL,
    message_type TEXT NOT NULL DEFAULT 'text',
    body TEXT NOT NULL DEFAULT '',
    error_message TEXT,
    sent_at DATETIME NOT NULL,
    author_user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY(author_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_time ON messages(conversation_id, sent_at);

CREATE TABLE IF NOT EXISTS message_status_events (
    provider_message_id TEXT NOT NULL,
    status TEXT NOT NULL,
    error_message TEXT,
    received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(provider_message_id, status)
);
`);

const leadColumns = new Set(db.prepare('PRAGMA table_info(leads)').all().map(column => column.name));
const leadMigrations = [
  ['whatsapp_opt_in', 'INTEGER NOT NULL DEFAULT 0'],
  ['whatsapp_opt_in_at', 'DATETIME'],
  ['whatsapp_opt_in_source', 'TEXT'],
];
for (const [column, definition] of leadMigrations) {
  if (!leadColumns.has(column)) {
    db.exec(`ALTER TABLE leads ADD COLUMN ${column} ${definition};`);
  }
}

const messageColumns = new Set(db.prepare('PRAGMA table_info(messages)').all().map(column => column.name));
if (!messageColumns.has('error_message')) {
  db.exec('ALTER TABLE messages ADD COLUMN error_message TEXT;');
}

module.exports = db;
