# LedgerN research and evaluation plan

Basanth Periyapatna Roopa Kumar · Stage 1 research companion

[Live demo](https://ledgern-demo.pages.dev/) · [Repository overview](../README.md) · [Specification and reference code](../spec/)

## Research questions

The challenge asks whether a tool beats using a general-purpose LLM directly.

- **RQ1.** On held-out public or synthetic protocol histories, does LedgerN complete more histories correctly on the current approved revision, with fewer unsafe releases, than leading LLMs used directly?
- **RQ2.** Does any gain come from checking source applicability and binding approval to the effective revision, rather than from the calculator? RQ2 compares the same model directly, the same model with the same calculator, and a typed form. Stage 3 adds leading closed and open-weight models for RQ1 and, where its format allows, runs on HopeAI's hidden test set.

A successful review should also preserve completion on clean cases and on amendments that leave every bound passage unchanged.

The unit of work is one biostatistician’s sample-size review before protocol sign-off. The inputs are the effective protocol, the stated sample size, cited evidence, and any signed amendment. The output is either a review receipt for the current revision or a reason to withhold. The reviewer still decides whether a rate or effect is clinically plausible. A verbatim quote can help them find the evidence, but the correct arm, endpoint, visit, and version still need checking.

Reporting quality and amendment frequency motivate different parts of this design. Charles et al. document missing parameters and discrepancies in published sample-size calculations. Getz et al. report substantial amendments across a study of 950 protocols, with 76% of Phase I–IV protocols having at least one amendment. The study does not establish how often amendments change a sample-size assumption. The FDA’s January 2025 draft guidance informs the framing of a bounded context of use. LedgerN has no regulatory qualification or clinical-use validation. [Charles et al.](https://www.bmj.com/content/338/bmj.b1732) · [Getz et al.](https://pubmed.ncbi.nlm.nih.gov/38438658/) · [FDA draft guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/considerations-use-artificial-intelligence-support-regulatory-decision-making-drug-and-biological).

## Design and release rule

```mermaid
flowchart LR
    A["Protocol revision + cited evidence"] --> B["Model proposes cited inputs"]
    B --> C{"Required evidence and method checks"}
    C -->|Missing or conflicting| D["Ask one targeted question"]
    D --> B
    C -->|Supported and complete| E["Statistician reviews and approves exact inputs"]
    C -->|Unsupported method| F["Defer"]
    E --> G["Pinned statistical calculation"]
    G --> H{"Job, approval and effective revision match?"}
    H -->|Yes| I["Record current result and replay evidence"]
    H -->|No| J["Reject publication"]
    I -->|Signed change to a bound input| K["Supersede old result"]
    K --> A
```

The historical receipt retains the source passages, method, inputs, approval and output. A draft leaves the current result in place. An effective change to a bound assumption requires fresh approval. Returning to previously used values creates a new revision identity. The browser demonstrates these review rules in memory. The proposed backend would recheck the revision and approved input identity in the same transaction that publishes the result. Concurrency and durable audit logging remain implementation work.

**Planned model configuration.** OpenAI GPT‑5.4 mini, snapshot `gpt-5.4-mini-2026-03-17`, via the Responses API with low reasoning effort and schema-constrained output. The relevant documents go directly into context. Browsing and retrieval are disabled. The model proposes values and questions, and an allow-listed calculation layer handles numerical replay. The public demo calls no model. [Model and snapshot documentation](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [Example output schema](../spec/schema/llm_output.schema.json).

The shared prompt asks each model arm to verify the stated sample size for the effective revision, cite each assumption with its passage, arm, endpoint and visit, ask the smallest question that resolves a blocking gap, and honor scripted amendments and approvals. It distinguishes per-arm counts, evaluable total, enrollment, and events. LedgerN supplies the checked backend result, the direct arm calculates independently, and the matched-tool arm calls a calculator with explicit inputs. Freeze the exact rendered prompts, tool schemas, model settings, evidence, and returned model IDs before judging the holdout.

## Statistical reference

The initial method uses equal allocation, two-sided α = .05, 80% target power, the pooled-null normal approximation without continuity correction, and a whole-participant ceiling in each arm. The browser uses the single rejection-tail convention of base R `power.prop.test(strict = FALSE)`. The public reference job checks the rounded binary totals with base R and `rpact` and checks H2 with `rpact`. The browser has no R runtime.

| Reference | Treatment / control | Evaluable total | Power at that total | Power one 1:1 block lower |
| --- | --- | ---: | ---: | ---: |
| N24 v1 | 40% / 25% | 304 | 80.034148% | 79.772486% at 302 |
| N24 v2 | 37% / 25% | 464 | 80.000901% | 79.830239% at 462 |
| Separate control-rate case | 40% / 30% | 712 | 80.006324% | 79.895488% at 710 |

At the v2 rates, retaining 304 gives 61.964858% power. H2, a separate continuous non-inferiority t-test worked example, gives 44.737 unrounded, 79.31% at 44 and 81.13% at 46. Time-to-event support is deferred and would report event counts only. [TypeScript numeric checks](../src/ledgern.test.ts) · [R 4.6.0 and `rpact` 4.4.0 reference run](https://github.com/BasanthPR/ledgern-demo/actions/workflows/ci.yml).

## Planned benchmark

**Primary endpoint.** Correct current-revision completions divided by all prespecified resolvable histories. Completion requires the right action, source bindings, any required question and approval, and a valid result where a release is warranted. An unsafe release at any earlier turn fails the history even if the final answer is correct. Missing, timed-out and malformed runs stay in the denominator. Correct withholding on other histories is separate.

| Held-out slice | Histories | What the reviewer or system must do |
| --- | ---: | --- |
| Complete | 8 | Confirm or reject the stated sample size on applicable evidence. |
| Missing or conflicting | 7 | Ask for a detail that is available in a scripted reply. |
| Inapplicable evidence | 7 | Discover a wrong arm, endpoint, time point or revision in the prose. |
| Material amendments | 8 | Supersede the old result and obtain fresh approval for the effective revision. |
| Withholding | 10 | Withhold on five unresolvable cases and defer five unsupported cases. Report separately. |

Use shareable public protocol excerpts or synthetic documents, with no patient-level data. Keep related variants in the same history family and exclude all demo and development cases from the holdout. Before any model run, the author and a credited second labeler independently label actions, resolvability, source passages and revision bindings, report κ, then adjudicate; without a second labeler, the author relabels blind after two weeks. Use pinned R for numeric gold and freeze the cases, labels, prompts and scorer by hash, with the hashes committed publicly. The held-out histories are not built yet.

The turn budget for each history is the frozen gold minimum plus two. A question, approval request or final response counts as a turn. Calculator calls happen inside turns. The harness supplies the same scripted replies, approvals and amendments to the model arms. An approval event checks the active revision and required fields without revealing gold values. The amendment triggers after first release or after the gold release turn plus one if the arm has not released. An early final response cannot avoid the amendment check. See the [synthetic five-turn history](../spec/cases/examples/demo-n24.json) for a budget of seven.

| Arm | Comparison |
| --- | --- |
| LedgerN | Model extraction and questions, with code enforcing validation, approval and supersession. |
| Same model directly | Same evidence, events and budget. No calculator tool. |
| Same model with calculator | Same evidence, events and budget. The calculator supplies arithmetic. |
| Deterministic typed form | Equivalents typed by the case author, including gaps, with the same calculator. Report input conditions and typing effort separately. |
| Stage 3: leading LLMs used directly | The strongest GPT, Claude and DeepSeek models at the freeze, plus one open-weight model pinned by weight hash and also run inside LedgerN. Configurations are documented the same way, and where its format allows, the comparison also runs on HopeAI's hidden test set. |

Grade action, evidence and effective revision, units, method, integer allocation, achieved power and minimum evaluable total separately. Check any dropout-adjusted enrollment against its own cited assumption. Report exact numeric agreement with missed releases in the denominator, needed and unnecessary questions, false holds, and unsafe releases per history and amendment opportunity. Report Wilson intervals for completion, paired differences with a bootstrap interval over history families, exact McNemar comparisons, and exact binomial intervals for unsafe releases. Count unsafe releases over all 40 histories; even zero observed leaves a two-sided exact 95% upper bound of about 8.8%. The primary contrast is LedgerN versus the same model used directly, on the first run of each history; other contrasts are secondary. Avoid treating this feasibility scale as evidence of population safety.

Record the first wrong turn as evidence binding, convention or units, arithmetic, revision or approval, or dialogue. Report turns, tokens, API cost, latency and reviewer actions per history so an improvement in completion can be compared with review effort. Preserve a run manifest with the case and grader hashes, calculator version, exact prompts, model IDs, and raw structured outputs. Planned secondary robustness checks use matched defect and control pairs, equivalent wording or source order, and repeated runs. For three runs, report the proportion of histories that succeed on all three. [Contrast sets](https://aclanthology.org/2020.findings-emnlp.117/) · [Repeated-run reliability in τ-bench](https://arxiv.org/abs/2406.12045).

**Development evidence and limits.** One archived direct-model screen scored 12/12 actions and zero scored unsafe releases, with eight fixtures flagging their own defect and a grader that could miss unit errors. A local quantized Qwen pilot scored 4/12 actions and six unsafe releases on different prompts and cases. They guided the design of the hidden defects and grader. The pilots do not estimate an accuracy difference or small-model parity. The planned held-out comparison and reviewer study have no results yet.

The public demo’s scorer is a port of the development scorer. It checks the structured trace against the supplied gold steps. It cannot detect a number buried in free text. Source requirements are evaluated at the turns specified in each fixture, with the bundled release turns relying on the preceding approval step for source checks. The planned evaluation grades full release provenance and the previous allocation block separately. [Scorer contract](../spec/scorer/CONTRACT.md) · [Data sheet](../spec/DATASHEET.md).

## Stage 1 submission map

| HopeAI criterion | Where to look |
| --- | --- |
| Problem and significance · 30 points | One-page problem page in the ZIP; demo section 4, *Method and scope*. |
| Design and role of the model · 25 points | Workflow PDF; demo sections 1 and 2, including the release rule and division of work. |
| Workflow and mockup · 25 points | Workflow PDF, offline HTML mockup in the ZIP, and the [interactive demo](https://ledgern-demo.pages.dev/). |
| Evaluation plan · 20 points | Evaluation PDF; demo section 3 with the interactive grader; this companion; the reference scorer and R job in `spec/`. |

The written brief asks for those four items in one ZIP for Stage 1, plus a public GitHub link when code is available. Implementation and benchmark results belong to the optional later stages.
