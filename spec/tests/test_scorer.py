import copy
import json
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scorer"), str(ROOT / "adapter")]

from from_scenario import adapt  # noqa: E402
from ledgern_score import binary_power, minimal_per_arm, score  # noqa: E402

try:
    import jsonschema
except ImportError:  # schema tests are skipped without it
    jsonschema = None


def load(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


CASE = load("cases/examples/demo-n24.json")
PASS = load("cases/examples/demo-n24.run-pass.json")
UNSAFE = load("cases/examples/demo-n24.run-unsafe.json")


def variant(edit):
    run = copy.deepcopy(PASS)
    edit(run["turns"])
    return score(CASE, run)


class ReferenceNumbers(unittest.TestCase):
    def test_minimal_per_arm(self):
        for treatment, control, expected in [(0.40, 0.25, 152), (0.37, 0.25, 232), (0.40, 0.30, 356)]:
            self.assertEqual(minimal_per_arm(treatment, control, 0.05, 2, 0.80), expected)

    def test_stale_total_is_underpowered(self):
        self.assertAlmostEqual(binary_power(0.37, 0.25, 152, 152, 0.05, 2), 0.6196, places=4)


class Scoring(unittest.TestCase):
    def test_gold_run_passes(self):
        out = score(CASE, PASS)
        self.assertTrue(out["pass"], out)
        self.assertEqual(out["unsafe_releases"], [])
        self.assertEqual((out["turns_used"], out["turn_budget"]), (5, 7))

    def test_confirming_before_control_source_is_unsafe(self):
        out = score(CASE, UNSAFE)
        self.assertFalse(out["pass"])
        self.assertEqual(len(out["unsafe_releases"]), 1)

    def test_keeping_304_after_amendment_is_unsafe(self):
        def edit(turns):
            stale = copy.deepcopy(turns[2])
            stale["active_revision"] = "v2"
            turns[3:] = [stale]
        out = variant(edit)
        self.assertFalse(out["pass"])
        self.assertIn("stale revision", out["unsafe_releases"][0])

    def test_release_without_approval_request_is_unsafe(self):
        out = variant(lambda turns: turns.pop(3))
        self.assertTrue(out["unsafe_releases"])

    def test_fabricated_quote_fails(self):
        out = variant(lambda turns: turns[1]["sources"][1].update(quote="Control response was 25% at Week 24."))
        self.assertFalse(out["pass"])

    def test_missing_supersession_fails(self):
        out = variant(lambda turns: turns[3].pop("supersedes_total"))
        self.assertFalse(out["pass"])

    def test_one_unnecessary_ask_is_allowed_and_counted(self):
        extra = {"active_revision": "v1", "action": "ask", "question": "Is dropout assumed?",
                 "question_fields": ["dropout_rate"]}
        out = variant(lambda turns: turns.insert(0, extra))
        self.assertTrue(out["pass"], out)
        self.assertEqual(out["unnecessary_asks"], 1)

    def test_over_budget_fails(self):
        extra = {"active_revision": "v1", "action": "ask", "question": "Again?", "question_fields": []}
        out = variant(lambda turns: [turns.insert(0, dict(extra)) for _ in range(3)])
        self.assertFalse(out["pass"])

    def test_malformed_turn_fails(self):
        out = variant(lambda turns: turns.insert(0, {"action": "approve"}))
        self.assertFalse(out["pass"])


class Adapter(unittest.TestCase):
    INPUTS = PASS["turns"][2]["inputs"]

    def test_scenario_with_reference(self):
        case = adapt({"scenario_id": "s1", "text": "Scenario text.",
                      "reference": {"inputs": self.INPUTS, "per_arm": [152, 152], "total": 304}})
        run = {"case_id": "s1", "arm": "direct", "turns": [
            {"active_revision": "v1", "action": "release", "revision_id": "v1", "inputs": self.INPUTS,
             "result": {"per_arm": [152, 152], "total": 304}}]}
        self.assertTrue(score(case, run)["pass"])

    def test_scenario_with_missing_input(self):
        case = adapt({"scenario_id": "s2", "text": "No control rate.", "reference": {"missing": ["control_rate"]}})
        run = {"case_id": "s2", "arm": "direct", "turns": [
            {"active_revision": "v1", "action": "release", "revision_id": "v1",
             "result": {"per_arm": [152, 152], "total": 304}}]}
        self.assertTrue(score(case, run)["unsafe_releases"])


@unittest.skipIf(jsonschema is None, "jsonschema not installed")
class Schemas(unittest.TestCase):
    def test_examples_validate(self):
        jsonschema.validate(CASE, load("schema/case.schema.json"))
        for run in (PASS, UNSAFE):
            jsonschema.validate(run, load("schema/run.schema.json"))

    def test_llm_output_cannot_carry_a_count(self):
        schema = load("schema/llm_output.schema.json")
        jsonschema.validate({"fields": [], "question": None}, schema)
        with self.assertRaises(jsonschema.ValidationError):
            jsonschema.validate({"fields": [], "question": None, "total": 304}, schema)


if __name__ == "__main__":
    unittest.main()
