/**
 * Deterministic regression tests for ChubbEngine & SunJoyEngine.
 * Run: node calc-tests.js
 * Loads calculation code from index.html (no build step).
 * FX defaults: USD/THB 33.38, HKD/THB 4.26
 */
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

function extractBetween(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error(`extract failed: ${startMarker}`);
  return html.slice(start, end);
}

function toVar(block) {
  return block.replace(/^const /gm, 'var ').replace(/^function /gm, 'function ');
}

const code = [
  'var S = { levyMode: "auto", payOpt: 2, rider: false, gsUnit: "USD" };',
  'function getUsdThb(){ return 33.38; }',
  'function getHkdThb(){ return 4.26; }',
  'function getUsdHkd(){ return getUsdThb()/getHkdThb(); }',
  toVar(extractBetween('const PROMO_CONFIG = {', '/* ═══════════════════════════════════════════════════════════════\n   CALC_CONFIG')),
  toVar(extractBetween('const CALC_CONFIG = {', '/* Engine-facing promo views')),
  // include roundPremiumDown + make* helpers through SHARED STATE
  toVar(extractBetween('function roundPremiumDown', '/* ═══════════════════════════════════════════════════════════════\n   SHARED STATE')),
  toVar(extractBetween('function makeChubbPromo()', '/* ═══════════════════════════════════════════════════════════════\n   SHARED STATE')),
  // engines only (make* already included above once — avoid duplicate by slicing engines)
  toVar(extractBetween('const ChubbEngine = {', '/* ── Chubb render')),
  toVar(extractBetween('const SunJoyEngine = {', '/* ── SunJoy render')),
].join('\n');

const ctx = {};
vm.createContext(ctx);
try {
  vm.runInContext(code, ctx);
} catch (e) {
  console.error('Failed to load engines from index.html');
  console.error(e);
  process.exit(1);
}

const {
  PROMO_CONFIG, CALC_CONFIG, ChubbEngine, SunJoyEngine, roundPremiumDown,
} = ctx;

const results = [];
function approx(a, b, eps = 1e-6) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= eps;
  return a === b;
}
function check(id, name, pass, detail) {
  results.push({ id, name, pass: !!pass, detail: detail || '' });
}
function expectClose(id, name, actual, expected, eps = 1e-6) {
  const pass = approx(actual, expected, eps);
  check(id, name, pass, pass ? `ok ${actual}` : `expected ${expected}, got ${actual}`);
}

// ── helpers ──
function oldGs5(annual, ir, years) {
  let lo = 0, hi = annual * years * 3;
  const sim = x => { let b = x; for (let y = 1; y < years - 1; y++) b = (b - annual) * (1 + ir); return b; };
  for (let i = 0; i < 150; i++) {
    const m = (lo + hi) / 2, r = sim(m);
    if (Math.abs(r - annual) < 0.001) { lo = hi = m; break; }
    r > annual ? hi = m : lo = m;
  }
  return (lo + hi) / 2;
}

// ═══════════════════════════════════════════════════════════════
// CHUBB
// ═══════════════════════════════════════════════════════════════

// 1. 2-Pay no rider 50k
{
  const r = ChubbEngine.compute(50000, 2, false);
  expectClose(1, 'Chubb 2-Pay 50k no rider Y1', r.std.y1, 45012.76213301378);
  expectClose(1, 'Chubb 2-Pay 50k no rider prep grand', r.prep.grand, 91318.30264552702);
}

// 2. 2-Pay with rider 50k
{
  const r = ChubbEngine.compute(50000, 2, true);
  expectClose(2, 'Chubb 2-Pay 50k rider Y1', r.std.y1, 44012.76213301378);
  expectClose(2, 'Chubb 2-Pay 50k rider prep grand', r.prep.grand, 89395.22572245011);
}

// 3. 5-Pay no rider 100k — standalone Chubb v5 accumulation gs5
{
  const r = ChubbEngine.compute(100000, 5, false);
  const ir = 0.04;
  const disc = 90000;
  const levy = r.levy;
  const expectB = oldGs5(disc, ir, 5); // standalone goalSeek5Pay equivalent
  const expectC = oldGs5(levy, ir, 5);
  expectClose(3, 'Chubb 5-Pay 100k A', r.prep.y1Paid, disc + levy);
  expectClose(3, 'Chubb 5-Pay 100k B matches standalone v5', r.prep.prepB, expectB);
  expectClose(3, 'Chubb 5-Pay 100k C matches standalone v5', r.prep.prepC, expectC);
  expectClose(3, 'Chubb 5-Pay 100k grand', r.prep.grand, (disc + levy) + expectB + expectC);
  expectClose(3, 'Chubb 5-Pay 100k B vs reference 339758.19', r.prep.prepB, 339758.1928409636);
  expectClose(3, 'Chubb 5-Pay 100k Grand vs reference 429819.13', r.prep.grand, 429819.1328245167);
  const sched = ChubbEngine.prepaidSchedule(r.prep.prepB, disc, ir, 2, 5);
  check(3, 'Chubb 5-Pay schedule Y2 withdraws before interest', sched[0].interest === 0 && sched[0].opening === r.prep.prepB, JSON.stringify(sched[0]));
  check(3, 'Chubb 5-Pay schedule Y2 afterWithdraw then grows', Math.abs(sched[0].closing - (sched[0].opening - disc) * (1 + ir)) < 1e-6, JSON.stringify(sched[0]));
  check(3, 'Chubb 5-Pay schedule final opening ≈ annual', Math.abs(sched[3].opening - disc) < 0.01, `openY5=${sched[3].opening}`);
  check(3, 'Chubb 5-Pay schedule ends ~0', Math.abs(sched[3].closing) < 0.01, `closeY5=${sched[3].closing}`);
}

// 4. 5-Pay with rider 100k — standalone accumulation
{
  const r = ChubbEngine.compute(100000, 5, true);
  const disc = 88000;
  const expectB = oldGs5(disc, 0.04, 5);
  const expectC = oldGs5(r.levy, 0.04, 5);
  expectClose(4, 'Chubb 5-Pay 100k rider A', r.prep.y1Paid, disc + r.levy);
  expectClose(4, 'Chubb 5-Pay 100k rider B', r.prep.prepB, expectB);
  expectClose(4, 'Chubb 5-Pay 100k rider C', r.prep.prepC, expectC);
  expectClose(4, 'Chubb 5-Pay 100k rider grand', r.prep.grand, disc + r.levy + expectB + expectC);
}

// 5–6. minimum premiums
{
  const m2 = ChubbEngine.PROMO.minPrem[2];
  const m5 = ChubbEngine.PROMO.minPrem[5];
  check(5, 'Chubb min 2-Pay compute ok', ChubbEngine.compute(m2, 2, false).cashRequiredToday > 0, `min=${m2}`);
  check(6, 'Chubb min 5-Pay compute ok', ChubbEngine.compute(m5, 5, false).cashRequiredToday > 0, `min=${m5}`);
}

// 7–8. levy below / at cap
{
  const low = ChubbEngine.calcLevy(1000); // 0.1% = 1 < cap ~12.76
  const high = ChubbEngine.calcLevy(100000);
  const cap = 100 / (33.38 / 4.26);
  expectClose(7, 'Chubb levy below cap', low, 1);
  expectClose(8, 'Chubb levy at cap', high, cap);
}

// 9. Goal Seek below minimum
{
  const minB = ChubbEngine.compute(ChubbEngine.PROMO.minPrem[5], 5, false).cashRequiredToday;
  const gs = ChubbEngine.goalSeek(minB - 1, 5, false);
  check(9, 'Chubb GS below min fails', !gs.ok && gs.reason === 'below_minimum', JSON.stringify(gs));
}

// 10. Goal Seek exact-ish budget (cash today at known P)
{
  const targetP = 100000;
  const cash = ChubbEngine.compute(targetP, 5, false).cashRequiredToday;
  const gs = ChubbEngine.goalSeek(cash, 5, false);
  check(10, 'Chubb GS exact budget ok', gs.ok, JSON.stringify(gs));
  check(10, 'Chubb GS cash ≤ budget', gs.cashRequiredToday <= cash + 1e-6, `cash=${gs.cashRequiredToday} bud=${cash}`);
  check(10, 'Chubb GS premium ≤ raw & on step or min', gs.premium <= targetP + 1e-9 && (gs.premium % 100 === 0 || gs.premium === ChubbEngine.PROMO.minPrem[5]), `prem=${gs.premium}`);
}

// 11. Goal Seek rounded down
{
  // Pick budget that yields a non-round raw premium
  const gs = ChubbEngine.goalSeek(250000, 5, false);
  check(11, 'Chubb GS round-down ok', gs.ok, JSON.stringify(gs));
  check(11, 'Chubb GS premium multiple of 100 or min', gs.premium % CALC_CONFIG.premiumStepUSD === 0 || gs.premium === ChubbEngine.PROMO.minPrem[5], `prem=${gs.premium}`);
  check(11, 'Chubb GS residual ≥ 0', gs.residual >= -1e-6, `residual=${gs.residual}`);
  check(11, 'Chubb GS cash ≤ budget', gs.cashRequiredToday <= 250000 + 1e-6, `cash=${gs.cashRequiredToday}`);
  if (gs.premiumRaw != null) {
    check(11, 'Chubb GS premium ≤ premiumRaw', gs.premium <= gs.premiumRaw + 1e-9, `raw=${gs.premiumRaw} round=${gs.premium}`);
  }
}

// ═══════════════════════════════════════════════════════════════
// SUN LIFE — rebate tier boundaries
// ═══════════════════════════════════════════════════════════════
const sun2Cases = [
  [12, 20000, 2],
  [13, 99999, 2],
  [14, 100000, 4.5],
  [15, 199999, 4.5],
  [16, 200000, 5],
];
for (const [id, P, rr] of sun2Cases) {
  const r = SunJoyEngine.compute(P, 2);
  expectClose(id, `Sun 2-Pay ${P} rebate rate`, r.rr, rr, 0);
  check(id, `Sun 2-Pay ${P} cashToday = deposit+levy`, approx(r.cashRequiredToday, r.prep.deposit + r.levy.total), `${r.cashRequiredToday}`);
  check(id, `Sun 2-Pay ${P} net = cash - rebate`, approx(r.netEconomicCost, r.cashRequiredToday - r.rebate), `${r.netEconomicCost}`);
}

const sun5Cases = [
  [17, 10000, 12],
  [18, 29999, 12],
  [19, 30000, 18],
  [20, 49999, 18],
  [21, 50000, 23],
  [22, 99999, 23],
  [23, 100000, 26],
  [24, 199999, 26],
  [25, 200000, 28],
  [26, 999999, 28],
  [27, 1000000, 30],
];
for (const [id, P, rr] of sun5Cases) {
  const r = SunJoyEngine.compute(P, 5);
  expectClose(id, `Sun 5-Pay ${P} rebate rate`, r.rr, rr, 0);
  check(id, `Sun 5-Pay ${P} enhanced not applied`, r.rr <= 30 && r.rebate === P * rr / 100, `rr=${r.rr}`);
}

// 28. Goal Seek cash today basis (not net-after-rebate)
{
  const P = 100000;
  const r = SunJoyEngine.compute(P, 5);
  const cash = r.cashRequiredToday;
  const net = r.netEconomicCost;
  check(28, 'Sun cashToday > netEconomic', cash > net, `cash=${cash} net=${net}`);
  const gsCash = SunJoyEngine.goalSeek(cash, 5);
  check(28, 'Sun GS on cashToday ok', gsCash.ok && gsCash.cashRequiredToday <= cash + 1e-6, JSON.stringify({ p: gsCash.premium, cash: gsCash.cashRequiredToday }));
  // If we wrongly solved for net, a budget of `net` would allow higher premium; ensure GS(net) fails or yields lower cash
  const gsNetBudget = SunJoyEngine.goalSeek(net, 5);
  if (gsNetBudget.ok) {
    check(28, 'Sun GS with net-sized budget has cash≤net (stricter)', gsNetBudget.cashRequiredToday <= net + 1e-6, `prem=${gsNetBudget.premium} cash=${gsNetBudget.cashRequiredToday}`);
  } else {
    check(28, 'Sun GS with net-sized budget below min cash (expected possible)', gsNetBudget.reason === 'below_minimum', gsNetBudget.reason);
  }
}

// 29. Goal Seek below minimum
{
  const minCash = SunJoyEngine.compute(SunJoyEngine.PROMO.minPrem[2], 2).cashRequiredToday;
  const gs = SunJoyEngine.goalSeek(minCash - 1, 2);
  check(29, 'Sun GS below min fails', !gs.ok && gs.reason === 'below_minimum', JSON.stringify(gs));
}

// 30. Goal Seek rounded down
{
  const gs = SunJoyEngine.goalSeek(300000, 5);
  check(30, 'Sun GS round-down ok', gs.ok, JSON.stringify(gs));
  check(30, 'Sun GS premium on step', gs.premium % CALC_CONFIG.premiumStepUSD === 0 || gs.premium === SunJoyEngine.PROMO.minPrem[5], `prem=${gs.premium}`);
  check(30, 'Sun GS cash ≤ budget', gs.cashRequiredToday <= 300000 + 1e-6, `cash=${gs.cashRequiredToday}`);
  check(30, 'Sun GS residual ≥ 0', gs.residual >= -1e-6, `residual=${gs.residual}`);
}

// Promo integrity
check('P', 'PROMO_CONFIG present', !!PROMO_CONFIG && PROMO_CONFIG.meta.id === 'Q3-2026');
check('P', 'Chubb IR unchanged 4%', PROMO_CONFIG.chubb.prepayment.interestRate === 0.04);
check('P', 'Sun r1/r2 unchanged', PROMO_CONFIG.sun.prepayment.rates[2].years[0] === 0.05 && PROMO_CONFIG.sun.prepayment.rates[5].years[1] === 0.043);
check('P', 'maxRebate not enforced in compute', SunJoyEngine.compute(3000000, 5).rebate === 3000000 * 0.30);
check('P', 'premiumStep 100', CALC_CONFIG.premiumStepUSD === 100);
check('P', 'roundPremiumDown', roundPremiumDown(52846.37) === 52800);

// ── Report ──
const failed = results.filter(r => !r.pass);
const passed = results.filter(r => r.pass);
console.log(`\n=== calc-tests.js ===`);
console.log(`Passed: ${passed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nFAILURES:');
  for (const f of failed) console.log(`  ✗ [${f.id}] ${f.name}: ${f.detail}`);
  process.exit(1);
}
console.log('All tests passed.\n');

// Print Chubb 5-Pay reference alignment (standalone v5)
const r = ChubbEngine.compute(100000, 5, false);
const rWr = ChubbEngine.compute(100000, 5, true);
console.log('Chubb 5-Pay USD100k no rider (standalone v5 baseline):');
console.log(JSON.stringify({
  A: r.prep.y1Paid,
  B: r.prep.prepB,
  C: r.prep.prepC,
  grand: r.prep.grand,
}, null, 2));
console.log('Chubb 5-Pay USD100k with rider:');
console.log(JSON.stringify({
  A: rWr.prep.y1Paid,
  B: rWr.prep.prepB,
  C: rWr.prep.prepC,
  grand: rWr.prep.grand,
}, null, 2));
process.exit(0);
