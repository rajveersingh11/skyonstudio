/**
 * src/utils/browserSearch.js - Google Chrome Puppeteer Web Search Engine
 */
const puppeteer = require('puppeteer');
const fs = require('fs');

function findChromePath() {
  const commonPaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.CHROME_BIN,
  ];
  for (const p of commonPaths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

class ChromeSearchEngine {
  constructor(options = {}) {
    this.headless = options.headless !== undefined ? options.headless : 'new';
    this.browser = null;
    this.page = null;
    this.executablePath = findChromePath();
  }

  async init() {
    if (this.browser) return;
    const launchOptions = {
      headless: this.headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--window-size=1280,800',
      ],
      defaultViewport: { width: 1280, height: 800 },
    };
    if (this.executablePath) {
      launchOptions.executablePath = this.executablePath;
    }
    this.browser = await puppeteer.launch(launchOptions);
    this.page = await this.browser.newPage();
    await this.page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    );
  }

  async search(query) {
    if (!this.browser || !this.page) await this.init();
    try {
      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });

      const results = await this.page.evaluate(() => {
        const items = [];
        const links = document.querySelectorAll('.result__body');
        links.forEach((el, index) => {
          if (index >= 4) return;
          const titleEl = el.querySelector('.result__title');
          const snippetEl = el.querySelector('.result__snippet');
          if (titleEl && snippetEl) {
            items.push({
              title: titleEl.innerText.trim(),
              snippet: snippetEl.innerText.trim(),
            });
          }
        });
        return items;
      });

      const combinedText = results.map(r => `${r.title}: ${r.snippet}`).join('\n\n');
      return { success: true, snippets: results, combinedText };
    } catch (err) {
      return { success: false, error: err.message, snippets: [], combinedText: '' };
    }
  }

  async close() {
    if (this.browser) {
      try { await this.browser.close(); } catch (e) {}
      this.browser = null;
      this.page = null;
    }
  }
}

async function searchWithChrome(query, options = {}) {
  const engine = new ChromeSearchEngine(options);
  try {
    await engine.init();
    return await engine.search(query);
  } finally {
    await engine.close();
  }
}

module.exports = {
  ChromeSearchEngine,
  searchWithChrome,
  findChromePath,
};
