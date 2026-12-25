// Hourly SOL/USDC paper bot: trend-gated momentum, cash by default.
//
// Every 4 bars (after 36 bars of history) the universe is ranked by
// momentum per unit of volatility:
// (0.55 * 12h return + 0.45 * 36h return) / 18h realised volatility.
// Only names above their own 24h mean and with a positive score are
// eligible; the bot holds at most two, inverse-volatility weighted,
// each capped at 32% of equity. Total exposure is
// 0.52 * (0.28 + 0.72 * breadth), breadth being the share of names
// with a positive 18h return, so down tapes stay mostly in cash.
// With nothing eligible it keeps a 5% probe in SOL (or the least-bad
// name if SOL is absent). A 2.5%-of-equity no-trade
// band limits turnover; sells precede buys; slippage capped 50 bps.

import { runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const HISTORY = 36; // bars before first trade
const EVERY = 4; // rebalance cadence in bars
const SLIPPAGE_BPS = 50;
const BAND = 0.025; // no-trade band, fraction of equity

const closes = new Map<string, number[]>();

function ret(h: number[], bars: number): number {
  return h[h.length - 1] / h[h.length - 1 - bars] - 1;
}

function vol(h: number[], bars: number): number {
  let mean = 0;
  const rs: number[] = [];
  for (let i = h.length - bars; i < h.length; i++) {
    const r = Math.log(h[i] / h[i - 1]);
    rs.push(r);
    mean += r;
  }
  mean /= rs.length;
  let v = 0;
  for (const r of rs) v += (r - mean) * (r - mean);
  return Math.sqrt(v / rs.length) + 1e-9;
}

await runBars({
  onBatch(state, batch) {
    for (const bar of batch.bars) {
      let h = closes.get(bar.symbol);
      if (!h) closes.set(bar.symbol, (h = []));
      h.push(Number(bar.c));
      if (h.length > 72) h.shift();
    }
    if (state.warmingUp) return [];
    const seq = state.seq - state.warmupBars;
    if (seq < HISTORY || seq % EVERY !== 0) return [];

    const scored: { symbol: string; score: number; vol: number; r18: number; aboveMean: boolean }[] = [];
    for (const { symbol } of state.hello.symbols) {
      const h = closes.get(symbol);
      if (!h || h.length <= HISTORY) continue;
      const v = vol(h, 18);
      const mean24 = h.slice(-24).reduce((a, x) => a + x, 0) / 24;
      scored.push({
        symbol,
        score: (0.55 * ret(h, 12) + 0.45 * ret(h, 36)) / (v * Math.sqrt(18)), // vol-adjusted momentum
        vol: v,
        r18: ret(h, 18),
        aboveMean: h[h.length - 1] > mean24,
      });
    }
    if (scored.length === 0) return [];
    scored.sort((a, b) => b.score - a.score);
    const breadth = scored.filter((s) => s.r18 > 0).length / scored.length;

    const targets = new Map<string, number>();
    const picks = scored.filter((s) => s.score > 0 && s.aboveMean).slice(0, 2);
    if (picks.length === 0) {
      const probe = scored.find((s) => s.symbol === 'SOL') ?? scored[0];
      targets.set(probe.symbol, 0.05);
    } else {
      const exposure = 0.52 * (0.28 + 0.72 * breadth); // breadth-scaled
      const inv = picks.map((p) => 1 / p.vol);
      const total = inv.reduce((a, x) => a + x, 0);
      picks.forEach((p, i) => targets.set(p.symbol, Math.min(0.32, (exposure * inv[i]) / total)));
    }

    const equity = Number(state.equity);
    const { caps, fees } = state.hello;
    const sells: SellInput[] = [];
    const buys: BuyInput[] = [];
    let cash = state.cash;

    for (const { symbol } of state.hello.symbols) {
      const held = state.positions.get(symbol);
      const heldValue = held ? Number(state.value(symbol, held.qty)) : 0;
      const target = (targets.get(symbol) ?? 0) * equity;
      const diff = target - heldValue;
      if (Math.abs(diff) < BAND * equity) continue;
      if (diff < 0 && held) {
        const frac = Math.min(1, -diff / Math.max(heldValue, 1));
        const qty = frac >= 0.999 ? held.qty : (held.qty * BigInt(Math.round(frac * 1e6))) / 1000000n;
        if (qty > 0n) sells.push({ side: 'sell', symbol, qty, max_slippage_bps: SLIPPAGE_BPS });
      } else if (diff > 0) {
        let notional = BigInt(Math.round(diff));
        const room = state.weightRoom(symbol);
        if (notional > room) notional = room;
        if (notional > cash) notional = cash;
        if (notional >= BigInt(fees.min_notional_quote_units) && notional > 0n) {
          buys.push({ side: 'buy', symbol, notional_quote_units: notional, max_slippage_bps: SLIPPAGE_BPS });
          cash -= notional;
        }
      }
    }
    return [...sells, ...buys].slice(0, caps.max_orders_per_bar);
  },
});
