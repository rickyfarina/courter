// Runs Lighthouse (default mobile config) on built pages in docs/ and prints a score table.
// Usage: npm run lighthouse -- [--runs N] [--threshold N] [page.html ...]
// Exits 1 if any median category score is under the threshold (default 90).
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');

const DOCS = path.join(__dirname, '..', '..', 'docs');
const DEFAULT_PAGES = ['index.html', 'europe.html', 'world.html', 'world-flagpick.html', 'daily.html'];
const CATS = ['performance', 'accessibility', 'best-practices', 'seo'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

function parseArgs(argv) {
  const o = { runs: 3, threshold: 90, pages: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--runs') o.runs = Math.max(1, Number(argv[++i]) || 1);
    else if (argv[i] === '--threshold') o.threshold = Number(argv[++i]);
    else o.pages.push(argv[i]);
  }
  if (!o.pages.length) o.pages = DEFAULT_PAGES;
  return o;
}

const median = a => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

function serve() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(DOCS, rel);
    const type = TYPES[path.extname(file)];
    if (!file.startsWith(DOCS + path.sep) || !type || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
    // Compress text like GitHub Pages does, otherwise Lighthouse's slow-4G simulation charges full uncompressed bytes.
    const body = fs.readFileSync(file);
    if (/^text\/|svg|manifest/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
      return res.end(zlib.gzipSync(body));
    }
    res.writeHead(200, { 'Content-Type': type });
    res.end(body);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try { const p = require('playwright').chromium.executablePath(); if (p && fs.existsSync(p)) return p; } catch (e) { /* fall through */ }
  return fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  const { default: lighthouse } = await import('lighthouse');
  const chromeLauncher = await import('chrome-launcher');
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const chrome = await chromeLauncher.launch({ chromePath: chromePath(), chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
  const summary = [];
  let failed = false;
  try {
    for (const page of opts.pages) {
      const runs = [];
      for (let i = 0; i < opts.runs; i++) {
        const r = await lighthouse(base + page, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATS });
        runs.push(r.lhr);
      }
      const scores = {};
      for (const c of CATS) scores[c] = median(runs.map(l => Math.round((l.categories[c].score || 0) * 100)));
      // failing audits: from the run whose performance is the median (or nearest)
      const mp = scores.performance;
      const rep = runs.slice().sort((a, b) => Math.abs(a.categories.performance.score * 100 - mp) - Math.abs(b.categories.performance.score * 100 - mp))[0];
      const failing = [];
      for (const c of CATS) {
        if (scores[c] >= opts.threshold) continue;
        for (const ref of rep.categories[c].auditRefs) {
          const a = rep.audits[ref.id];
          if (ref.weight > 0 && a.score !== null && a.score < 0.9) failing.push({ category: c, id: a.id, title: a.title, score: a.score, display: a.displayValue || '' });
        }
      }
      if (CATS.some(c => scores[c] < opts.threshold)) failed = true;
      summary.push({ page, runs: opts.runs, scores, runScores: runs.map(l => Math.round(l.categories.performance.score * 100)), failing });
    }
  } finally {
    await chrome.kill();
    server.close();
  }

  const w = Math.max(...summary.map(s => s.page.length), 4);
  console.log(`\n${'page'.padEnd(w)}  perf  a11y  best  seo   (median of ${opts.runs})`);
  for (const s of summary)
    console.log(`${s.page.padEnd(w)}  ${CATS.map(c => String(s.scores[c]).padEnd(4)).join('  ')}  perf runs: ${s.runScores.join(', ')}`);
  for (const s of summary) {
    if (!s.failing.length) continue;
    console.log(`\nFailing audits on ${s.page}:`);
    for (const f of s.failing) console.log(`  [${f.category}] ${f.title} (${f.score.toFixed(2)}) ${f.display}`);
  }
  const out = path.join(os.tmpdir(), 'courter-lighthouse.json');
  fs.writeFileSync(out, JSON.stringify({ threshold: opts.threshold, summary }, null, 2));
  console.log(`\nSummary written to ${out}`);
  if (failed) { console.log(`Some scores are under ${opts.threshold}.`); process.exit(1); }
  console.log(`All scores are ${opts.threshold} or better.`);
})().catch(e => { console.error(e); process.exit(2); });
