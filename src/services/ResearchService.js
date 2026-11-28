/**
 * src/services/ResearchService.js - Live Web Research & Message Synthesis Service
 */
const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');
const { cleanName, getAddress, getCategory, getRating, getReviewsCount, detectSector, classifyLeadSector } = require('../utils/normalizer');
const { ChromeSearchEngine, searchWithChrome } = require('../utils/browserSearch');
const MessageService = require('./MessageService');
const RagService = require('./RagService');
const LeadRepository = require('../db/repositories/LeadRepository');
const eventBus = require('../utils/eventBus');

function extractJson(rawText) {
  if (!rawText) return null;
  let cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
      try {
        return JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
      } catch (err) {}
    }
    return null;
  }
}

class ResearchService {
  constructor() {
    this.activeTask = { running: false, abort: false };
  }

  isBusy() {
    return this.activeTask.running;
  }

  stop() {
    if (this.activeTask.running) {
      this.activeTask.abort = true;
      eventBus.log('warn', 'AI Research batch stop requested by user.');
    }
  }

  /**
   * Conducts live web research and synthesizes an individualized pitch
   */
  async researchSingleLead(lead, options = {}) {
    const rawName = lead.business_name || lead.raw_name || 'Client';
    const name = cleanName(rawName);
    const address = lead.locality || lead.address || 'Delhi NCR';
    const category = lead.category || 'Business';
    const rating = lead.rating || '5.0';
    const reviews = lead.reviews_count || 0;

    const initialSector = lead.sector || detectSector(lead);
    const engine = options.engine || 'chrome';
    const apiKey = options.apiKey || env.GEMINI_API_KEY;

    // Option 1: Chrome Browser Web Search
    if (engine === 'chrome') {
      let searchResult = null;
      const query = `${name} ${address} ${category}`;

      try {
        if (options.browserEngine) {
          searchResult = await options.browserEngine.search(query);
        } else {
          searchResult = await searchWithChrome(query, { headless: options.headless });
        }
      } catch (err) {
        console.warn(`[ResearchService] Chrome search warning for "${name}":`, err.message);
      }

      const scrapedContext = searchResult && searchResult.combinedText
        ? searchResult.combinedText
        : `Business Name: ${name}, Category: ${category}, Location: ${address}`;

      // Refine sector using live web findings if initial classification was uncertain or general
      let effectiveSector = initialSector;
      const webClassification = classifyLeadSector({
        'Business Name': name,
        Category: category,
        Address: `${address} ${scrapedContext}`,
      });

      if (webClassification.confidence === 'high' || effectiveSector === 'general' || effectiveSector === 'other') {
        effectiveSector = webClassification.sector;
      }

      // Retrieve matching social proof & case study via local SQLite FTS5 RAG
      const ragProof = RagService.retrieveRelevantProof({
        sector: effectiveSector,
        queryText: `${name} ${address} ${category}`,
        specialties: scrapedContext,
      });

      const sectorInstructions = MessageService.getSectorInstructions(effectiveSector);

      // If Gemini Key is present, synthesize via gemini-2.5-flash
      if (apiKey) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const prompt = `
You are the Lead Outreach Strategist for SKYON IT SOLUTIONS (Website: ${env.SKYON_WEBSITE}).

${sectorInstructions}

TARGET CLIENT INFORMATION:
- Name: "${name}"
- Estimated Sector: ${effectiveSector.toUpperCase()} (${category})
- Location / Address: "${address}"
- Google Maps Rating: ${rating} Stars (${reviews} Reviews)

LIVE WEB RESEARCH CONDUCTED VIA GOOGLE CHROME:
${scrapedContext}

${ragProof.formattedPrompt}

YOUR TASK:
1. Review the real web search findings above for "${name}".
2. Classify their exact business sector and sub-niche based on the web findings.
   Allowed sectors: "clinic", "realestate", "jewellery", "salon_spa", "fitness", "general".
   - If dental, doctor, dermatologist, hospital -> "clinic".
   - If real estate, properties, builder, broker -> "realestate".
   - If jewellery, gold, diamond, solitaire -> "jewellery".
   - If hair salon, spa, beauty parlour, makeup studio -> "salon_spa".
   - If gym, crossfit, fitness, yoga -> "fitness".
   - Otherwise -> "general".
3. Detect their brand persona and extract real specialties (e.g. RCT, implants, Invisalign, bridal packages, floorplans, trial passes, doctor names, or social media links).
4. Compose a tailored, high-converting WhatsApp outreach message matching their sector and brand style:
   - For Clinics: Empathetic, trusted healthcare tone, patient-care focus.
   - For Luxury / Jewellery: Royal, benchmark reputation tone, bridal lookbook.
   - For Real Estate: Direct buyer capture, floorplan & site-visit focus.
   - For Salons & Spas: Chic, beauty & relaxation focus, 24/7 appointment & package estimator.
   - For Fitness & Gyms: Energetic, fitness goal focus, free 1-day pass & membership conversion.
   - For General B2B: Professional, ROI & lead qualification focus.
   - Naturally mention the verified case study & peer benchmark provided above in 1 concise sentence (e.g. "Recently for a peer practice in Delhi NCR, we implemented X, resulting in Y..."). Show concrete proof!
   - Offer 2-3 tailored SKYON IT SOLUTIONS tools.
   - Offer a Free 2-minute prototype tailored to "${name}".
   - Include Website: ${env.SKYON_WEBSITE}.

Output strictly valid JSON with no extraneous text:
{
  "detected_sector": "clinic | realestate | jewellery | salon_spa | fitness | general",
  "sub_niche": "specific business specialty",
  "brand_persona": "detected brand style and segment",
  "specialties_found": "specific treatments, products, or services discovered via Chrome search",
  "case_study_cited": "title or metric of peer case study cited",
  "research_summary": "1-2 concise sentences summarizing live web findings",
  "custom_message": "the complete ready-to-send WhatsApp message"
}
`;
          const response = await ai.models.generateContent({
            model: env.GEMINI_MODEL,
            contents: prompt,
          });

          const parsed = extractJson(response.text);
          if (parsed && parsed.custom_message) {
            parsed.source = 'chrome_browser_ai_rag';
            if (!parsed.detected_sector || !['clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'].includes(parsed.detected_sector.toLowerCase())) {
              parsed.detected_sector = effectiveSector;
            } else {
              parsed.detected_sector = parsed.detected_sector.toLowerCase();
            }
            return parsed;
          }
        } catch (synthErr) {
          console.warn(`[ResearchService] Synthesis error for "${name}":`, synthErr.message);
        }
      }

      // Fallback synthesis from scraped snippets with RAG case study
      const topSnippet = searchResult?.snippets?.[0];
      const summary = topSnippet
        ? `${topSnippet.title}: ${topSnippet.snippet}`
        : `Local business verified in ${address}.`;

      return {
        detected_sector: effectiveSector,
        brand_persona: `${effectiveSector.toUpperCase()} Professional`,
        specialties_found: category,
        research_summary: summary.substring(0, 200),
        case_study_cited: ragProof.caseStudy ? ragProof.caseStudy.title : null,
        custom_message: MessageService.buildFallbackMessage(lead, effectiveSector, ragProof.caseStudy),
        source: 'chrome_browser_template_rag',
      };
    }

    // Option 2: Gemini Search Grounding
    if (!apiKey) return null;

    const sectorInstructions = MessageService.getSectorInstructions(initialSector);
    const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
    const prompt = `
You are the Lead Outreach Strategist for SKYON IT SOLUTIONS (Website: ${env.SKYON_WEBSITE}).

${sectorInstructions}

TARGET CLIENT INFORMATION:
- Name: "${name}"
- Sector: ${initialSector.toUpperCase()} (${category})
- Location / Address: "${address}"
- Google Maps Rating: ${rating} Stars (${reviews} Reviews)

Conduct a Google Search on "${name}" in "${address}".
Classify their exact sector ("clinic", "realestate", "jewellery", "salon_spa", "fitness", "general") and compose a tailored WhatsApp pitch.
Output strictly valid JSON:
{
  "detected_sector": "clinic | realestate | jewellery | salon_spa | fitness | general",
  "sub_niche": "specific business specialty",
  "brand_persona": "detected style",
  "specialties_found": "specific services found",
  "research_summary": "1-2 sentences summarizing Google findings",
  "custom_message": "complete WhatsApp pitch"
}
`;

    try {
      const response = await ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      });
      const parsed = extractJson(response.text);
      if (parsed && parsed.custom_message) {
        parsed.source = 'gemini_grounding';
        if (!parsed.detected_sector || !['clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'].includes(parsed.detected_sector.toLowerCase())) {
          parsed.detected_sector = initialSector;
        } else {
          parsed.detected_sector = parsed.detected_sector.toLowerCase();
        }
        return parsed;
      }
    } catch (gErr) {
      console.warn(`[ResearchService] Grounding error for "${name}":`, gErr.message);
    }

    return null;
  }

  /**
   * Run a research batch on pending leads
   */
  async runBatch({ limit = 10, force = false, engine = 'chrome', visible = false, sector = null, campaignId = null }) {
    if (this.activeTask.running) {
      throw new Error('A research task is already currently running.');
    }

    // Fetch leads needing research
    const filterType = force ? 'all' : 'needs_research';
    const { rows: eligible } = LeadRepository.findFiltered({
      campaignId,
      sector,
      filter: filterType,
      limit: limit === 'all' || limit === Infinity ? 5000 : parseInt(limit, 10),
    });

    if (eligible.length === 0) {
      return { success: true, started: false, count: 0, message: 'All eligible leads already have researched messages.' };
    }

    this.activeTask = { running: true, abort: false };
    const total = eligible.length;
    const engineLabel = engine === 'chrome' ? `Google Chrome Browser (${visible ? 'Visible' : 'Headless'})` : 'Gemini Grounding';

    eventBus.log('info', `Starting research batch for ${total} leads via ${engineLabel}...`);

    (async () => {
      let processed = 0;
      let browserEngine = null;

      try {
        if (engine === 'chrome') {
          browserEngine = new ChromeSearchEngine({ headless: visible ? false : 'new' });
          await browserEngine.init();
        }

        for (const lead of eligible) {
          if (this.activeTask.abort) break;

          processed++;
          const name = cleanName(lead.business_name || lead.raw_name);
          eventBus.log('info', `[${processed}/${total}] 🔍 Researching "${name}" (${lead.locality || lead.address || 'Delhi'})...`);
          eventBus.emit('research:progress', { current: processed, total, leadId: lead.id, businessName: name, status: 'searching' });

          const result = await this.researchSingleLead(lead, {
            engine,
            browserEngine,
            headless: visible ? false : 'new',
          });

          if (result && result.custom_message) {
            LeadRepository.updateResearch(lead.id, result);
            eventBus.log('success', `✓ Researched: ${name} (${result.brand_persona || 'Custom'}) [${result.source || engine}]`);
            eventBus.emit('research:item_complete', {
              current: processed,
              total,
              leadId: lead.id,
              businessName: name,
              phone: lead.phone,
              sector: result.detected_sector || lead.sector,
              brandPersona: result.brand_persona,
              researchNotes: result.research_summary,
              customMessage: result.custom_message,
            });
          } else {
            eventBus.log('warn', `⚠️ Could not complete research for "${name}". Fallback preserved.`);
            eventBus.emit('research:item_complete', {
              current: processed,
              total,
              leadId: lead.id,
              businessName: name,
              status: 'failed',
            });
          }

          if (processed < total && !this.activeTask.abort) {
            const paceSec = engine === 'chrome' ? 3 : 12;
            await new Promise(r => setTimeout(r, paceSec * 1000));
          }
        }
      } finally {
        if (browserEngine) {
          try { await browserEngine.close(); } catch (e) {}
        }
        this.activeTask.running = false;
        const stats = LeadRepository.getMetrics();
        eventBus.log('success', `✓ Research completed for ${processed} leads!`);
        eventBus.emit('research:completed', { processed, total, stats });
      }
    })().catch(err => {
      this.activeTask.running = false;
      eventBus.log('error', `Research error: ${err.message}`);
    });

    return { success: true, started: true, count: total, message: `Started research for ${total} leads.` };
  }
}

const researchService = new ResearchService();
module.exports = researchService;
