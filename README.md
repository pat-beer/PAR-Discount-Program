# Insurance Premium Calculator
## Chubb Life & Sun Life — Q3 2026 (1 Jul – 30 Sep 2026)

> **Desktop calculator** — แสดงผลแบบ Side-by-Side, 2 โปรแกรมคำนวณแยกกันอิสระ
>
> **Promotion source of truth:** edit `PROMO_CONFIG` in `index.html` only. UI banners, promo tables, footer labels, and engine rates are generated from / derived from that object.

---

## 🔵 Chubb Life – My Legacy Insurance Plan V Blossom

*(Values below mirror `PROMO_CONFIG.chubb` — do not edit here for production updates.)*

| | 2-Pay | 5-Pay |
|---|---|---|
| **Premium Discount** | **10%** Year 1 | **10%** each year |
| **Y2 Prepay Discount** | **3.71%** (no rider) · **5.63%** (with rider) | – |
| **+Rider (+2%)** | Year 1 → 12% · Y2 std 2% · Y2 prepay 5.63% | 12% each year |
| **Prepay Interest** | **4% p.a. non-guaranteed** | same |

**Application:** 1 July – 30 September 2026  
**Policy issue:** on or before 31 October 2026  
**Minimum:** 2-Pay $4,610 · 5-Pay $1,977

---

## ☀️ Sun Life – SunJoy Global II / SunGift Global II

*(Values below mirror `PROMO_CONFIG.sun`.)*

### Basic Rebate (USD)

| 2-Pay | Rate | 5-Pay | Rate |
|---|---|---|---|
| $200,000+ | 5% | $1,000,000+ | 30% |
| $100,000–$199,999 | 4.5% | $200,000–$999,999 | 28% |
| $20,000–$99,999 | 2% | $100,000–$199,999 | 26% |
| | | $50,000–$99,999 | 23% |
| | | $30,000–$49,999 | 18% |
| | | $10,000–$29,999 | 12% |

**Basic Rebate credited: March 2027**  
**Max aggregate Basic Rebate 5-Pay: USD $840,000** (disclosure only — not auto-applied)  
**Enhanced Rebate (+3%) is not included** in this calculator.

### Prepayment (USD only)
- 2-Pay: **5% p.a. guaranteed**
- 5-Pay: **5% for the first prepayment year and 4.3% for the second to fourth prepayment years**
- Any “≈42% of annual premium” figure is a **derived explanatory approximation only**, not an official interest rate.

**Minimum:** 2-Pay $20,000 · 5-Pay $10,000 (USD)

---

## 📐 Features

- **Shared Inputs:** Payment Term (2/5-Pay) + Annual Premium (USD) for both products
- **Two independent engines:** ChubbEngine & SunJoyEngine — ไม่ปะปนกัน
- **Side-by-side results:** Standard Payment + Prepayment for each
- **Goal Seek:** Budget = **cash required today** → round down to nearest USD 100 · residual reported
- **Desktop-first design:** Max width 1340px, suitable for laptop/desktop

### Tests
```bash
node calc-tests.js
```
Deterministic regression coverage for both engines, rebate-tier boundaries, levy cap, and Goal Seek (cash-today basis, min budget, rounding).

---


## Development / Running Locally

### Run the calculator
Double-click:

`run.bat`

This starts a local HTTP server and opens the default browser at:

`http://localhost:8000`

Keep the terminal window open while using the app. Press **Ctrl+C** in that window to stop the server.

Requires **Python 3** (`python` or `py` on PATH).

### Run regression tests
Double-click:

`test.bat`

or from a terminal in this folder:

```bash
node calc-tests.js
```

Requires **Node.js** on PATH. Expected baseline: **82 / 82 passed**.

---
## 💱 Exchange Rates (13 Jul 2026)
- USD/THB: **33.38**
- HKD/THB: **4.26**
- USD/HKD: **7.8357** (auto-calculated)

---

## 🚀 Deploy (GitHub Pages)

1. Push all files to a GitHub repo
2. Settings → Pages → Source: main, root `/`
3. Access at `https://YOUR_USERNAME.github.io/REPO_NAME/`

## Files
- `index.html` — Main calculator (includes `PROMO_CONFIG` + `CALC_CONFIG`)
- `calc-tests.js` — Node regression tests (`node calc-tests.js` or `test.bat`)
- `run.bat` — Start local server + open browser (`http://localhost:8000`)
- `test.bat` — Run regression suite
- `manifest.json` — PWA manifest
- `sw.js` — Service Worker
- `README.md` — Documentation
- `archive/` — Historical ZIP/archive copies (not used at runtime)


---

## 🔄 Update Each Quarter

**Edit only `PROMO_CONFIG` in `index.html`** (dates, discounts, rebate tiers, interest rates, mins, labels, disclosures).

```javascript
const PROMO_CONFIG = {
    meta: { id: 'Q3-2026', label: 'Q3 2026', updated: '2026-07-13', ... },
    chubb: {
        application: { start: '2026-07-01', end: '2026-09-30', ... },
        issueBy: '2026-10-31',
        discounts: { /* ... */ },
        prepayment: { interestRate: 0.04, interestGuaranteed: false, ... },
        minPrem: { 2: 4610, 5: 1977 },
    },
    sun: {
        rebate: { tiers: { 2: [...], 5: [...] }, ... },
        prepayment: { rates: { 2: {...}, 5: {...} }, wording2Pay: '...', wording5Pay: '...' },
        minPrem: { 2: 20000, 5: 10000 },
    },
};
```

Engines use `makeChubbPromo()` / `makeSunPromo()` derived from `PROMO_CONFIG`.  
Banners, promo detail tables, and footer are filled by `applyPromoConfigToUI()`.

---

*For estimation purposes only. Consult official product illustrations for binding figures.*
