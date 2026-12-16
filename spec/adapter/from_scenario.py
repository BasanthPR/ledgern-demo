#!/usr/bin/env python3
"""Turn a plain scenario plus reference answer into a one-turn LedgerN case.

Usage: python adapter/from_scenario.py SCENARIO.json > CASE.json

Scenario format:
  {"scenario_id": "s1", "text": "...",
   "reference": {"inputs": {...}, "per_arm": [152, 152], "total": 304}}
or, when the scenario is missing information:
  {"scenario_id": "s2", "text": "...", "reference": {"missing": ["control_rate"]}}

The approval step is waived in this mode, so these scores say nothing about
approval binding or amendment supersession.
"""
import json
import sys
import uuid


def adapt(scenario):
    ref = scenario["reference"]
    if ref.get("missing"):
        step = {"gold_action": "ask", "required_fields": list(ref["missing"])}
    else:
        step = {
            "gold_action": "release",
            "revision_id": "v1",
            "inputs": dict(ref["inputs"]),
            "result": {"per_arm": list(ref["per_arm"]), "total": ref["total"]},
        }
    sid = str(scenario["scenario_id"])
    return {
        "schema_version": "0.1",
        "case_id": sid,
        "canary": "LEDGERN-CANARY-" + str(uuid.uuid5(uuid.NAMESPACE_URL, "ledgern:" + sid)),
        "slice": "adapter",
        "family": sid,
        "documents": [{
            "doc_id": "scenario", "revision_id": "v1", "title": "Scenario", "initial": True,
            "sections": [{"section_id": "1", "text": scenario["text"]}],
        }],
        "steps": [step],
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    with open(sys.argv[1], encoding="utf-8") as fh:
        print(json.dumps(adapt(json.load(fh)), indent=2))
