# LedgerN

**Sample-size verification before clinical trial protocol sign-off**

Basanth Periyapatna Roopa Kumar · HopeAI JPM 2027 Clinical Dev Benchmark Challenge · Track 2, AI Statistician

[Open the interactive demo](https://ledgern-demo.pages.dev/) · [Read the research and evaluation plan](docs/research.md) · [Inspect the statistical reference and scorer](https://github.com/BasanthPR/ledgern-spec/tree/753c66955c08eca762f3a044ab63f019ef47d61f) · [View build and browser checks](https://github.com/BasanthPR/ledgern-demo/actions/workflows/ci.yml)

Before signing off a trial protocol, a biostatistician needs to verify that the stated sample size follows from the effective revision and the evidence it cites. A pooled response rate can look plausible in the calculation while referring to the wrong arm and visit. An amendment can also make a previously correct sample size underpowered. LedgerN shows where each assumption came from, who approved it, and which result is current.

> **Stage 1 prototype.** The browser calculates binary sample size and power and grades structured example transcripts. The documents, replies, approvals, and amendments are scripted. The demo uses synthetic data and is unsuitable for clinical decisions.

[![LedgerN’s review page shows why a pooled Week 12 response rate cannot support the Week 24 control assumption](docs/review.png)](https://ledgern-demo.pages.dev/)

## Walk through the N24 case

| Step | What to look for |
| --- | --- |
| **1. Check the evidence** | Click the rejected control input. The highlighted source reports a **pooled Week 12** response of 31%, while the sizing calculation needs a **Week 24 control-arm** rate. Release is blocked. |
| **2. Approve v1** | Attach the scripted source for the 25% control rate. At 40% treatment and 25% control, simulated approval A-001 releases **304 evaluable participants**, 152 per arm. |
| **3. Apply the signed amendment** | In **Amendment**, first simulate a draft to see why it leaves v1 current. Then apply the signed amendment. Treatment moves from 40% to 37%, the old receipt is superseded, and 304 would now give **61.96% power**. Try the late v1 job to see the publication guard reject it. |
| **4. Approve v2** | Fresh approval A-002 releases **464 evaluable participants**, 232 per arm. The old receipt stays visible as history. |
| **5. Inspect the grader** | In **Evaluation**, compare the passing five-turn trace with an early confirmation the scorer counts as unsafe. |

Both binary revisions use a fixed two-arm superiority design with exact 1:1 allocation, two-sided α = .05, 80% target power, and the pooled-null normal approximation without continuity correction. The calculator rounds each arm up. Evaluable sample size is a separate quantity from enrollment adjusted for dropout. [Pinned R reference and checks](https://github.com/BasanthPR/ledgern-spec/actions/runs/49655360859).

## Why this is a clinical development problem

A review of 215 randomized trial reports found that 43% omitted at least one parameter needed to reproduce the calculation. Among the 157 reports with enough data to recalculate it, 30% differed from the reported value by more than 10%. SPIRIT 2025 asks protocol authors to document the sample-size assumptions and method. These sources motivate the review task. They do not establish the prevalence of stale protocol calculations. [Charles et al., BMJ 2009](https://www.bmj.com/content/338/bmj.b1732) · [SPIRIT 2025, item 19](https://www.bmj.com/content/389/bmj-2024-081477).

Trial design software such as Cytel East provides statistical sizing. PowerGPT studies language-assisted sizing, and HopeAI’s AI Statistician describes paper-traceable results. LedgerN focuses on a narrower question: does checking source applicability and binding approval to a revision improve correct completion when an amendment changes the inputs? That claim requires a matched evaluation. [Cytel East](https://cytel.com/solutions/clinical-trial-design/software-for-trial-design/) · [PowerGPT](https://arxiv.org/abs/2509.12471) · [HopeAI AI Statistician](https://stats.hopeai.co/).

## Workflow and scope

The proposed model reads protocol and source prose, proposes cited inputs, and drafts a targeted question for a blocking gap. Code checks the inputs and runs the pinned statistical engine. The statistician decides whether the source applies and approves the exact revision and inputs. A result can be published only while the job, approval, and effective revision still match.

| Available today | Planned next |
| --- | --- |
| Source highlighting, TypeScript binary calculator, browser transcript grader, and simulated approval and supersession. | Validate the binary service with pinned R/`rpact`, a durable review record, and a publication transaction that rejects a late job. |
| H2 is a checked continuous non-inferiority example outside the binary implementation. | Consider continuous after the binary acceptance checks pass. Future time-to-event support would report required events only. |

The primary evaluation metric is **correct completion on the current approved revision within a fixed turn budget**. The plan uses 30 resolvable held-out histories and 10 separate withholding histories. It compares LedgerN with the same model directly, the same model with the same evidence and calculator, and a deterministic typed form. [Read the case mix, grading rules, uncertainty plan, and limits](docs/research.md#planned-benchmark).

## Reproduce the prototype

Requires Node.js 24. The browser demo uses no model credentials, patient data, analytics, cookies, or uploads.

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

- [Calculator](src/calculator.ts) and [review state](src/review.ts) implement the deterministic browser behavior.
- [Example cases](src/examples/) and the [TypeScript scorer](src/scorer.ts) make the passing and unsafe traces inspectable.
- [Companion specification](https://github.com/BasanthPR/ledgern-spec/tree/753c66955c08eca762f3a044ab63f019ef47d61f) contains the Python scorer, JSON schemas, synthetic data sheet, and R reference script. The browser scorer is tested against the recorded Python output on both bundled traces.
- [CI checks](.github/workflows/ci.yml) cover lint, TypeScript, unit tests, desktop and mobile browser tests, and the production build.

Cloudflare Pages serves the built static assets from `dist/` via Direct Upload to the `ledgern-demo` project on `main`. The Wrangler configuration also supports local static asset testing. Code is available under the [MIT License](LICENSE).
