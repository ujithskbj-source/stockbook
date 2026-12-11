// Fetches today's closing prices from the Colombo Stock Exchange website and writes prices.json,
// which the Stockbook app reads to update prices automatically. Run by .github/workflows/prices.yml
// after the market closes. Needs Node 18+ (built-in fetch). No personal data is involved.
//
// Source: the same public "trade summary" data the CSE website (www.cse.lk) shows. It is not an official
// API, so if the CSE changes its website this may stop working; the app then keeps the last prices and you
// can still type prices in yourself.
import { readFile, writeFile } from 'node:fs/promises';

const OUT = new URL('../prices.json', import.meta.url);
const URL_CSE = 'https://www.cse.lk/api/tradeSummary';
const SL = 5.5 * 3600 * 1000; // Sri Lanka is UTC+5:30

const res = await fetch(URL_CSE, {
  method: 'POST',
  headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (personal portfolio tracker; daily closing prices)' },
});
if (!res.ok) throw new Error(`CSE answered ${res.status} ${res.statusText}`);
const body = await res.json();
const rows = body.reqTradeSummery || body.reqTradeSummary || [];
if (!Array.isArray(rows) || rows.length < 50) throw new Error(`Unexpected CSE data (${Array.isArray(rows) ? rows.length : typeof rows} rows)`);

const stocks = {};
let last = 0;
for (const r of rows) {
  if (!r || !r.symbol) continue;
  const close = Number(r.closingPrice || r.price);
  if (!(close > 0)) continue;
  const prev = Number(r.previousClose) || close;
  stocks[r.symbol] = {
    n: String(r.name || '').trim(),           // company name as the CSE writes it (the app tidies the capitals)
    c: close,                                  // today's closing price
    p: prev,                                   // yesterday's (previous) closing price
    h: Number(r.high) || null, l: Number(r.low) || null,
    v: Number(r.sharevolume) || 0,             // shares traded today
  };
  if (r.lastTradedTime > last) last = r.lastTradedTime;
}
const tradeDate = new Date((last || Date.now()) + SL).toISOString().slice(0, 10);

// Only write when the prices actually changed (weekends/holidays keep the last trading day's file).
let old = null;
try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }
if (old && old.tradeDate === tradeDate && JSON.stringify(old.stocks) === JSON.stringify(stocks)) {
  console.log(`No change: prices for ${tradeDate} already saved (${Object.keys(stocks).length} stocks).`);
  process.exit(0);
}
const out = { source: 'Colombo Stock Exchange (www.cse.lk) trade summary', tradeDate, fetchedAt: new Date().toISOString(), count: Object.keys(stocks).length, stocks };
await writeFile(OUT, JSON.stringify(out) + '\n');
console.log(`Saved ${out.count} closing prices for ${tradeDate}.`);
