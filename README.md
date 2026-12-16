# LedgerN: revision-bound verification of clinical trial sample sizes

Basanth Periyapatna Roopa Kumar · HopeAI JPM 2027 Clinical Dev Benchmark Challenge · Track 2, AI Statistician

[Interactive demo](https://ledgern-demo.pages.dev/) · [Research and evaluation plan](docs/research.md) · [Reference values, schemas and scorer](spec/) · [CI](https://github.com/BasanthPR/ledgern-demo/actions/workflows/ci.yml)

**Abstract.** A sample size can be arithmetically correct and still wrong for the protocol in force, because its inputs sit in several documents and change by amendment. LedgerN is a review workflow for the trial biostatistician who signs it off. A language model reads and asks, code checks and calculates, the statistician approves, and a result is published only while the revision it was approved for is still in force. This repository holds the Stage 1 interactive prototype. It demonstrates a worked amendment in which an approved total of 304 falls to 61.96% power, and it states how the claim will be tested against general-purpose LLMs used directly. No benchmark results are claimed.

> **Scope of this prototype.** The binary calculator, the review state and the transcript grader run in the browser. Documents, replies, approvals and amendments are scripted and synthetic. No model is called and no data leaves the browser. Not for clinical use.

[![The review screen: the control-arm input is blocked because its only source is a pooled Week 12 rate](docs/review.png)](https://ledgern-demo.pages.dev/)

## 1. Problem

Before protocol sign-off, the biostatistician must confirm that the stated sample size still follows from the current protocol and the evidence it cites.

- **Reporting.** Of 215 randomized trials in six leading journals, 43% omitted at least one parameter needed to recalculate the sample size. Among the 157 that could be recalculated with standard defaults, 30% differed by more than 10% ([Charles et al., BMJ 2009](https://doi.org/10.1136/bmj.b1732)).
- **Amendments.** Among 950 protocols, 76% had at least one amendment, with a mean of 3.3 ([Getz et al., TIRS 2024](https://doi.org/10.1007/s43441-024-00622-9)).
- **Standard.** SPIRIT 2025 item 19 asks protocols to state every assumption behind the sample size ([explanation and elaboration](https://doi.org/10.1136/bmj-2024-081660)).

These sources motivate the review task. They do not measure how often protocol calculations go stale.

The calculation itself is routine. The difficulty is in its inputs:

- **Applicability.** A pooled Week 12 rate can pass for the Week 24 control-arm rate the design needs.
- **Convention.** Sidedness, variance, allocation and rounding are often implicit. In a continuous worked example (H2), rounding 44.737 down to 44 gives 79.31% power against an 80% target.
- **Time.** A 3-point amendment, from 40% to 37% against 25%, raises the required total by 53%. Meanwhile the old total can survive in a synopsis, an export or a job that is still running.

**Current practice.** Design software such as [Cytel East](https://cytel.com/solutions/clinical-trial-design/software-for-trial-design/) and [nQuery](https://www.statsols.com/) computes sizes from the parameters it is given. [PowerGPT](https://arxiv.org/abs/2509.12471) couples a language model with statistical engines and improved completion and accuracy in a randomized evaluation. [HopeAI's AI Statistician](https://stats.hopeai.co/) advertises plain-language sizing with paper-traceable results. I have not verified how these tools handle approval or amendment. LedgerN therefore targets the review record rather than better arithmetic.

## 2. Design

| Component | Responsibility | Never does |
| --- | --- | --- |
| Language model | Proposes each input with a quoted passage and drafts one targeted question | Calculate or approve |
| Code checks | Completeness, units, method, conflicts, and the arm, endpoint, visit and revision each passage applies to | Judge clinical plausibility |
| Statistician | Judges applicability and approves the exact inputs, passages and method | Get bypassed by a late job |
| Pinned R / rpact | Computes the size, replays power and stores a receipt | Run model-written code |

**Release rule.** A result is published only if all four conditions hold at that moment:

1. The job ran on the effective revision.
2. Its inputs, passages and method are exactly those approved.
3. That approval is still active.
4. The code checks and the replayed power pass.

| Event | Effect on the current result |
| --- | --- |
| Unsigned draft | None |
| Signed edit outside the bound passages | None |
| Signed change to a bound input | Superseded; fresh approval required |
| Return to earlier values (A→B→A) | New revision; still needs approval |
| Late job from an older revision | Rejected; publishes nothing |

**LLM configuration (planned product model).**

| Field | Setting |
| --- | --- |
| Model and version | OpenAI GPT-5.4 mini, snapshot `gpt-5.4-mini-2026-03-17` |
| Provider and interface | OpenAI Responses API, low reasoning effort, default sampling recorded per run |
| Tools and retrieval | No browsing or retrieval; documents go in context. In LedgerN the model calls no tools and the backend runs the calculator on approved inputs. The calculator comparison arm calls `binary_size`. |
| Output | LedgerN: JSON constrained by the [output schema](spec/schema/llm_output.schema.json), which has no sample-size field. Other arms answer in the turn format of [`run.schema.json`](spec/schema/run.schema.json). |
| Prompt | The shared prompt below plus one arm suffix |

Shared prompt: "Verify the stated trial sample size against the currently effective protocol and its cited evidence. Quote the passage for each input and name its revision, arm, endpoint and time point. Ask the smallest question that resolves a required gap. Request approval for the exact inputs and revision before release, and honor amendment and approval events. An amendment that leaves every bound passage unchanged keeps the earlier result. Keep per-arm and total evaluable participants, dropout-adjusted enrollment and events apart."

Arm suffixes. LedgerN: "Propose source-linked fields and use the backend result for any count." Direct: "Perform all arithmetic yourself without tools." Calculator: "Call binary_size with explicit current inputs."

A form cannot read prose or ask about a gap. A small pinned model should be enough for that because code does the arithmetic, and it keeps 40 histories × 3 model arms × 3 repeats affordable. This is a hypothesis the benchmark tests.

## 3. Demonstration (synthetic case N24)

| Step | What the prototype shows |
| --- | --- |
| 1. Review | The only cited control rate is a pooled Week 12 value, so release is blocked and a targeted question is drafted. Select any input to see its passage. |
| 2. Approve v1 | A Week 24 control source of 25% is attached. Approval A-001 releases **304** evaluable participants: 152 per arm, unrounded 151.8689, power 80.034148%. A ±2-point sensitivity table follows. |
| 3. Amendment | An unsigned draft changes nothing. Signed v2 sets treatment to 37%, so the v1 receipt is superseded; at the new rates 304 gives 61.96% power. A late v1 job is rejected. |
| 4. Approve v2 | Fresh approval A-002 releases **464** (232 per arm, power 80.000901%). Both receipts are shown side by side. |
| 5. Evaluation | The plan, and an interactive grader comparing a passing five-turn trace with an unsafe early confirmation. |

**Reference values.** All binary cases use two arms, 1:1 allocation, two-sided α = .05 and 80% target power. The method is the pooled-null normal approximation without continuity correction, with each arm rounded up, which matches base R `power.prop.test(strict = FALSE)`.

| Case | Inputs | Total | Power | One allocation block lower |
| --- | --- | ---: | ---: | ---: |
| Demo v1 | 40% vs 25% | 304 | 80.034148% | 79.772486% at 302 |
| Demo v2 | 37% vs 25% | 464 | 80.000901% | 79.830239% at 462 |
| Separate control-rate case | 40% vs 30% | 712 | 80.006324% | 79.895488% at 710 |
| H2, non-inferiority t-test | margin −12, difference 0, SD 14, one-sided .025 | 46 | 81.13% | 79.31% at 44 |
| Time-to-event (future) | HR 0.72, two-sided .05, 85% | 333 events | – | no enrollment claim |

Binary totals and powers are recomputed in the unit tests; the [R 4.6.0 / rpact 4.4.0 reference job](.github/workflows/ci.yml) checks the totals, the 61.96% stale power and H2.

In an archived rpact run (not part of CI), at a fixed 333 events, a control hazard of 0.05 or 0.10 per month needed 844 or 536 participants (12 months of accrual, 6 months of minimum follow-up). An event count alone therefore does not fix enrollment.

## 4. Evaluation plan

The challenge asks whether a tool beats using a general-purpose LLM directly.

- **RQ1.** On held-out review histories, does LedgerN reach the correct outcome on the current approved revision, within a fixed turn budget and with fewer unsafe releases, more often than leading LLMs used directly?
- **RQ2.** Does any gain come from revision-bound review rather than from the calculator?

**Primary metric.** Correct current-revision completions divided by all pre-labelled resolvable histories. Any unsafe release anywhere in the trace fails the history. Malformed or missing answers stay in the denominator.

**Data.** 30 resolvable histories (8 complete, 7 missing or conflicting, 7 inapplicable evidence, 8 amendments) and 10 withholding histories, scored separately. Histories are public protocol excerpts or synthetic, with no patient data.

- No case names its own defect.
- The author and a credited second labeler label each turn independently before any model output; without a second labeler, the author relabels blind after two weeks. Agreement (κ) is reported before adjudication.
- Numeric gold comes from pinned R.
- Cases, labels, prompts and the scorer will be frozen by hash, with the hashes committed publicly, before any run.
- The held-out histories are not built yet.

**Arms.**

- LedgerN
- The same model used directly
- The same model with the same calculator
- A deterministic typed form, filled in by the case author
- In Stage 3: the strongest GPT, Claude and DeepSeek models at the freeze, plus one open-weight model pinned by weight hash. Each model's configuration is documented, and where its format allows, the comparison also runs on HopeAI's hidden test set through the [scenario adapter](spec/adapter/from_scenario.py).

**Grading and uncertainty.** Each turn that states a result is graded on seven checks: action, source and revision, units, method, allocation, replayed power and evaluable total.

- Completion: Wilson intervals.
- Paired comparisons: wins, losses and ties with a bootstrap interval over history families, plus an exact McNemar test.
- Primary contrast: LedgerN versus the same model used directly, on the first run of each history; other contrasts are secondary.
- Unsafe releases: counted over all 40 histories with exact 95% Clopper–Pearson intervals. Zero of 40 still allows a true rate of up to 8.8%.

Details, the turn contract and the planned Stage 3 robustness checks are in [docs/research.md](docs/research.md#planned-benchmark).

**Development evidence.** Two pilots ran before this plan, and neither is a matched comparison. Both only shaped case and grader design.

- An archived direct screen with Gemini scored 12/12 actions. However, eight of its prompts signalled their own defect, and its grader could miss a unit error.
- A local quantized Qwen pilot scored 4/12 with six unsafe releases, on different cases.

## 5. Scope and build order

The design covers binary, continuous and time-to-event endpoints.

- **Stage 2** builds and validates the binary workflow first: a durable review record, the transactional release check and the model integration.
- **Continuous** endpoints follow once binary passes its acceptance checks.
- **Time-to-event** is future work that would report required events only.

The context of use is decision support before sign-off, framed by [FDA draft guidance on AI credibility](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/considerations-use-artificial-intelligence-support-regulatory-decision-making-drug-and-biological). There is no claim of regulatory qualification.

## 6. Reproduce

Requires Node.js 24.

```sh
npm ci
npm run dev          # local server
npm run lint
npm run typecheck
npm test             # calculator gold values, sensitivity grids, release rule, scorer parity
npx playwright install chromium
npm run test:e2e     # full walkthrough on desktop and phone viewports
npm run build

cd spec
python -m unittest discover -s tests   # reference scorer
Rscript gold/binary_gold.R              # R reference values, needs rpact 4.4.0
```

| Path | Contents |
| --- | --- |
| [`src/calculator.ts`](src/calculator.ts) | Binary sample size and power (pooled-null normal, no continuity correction) |
| [`src/review.ts`](src/review.ts) | Review state and the release rule |
| [`src/scorer.ts`](src/scorer.ts) | TypeScript port of the reference scorer, tested to reproduce its output |
| [`src/examples/`](src/examples/) | Expected scorer outputs for the two example runs |
| [`src/main.tsx`](src/main.tsx), [`src/style.css`](src/style.css) | Interface (React 19, self-hosted Source Serif 4, Source Sans 3 and IBM Plex Mono) |
| [`spec/`](spec/) | Case format and JSON Schemas, Python scorer and contract, scenario adapter, R reference values, example cases and data sheet |
| [`tests/demo.spec.ts`](tests/demo.spec.ts) | Browser walkthrough, including that 464 never appears before approval A-002 |

Cloudflare Pages serves the static build from `dist/` as the `ledgern-demo` project. The interface loads no external fonts, analytics or cookies.

## Development tools and license

AI coding and writing assistants were used for drafting, code and review, as the challenge rules permit. The author made the design decisions and checked every reported number against the R reference. Code is available under the [MIT License](LICENSE); case files and documentation in `spec/` under [CC BY 4.0](spec/LICENSE-CASES).
