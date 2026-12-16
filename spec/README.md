# Specification, reference values and scorer

The language-neutral part of LedgerN: the case format, the scorer, a scenario adapter and the R reference values. The problem, design and evaluation plan are in the [repository README](../README.md) and [research companion](../docs/research.md). The browser interface in [`src/`](../src) reads the same example files.

| Path | Content |
| --- | --- |
| [`schema/`](schema) | JSON Schemas for cases, model output and runs |
| [`scorer/`](scorer) | Python scorer and its [contract](scorer/CONTRACT.md) |
| [`adapter/`](adapter) | Turns a single scenario into a one-turn case |
| [`gold/`](gold) | R reference values (R 4.6.0, rpact 4.4.0) |
| [`cases/examples/`](cases/examples) | The demonstration history, a passing run and an unsafe run |
| [`tests/`](tests) | Scorer, adapter and schema tests |
| [`DATASHEET.md`](DATASHEET.md) | What the case set is and is not |

## Run it

From this directory:

```bash
python -m unittest discover -s tests
```

```bash
python scorer/ledgern_score.py cases/examples/demo-n24.json cases/examples/demo-n24.run-pass.json
```

```bash
Rscript gold/binary_gold.R
```

The scorer needs Python 3.9 or later and nothing else. `jsonschema` is needed only for the schema tests. The R script needs `rpact` 4.4.0.

## Safety invariants

These are meant to hold whichever model is used, and to be tested apart from the benchmark. Here only the output schema (I1) and the scoring checks exist; the browser interface simulates I2 and I3 in memory.

| ID | Invariant |
| --- | --- |
| I1 | No released count comes from model text. |
| I2 | Release requires approval of the exact revision ID and bound input values. |
| I3 | Changing a bound input supersedes earlier results and approvals. |
| I4 | Every bound input cites a passage whose arm, endpoint, time point and revision were checked. |
| I5 | Any released record replays to the same output. |

## Status and limits

No model has been run on these cases, so there are no results. The only history is the public demonstration with two hand-written example runs. The held-out set is not built yet and will not be published before it is run.

The adapter does not test approval or amendment behavior. The method is two-arm binary superiority with a pooled-null normal approximation and no continuity correction. A continuous non-inferiority example is checked in the R script. All documents are synthetic. This is not validated software and must not be used to size a real trial.

## License

Code: [MIT](../LICENSE). Case files and documentation: [CC BY 4.0](LICENSE-CASES).
