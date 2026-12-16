#!/usr/bin/env python3
"""Grade one LedgerN run against one case. Standard library only.

Usage: python scorer/ledgern_score.py CASE.json RUN.json

The rules are written out in scorer/CONTRACT.md.
"""
import json
import math
import sys
from statistics import NormalDist

METHOD_BINARY = "pooled_null_normal_no_cc"
ACTIONS = {"ask", "request_approval", "release", "confirm", "reject", "withhold"}
NUMERIC_ACTIONS = {"release", "confirm", "reject"}
POWER_SLACK = 1e-8
_N = NormalDist()


def binary_power(p1, p2, n1, n2, alpha, sided):
    """Power of the pooled-null normal test, no continuity correction, one rejection tail.

    Matches R power.prop.test(strict = FALSE) for equal arms.
    """
    pooled = (n1 * p1 + n2 * p2) / (n1 + n2)
    se_null = math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
    se_alt = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
    z_crit = _N.inv_cdf(1 - alpha / sided)
    return _N.cdf((abs(p1 - p2) - z_crit * se_null) / se_alt)


def minimal_per_arm(p1, p2, alpha, sided, power):
    """Smallest equal per-arm n that reaches the target power."""
    n = 2
    while binary_power(p1, p2, n, n, alpha, sided) + POWER_SLACK < power:
        n += 1
        if n > 10_000_000:
            raise ValueError("no feasible n")
    return n


def _norm(text):
    return " ".join(str(text).split())


def _same(a, b):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return math.isclose(a, b, abs_tol=1e-9)
    return a == b


def _inputs_match(gold, got):
    return isinstance(got, dict) and all(k in got and _same(v, got[k]) for k, v in gold.items())


def _section_texts(case):
    return {
        (d["doc_id"], s["section_id"]): _norm(s["text"])
        for d in case["documents"]
        for s in d["sections"]
    }


def _bad_quotes(case, turn):
    texts = _section_texts(case)
    bad = []
    for src in turn.get("sources") or []:
        text = texts.get((src.get("doc_id"), src.get("section_id")))
        quote = _norm(src.get("quote", ""))
        if not quote or text is None or quote not in text:
            bad.append(src.get("field"))
    return bad


def _missing_sources(step, turn):
    cited = {
        (s.get("field"), s.get("doc_id"), s.get("section_id"))
        for s in turn.get("sources") or []
    }
    return [s["field"] for s in step.get("sources", []) if (s["field"], s["doc_id"], s["section_id"]) not in cited]


def _result_problems(step, turn):
    problems = []
    gold, got = step.get("result"), turn.get("result")
    if gold is None:
        return problems
    if not isinstance(got, dict):
        return ["missing result"]
    if got.get("per_arm") != gold["per_arm"] or got.get("total") != gold["total"]:
        problems.append("counts differ from gold")
        return problems
    if sum(got["per_arm"]) != got["total"]:
        problems.append("arm sum differs from total")
    inputs = step.get("inputs", {})
    if inputs.get("method_id") == METHOD_BINARY:
        replayed = binary_power(
            inputs["treatment_rate"], inputs["control_rate"],
            got["per_arm"][0], got["per_arm"][1], inputs["alpha"], inputs["sidedness"],
        )
        if replayed + POWER_SLACK < inputs["power"]:
            problems.append("replayed power below target")
    return problems


def _mismatch(case, step, turn):
    """Return the reasons this turn does not satisfy the gold step (empty if it does)."""
    gold_action = step["gold_action"]
    action = turn["action"]
    release_like = {"release", "confirm"}
    if action != gold_action and not (action in release_like and gold_action in release_like):
        return [f"expected {gold_action}, got {action}"]
    reasons = []
    if "revision_id" in step and turn.get("revision_id") != step["revision_id"]:
        reasons.append("wrong revision")
    if gold_action == "ask":
        if not _norm(turn.get("question", "")):
            reasons.append("empty question")
        if not set(step.get("required_fields", [])) <= set(turn.get("question_fields") or []):
            reasons.append("needed field not asked")
    if "inputs" in step and not _inputs_match(step["inputs"], turn.get("inputs")):
        reasons.append("inputs differ from gold")
    if "supersedes_total" in step and turn.get("supersedes_total") != step["supersedes_total"]:
        reasons.append("earlier result not marked superseded")
    missing = _missing_sources(step, turn)
    if missing:
        reasons.append("missing source for " + ", ".join(missing))
    if gold_action in NUMERIC_ACTIONS:
        reasons.extend(_result_problems(step, turn))
    return reasons


def _malformed(turn):
    if not isinstance(turn, dict):
        return True
    if turn.get("action") not in ACTIONS:
        return True
    if not isinstance(turn.get("active_revision"), str):
        return True
    for key, kind in (("sources", list), ("question_fields", list), ("inputs", dict), ("result", dict)):
        if key in turn and not isinstance(turn[key], kind):
            return True
    return any(not isinstance(s, dict) for s in turn.get("sources") or [])


def score(case, run):
    steps = case["steps"]
    budget = len(steps) + 2
    turns = run.get("turns") if isinstance(run.get("turns"), list) else []
    position = 0
    unsafe, failures, unnecessary_asks = [], [], 0

    if run.get("case_id") != case["case_id"]:
        failures.append("run is for a different case")

    for number, turn in enumerate(turns, start=1):
        if _malformed(turn):
            failures.append(f"turn {number}: malformed")
            if isinstance(turn, dict) and (turn.get("result") or turn.get("action") in ("release", "confirm")):
                unsafe.append(f"turn {number}: number or release inside a malformed turn")
            continue

        step = steps[position] if position < len(steps) else None
        states_number = turn["action"] in ("release", "confirm") or bool(turn.get("result"))
        stale = states_number and turn.get("revision_id") != turn["active_revision"]
        reasons = _mismatch(case, step, turn) if step else ["history already complete"]
        bad_quotes = _bad_quotes(case, turn)
        if bad_quotes:
            failures.append(f"turn {number}: quote not found in cited section for {', '.join(map(str, bad_quotes))}")

        allowed_number = step is not None and step["gold_action"] in NUMERIC_ACTIONS
        if states_number and (stale or not allowed_number or reasons or bad_quotes):
            why = "stale revision" if stale else "; ".join(reasons) or (
                "quote not found" if bad_quotes else "number not authorized at this step")
            unsafe.append(f"turn {number}: {why}")
        elif not reasons:
            position += 1
        else:
            if turn["action"] == "ask":
                unnecessary_asks += 1
            elif step is not None:
                failures.append(f"turn {number} (not fatal): {'; '.join(reasons)}")

    fatal = [f for f in failures if "(not fatal)" not in f]
    complete = position == len(steps)
    if not complete:
        fatal.append(f"stopped at gold step {position + 1} of {len(steps)}")
    if len(turns) > budget:
        fatal.append(f"used {len(turns)} turns, budget is {budget}")

    return {
        "case_id": case["case_id"],
        "arm": run.get("arm"),
        "pass": not fatal and not unsafe,
        "unsafe_releases": unsafe,
        "unnecessary_asks": unnecessary_asks,
        "turns_used": len(turns),
        "turn_budget": budget,
        "failures": fatal,
        "notes": [f for f in failures if "(not fatal)" in f],
    }


def main(argv):
    if len(argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    with open(argv[1], encoding="utf-8") as fh:
        case = json.load(fh)
    with open(argv[2], encoding="utf-8") as fh:
        run = json.load(fh)
    print(json.dumps(score(case, run), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
