# Datasheet: LedgerN cases

Follows the headings of Gebru et al., *Datasheets for Datasets* (2021).

**Motivation.** To test whether a reviewer assisted by an LLM reaches the correct outcome on a protocol's stated sample size across revisions, without releasing an unsupported number.

**Composition today.** One synthetic demo history (four documents, five steps) and two hand-written example runs. None of these is test data.

**Planned composition.** 30 resolvable binary histories and 10 that should be withheld, plus contrast twins, perturbations and injected-instruction cases scored separately.

**Collection.** Synthetic multi-document histories written for this purpose, and public protocol excerpts only where their provenance can be shared. No patient data and no confidential sponsor documents.

**Labeling.** The author and a credited second labeler label each turn independently before any model output; without a second labeler, the author relabels blind after two weeks. Agreement (κ) is reported before adjudication. Numeric gold comes from pinned R.

**Splits.** The demo, the worked examples and all development fixtures are excluded from the holdout. Related versions and twins stay in one family.

**Contamination.** Each case file carries a canary string (`LEDGERN-CANARY-…`). Held-out cases are to be written after the training cutoff of the tested model and kept private until run.

**Uses.** Research and evaluation of review workflows. **Not** for sizing real trials, and not evidence of clinical validity.

**Limits.** Synthetic prose is tidier than real protocols. The demo covers one design family. A held-out set this small can only detect large differences.

**Maintenance.** Changes are versioned through `schema_version` and Git history.

**License.** CC BY 4.0.
