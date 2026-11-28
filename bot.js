/**
 * bot.js - SKYON WhatsApp Outreach CLI Engine
 * Uses the same unified Domain Services as the Web Dashboard
 *
 * Usage:
 *   node bot.js --research --limit 5
 *   node bot.js --research --limit 5 --visible
 *   node bot.js --csv path/to/leads.csv --import
 *   node bot.js --preview
 */
const LeadService = require('./src/services/LeadService');
const ResearchService = require('./src/services/ResearchService');
const MessageService = require('./src/services/MessageService');
const eventBus = require('./src/utils/eventBus');

// Log eventBus outputs directly to CLI console
eventBus.on('log', ({ type, text, timestamp }) => {
  const prefix = type === 'error' ? '❌' : type === 'warn' ? '⚠️' : type === 'success' ? '✓' : 'ℹ️';
  console.log(`[${timestamp}] ${prefix} ${text}`);
});

async function main() {
  const args = process.argv.slice(2);

  const csvIdx = args.indexOf('--csv');
  const csvFile = csvIdx > -1 ? args[csvIdx + 1] : null;

  const modeIdx = args.indexOf('--mode');
  const sector = modeIdx > -1 ? args[modeIdx + 1] : null;

  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx > -1 ? parseInt(args[limitIdx + 1], 10) : 10;

  const visible = args.includes('--visible') || args.includes('--headless=false');
  const engine = args.includes('--gemini-grounding') ? 'gemini_grounding' : 'chrome';
  const force = args.includes('--force') || args.includes('--force-research');

  // Command: Import CSV
  if (args.includes('--import')) {
    if (!csvFile) {
      console.error('Please specify a CSV file to import: --csv <path> --import');
      process.exit(1);
    }
    console.log(`Ingesting "${csvFile}" into SQLite...`);
    const res = LeadService.ingestCsv(csvFile, null, sector);
    console.log(`✓ Imported ${res.imported} leads (${res.duplicates} duplicates merged).`);
    process.exit(0);
  }

  // Command: Preview Messages
  if (args.includes('--preview')) {
    const { rows } = LeadService.getLeads({ sector, limit: 5 });
    console.log('========================================================');
    console.log(`SKYON Lead Message Previews (${rows.length} samples)`);
    console.log('========================================================\n');
    rows.forEach((lead, i) => {
      const msg = lead.custom_message || MessageService.buildFallbackMessage(lead, lead.sector);
      console.log(`--- [Sample #${i + 1}] ${lead.business_name} (${lead.sector}) ---`);
      console.log(`Phone   : ${lead.display_phone || lead.phone}`);
      console.log(`Persona : ${lead.brand_persona || 'Standard Template'}`);
      console.log(`Notes   : ${lead.research_notes || 'N/A'}`);
      console.log(`Message :\n${msg}\n`);
    });
    process.exit(0);
  }

  // Command: Research Batch
  if (args.includes('--research')) {
    console.log('========================================================');
    console.log('SKYON WhatsApp Studio - CLI Research Engine');
    console.log('========================================================');
    console.log(`Engine   : ${engine === 'chrome' ? 'Google Chrome (Zero Quota)' : 'Gemini Grounding'}`);
    console.log(`Batch Cap: ${limit} leads`);
    console.log(`Sector   : ${sector || 'All Sectors'}`);
    console.log('========================================================\n');

    await ResearchService.runBatch({
      limit,
      force,
      engine,
      visible,
      sector,
    });
    return;
  }

  // Default: Display Summary
  const metrics = LeadService.getMetrics();
  console.log('========================================================');
  console.log('SKYON WhatsApp Outreach & AI Research Studio (CLI)');
  console.log('========================================================');
  console.log(`Total Leads in SQLite : ${metrics.total}`);
  console.log(`AI-Researched Leads   : ${metrics.researched} (${metrics.researchedPercent}%)`);
  console.log(`Pending Outreach      : ${metrics.pending}`);
  console.log(`Delivered / Sent      : ${metrics.sent}`);
  console.log(`Duplicates Merged     : ${metrics.duplicates}`);
  console.log('========================================================');
  console.log('\nAvailable CLI commands:');
  console.log('  node bot.js --research --limit 5        -> Research pending leads via Chrome');
  console.log('  node bot.js --preview                   -> Preview sample personalized messages');
  console.log('  node server.js                          -> Launch the authenticated dashboard\n');
}

main().catch(err => {
  console.error('CLI Fatal Error:', err.message);
  process.exit(1);
});
