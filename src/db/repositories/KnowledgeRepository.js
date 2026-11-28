/**
 * src/db/repositories/KnowledgeRepository.js - Data Access Layer for Knowledge Base & FTS5
 */
const db = require('../connection');

const stmtInsert = db.prepare(`
INSERT INTO knowledge_base (title, sector, category, tags, summary, metrics, content)
VALUES (?, ?, ?, ?, ?, ?, ?);
`);

class KnowledgeRepository {
  static insert({ title, sector, category, tags, summary, metrics = null, content }) {
    const res = stmtInsert.run(title, sector, category, tags, summary, metrics, content);
    return Number(res.lastInsertRowid);
  }

  /**
   * Search knowledge using SQLite FTS5 (BM25 ranking)
   */
  static searchFts(queryText, sector = null, limit = 2) {
    if (!queryText || !queryText.trim()) {
      return this.findAll(sector, limit);
    }

    // Clean query text for FTS5 (alphanumerics only, connected with OR)
    const words = queryText
      .replace(/[^\w\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(w => w.length > 2);

    if (words.length === 0) {
      return this.findAll(sector, limit);
    }

    const matchExpression = words.map(w => `"${w}"*`).join(' OR ');

    let sql;
    let params;

    if (sector && sector !== 'all' && sector !== 'general') {
      sql = `
        SELECT k.*, rank
        FROM knowledge_fts f
        JOIN knowledge_base k ON f.rowid = k.id
        WHERE knowledge_fts MATCH ? AND (k.sector = ? OR k.sector = 'general')
        ORDER BY rank
        LIMIT ?;
      `;
      params = [matchExpression, sector, limit];
    } else {
      sql = `
        SELECT k.*, rank
        FROM knowledge_fts f
        JOIN knowledge_base k ON f.rowid = k.id
        WHERE knowledge_fts MATCH ?
        ORDER BY rank
        LIMIT ?;
      `;
      params = [matchExpression, limit];
    }

    try {
      const res = db.prepare(sql).all(...params);
      if (res && res.length > 0) return res;
      return this.findAll(sector, limit);
    } catch (err) {
      console.warn('[KnowledgeRepository] FTS match fallback:', err.message);
      return this.findAll(sector, limit);
    }
  }

  static findAll(sector = null, limit = 50) {
    if (sector && sector !== 'all') {
      return db.prepare("SELECT * FROM knowledge_base WHERE sector = ? OR sector = 'general' ORDER BY CASE WHEN sector = ? THEN 0 ELSE 1 END, id DESC LIMIT ?").all(sector, sector, limit);
    }
    return db.prepare('SELECT * FROM knowledge_base ORDER BY id DESC LIMIT ?').all(limit);
  }

  static findById(id) {
    return db.prepare('SELECT * FROM knowledge_base WHERE id = ?').get(id);
  }

  static count() {
    return db.prepare('SELECT COUNT(*) as count FROM knowledge_base').get().count;
  }
}

module.exports = KnowledgeRepository;
