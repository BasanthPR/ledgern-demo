# LedgerN web demo

Basanth Periyapatna Roopa Kumar · [Project repository](https://github.com/BasanthPR/ledgern-demo)

[Open the public demo](https://ledgern-demo.pages.dev/)

Independent HopeAI JPM 2027 Clinical Dev Benchmark Challenge entry, Track 2 · AI Statistician.

LedgerN follows a synthetic trial protocol through a missing-evidence check, approval, sample size release, and a signed amendment. It keeps the superseded receipt visible while the current revision waits for approval.

![LedgerN review page with the N24 case awaiting control-arm evidence](docs/review.png)

## Run locally

Requires Node.js 24 and Python 3 only if independently generating the scorer reference outputs from the original handoff.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

## Architecture

```mermaid
flowchart LR
  Browser["Browser · React + TypeScript"]
  Fixtures["Synthetic N24 case and example transcripts"]
  Review["Review state and release gate"]
  Calc["Binary N and power"]
  Score["Transcript scorer"]
  Edge["Cloudflare Pages"]
  Edge --> Browser
  Fixtures --> Review
  Fixtures --> Score
  Browser --> Review
  Browser --> Score
  Review --> Calc
  Score --> Calc
```

| Status | What it covers |
| --- | --- |
| Implemented | Source highlighting, in-memory review state, deterministic TypeScript binary calculator, and transcript scorer with Python reference output checks |
| Simulated | Evidence reply, statistician approvals, draft and signed amendments, and a delayed worker result |
| Planned | Node API, transactional PostgreSQL release ledger, a Cloudflare-native public store, and held-out evaluation |
| Reference only | H2 continuous example. Time-to-event is future, event counts only. |

Binary power uses the pooled-null normal approximation without continuity correction and the single rejection-tail convention of base R with strict disabled. The TypeScript implementation computes results in the browser. The provided transcripts are scripted examples and provide no estimate of system or model performance.

The scorer ports the supplied contract and uses the same limitations. It grades structured actions and labels, and cannot detect a result buried in free text. The evaluation PDF specifies separate source binding and prior-allocation power checks. The supplied demonstration scorer checks the source requirements encoded in each gold step and compares counts to gold. In the supplied release steps, source bindings are evaluated at approval rather than repeated on release. The demo preserves that scorer behavior, while the PDF defines the planned benchmark. A matching substring alone cannot prove clinical applicability. There are no model calls, uploads, cookies, or analytics. The demo is unsuitable for clinical decisions.

## Hosting

The public demo serves the Vite build from [Cloudflare Pages](https://ledgern-demo.pages.dev/) using Direct Upload. Build with `npm run build` and upload `dist/` to the `ledgern-demo` Pages project on branch `main`. Hash navigation only needs the root document. The Wrangler configuration also supports local static asset testing.
