/**
 * src/services/RagService.js - Retrieval-Augmented Generation (RAG) Service
 */
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const KnowledgeRepository = require('../db/repositories/KnowledgeRepository');
const eventBus = require('../utils/eventBus');

class RagService {
  constructor() {
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.seedFromMarkdownFiles();
    this.initialized = true;
  }

  /**
   * Seed documents from data/knowledge/ into SQLite
   */
  seedFromMarkdownFiles() {
    const knowledgeDir = path.join(env.DATA_DIR, 'knowledge');
    if (!fs.existsSync(knowledgeDir)) return;

    const existingDocs = KnowledgeRepository.findAll('all', 1000);
    const existingTitles = new Set(existingDocs.map(d => d.title.trim().toLowerCase()));

    let newCount = 0;
    const scanAndIndex = (dir, category) => {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir);
      files.forEach(f => {
        if (!f.endsWith('.md')) return;
        const filePath = path.join(dir, f);
        const content = fs.readFileSync(filePath, 'utf8');

        // Extract metadata from markdown
        const titleMatch = content.match(/^#\s*(.+)$/m);
        const sectorMatch = content.match(/-\s*\*\*Sector\*\*:\s*([^\n]+)/i);
        const tagsMatch = content.match(/-\s*\*\*Tags\*\*:\s*([^\n]+)/i);
        const summaryMatch = content.match(/-\s*\*\*Summary\*\*:\s*([^\n]+)/i);
        const metricsMatch = content.match(/-\s*\*\*Metrics\*\*:\s*([^\n]+)/i);

        const title = titleMatch ? titleMatch[1].trim() : f.replace('.md', '');
        if (existingTitles.has(title.toLowerCase())) return;

        const sector = sectorMatch ? sectorMatch[1].trim().toLowerCase() : 'general';
        const tags = tagsMatch ? tagsMatch[1].trim() : '';
        const summary = summaryMatch ? summaryMatch[1].trim() : title;
        const metrics = metricsMatch ? metricsMatch[1].trim() : null;

        KnowledgeRepository.insert({
          title,
          sector,
          category,
          tags,
          summary,
          metrics,
          content,
        });
        existingTitles.add(title.toLowerCase());
        newCount++;
      });
    };

    scanAndIndex(path.join(knowledgeDir, 'case_studies'), 'case_study');
    scanAndIndex(path.join(knowledgeDir, 'solutions'), 'solution');

    const total = KnowledgeRepository.count();
    if (newCount > 0) {
      eventBus.log('success', `RAG Knowledge Base updated: +${newCount} new documents indexed! (Total: ${total})`);
    }
  }

  /**
   * Retrieve the most relevant case study and social proof for a lead
   */
  retrieveRelevantProof({ sector = 'clinic', queryText = '', specialties = '' }) {
    this.init();

    const searchQuery = `${queryText} ${specialties}`.trim();
    const matches = KnowledgeRepository.searchFts(searchQuery, sector, 2);

    if (!matches || matches.length === 0) {
      return {
        hasProof: false,
        caseStudy: null,
        formattedPrompt: '',
      };
    }

    const primary = matches[0];
    const secondary = matches[1];

    const formattedPrompt = `
VERIFIED SKYON IT SOLUTIONS SOCIAL PROOF & CASE STUDY TO CITE:
• Case Study Title: ${primary.title}
• Real Measurable Result: ${primary.metrics || primary.summary}
• Context & Mechanism: ${primary.summary}
${secondary ? `• Supporting Capability: ${secondary.title} - ${secondary.summary}` : ''}

INSTRUCTION FOR AI SYNTHESIS:
In your WhatsApp pitch, naturally mention this real success story in 1 concise sentence (e.g., "Recently for a peer practice in Delhi NCR, we implemented X, resulting in Y..."). Show them concrete evidence without sounding boastful!
`;

    return {
      hasProof: true,
      caseStudy: primary,
      formattedPrompt,
    };
  }

  getAllKnowledge(sector = null) {
    this.init();
    return KnowledgeRepository.findAll(sector);
  }

  addDocument(doc) {
    this.init();
    return KnowledgeRepository.insert(doc);
  }
}

const ragService = new RagService();
ragService.init();

module.exports = ragService;
