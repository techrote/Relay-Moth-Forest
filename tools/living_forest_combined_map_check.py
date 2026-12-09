#!/usr/bin/env python3
"""Validate the exact Living Forest 002 two-room integration.

This is a source-data compatibility check, not a browser traversal or visual
acceptance gate. It retains raw JSON value bytes as well as decoded payloads.
Run the production Room route checker separately for collision/access behavior.
"""
from __future__ import annotations
import argparse
import copy
import hashlib
import json
from pathlib import Path
import sys

LEGACY_ROOMS = (
    "quiet_nest", "lantern_lane", "tin_stream", "fern_hollow", "home_loop",
    "whisper_orchard", "star_battery", "dawn_tree", "morning_garden",
)
DECODER = json.JSONDecoder()


def skip_space(text, pos):
    while pos < len(text) and text[pos].isspace():
        pos += 1
    return pos


def object_members(text, pos=0):
    """Map each key to (decoded value, exact value start, exact value end)."""
    pos = skip_space(text, pos)
    if text[pos] != "{":
        raise ValueError("Expected JSON object")
    pos += 1
    result = {}
    while True:
        pos = skip_space(text, pos)
        if text[pos] == "}":
            return result
        key, pos = DECODER.raw_decode(text, pos)
        if not isinstance(key, str) or key in result:
            raise ValueError("Invalid or duplicate JSON object key")
        pos = skip_space(text, pos)
        if text[pos] != ":":
            raise ValueError("Expected JSON colon")
        start = skip_space(text, pos + 1)
        value, end = DECODER.raw_decode(text, start)
        result[key] = (value, start, end)
        pos = skip_space(text, end)
        if text[pos] == "}":
            return result
        if text[pos] != ",":
            raise ValueError("Expected JSON comma")
        pos += 1


def array_values(text, pos):
    pos = skip_space(text, pos)
    if text[pos] != "[":
        raise ValueError("Expected JSON array")
    pos += 1
    values = []
    while True:
        start = skip_space(text, pos)
        if text[start] == "]":
            return values
        value, end = DECODER.raw_decode(text, start)
        values.append((value, start, end))
        pos = skip_space(text, end)
        if text[pos] == "]":
            return values
        if text[pos] != ",":
            raise ValueError("Expected JSON comma")
        pos += 1


def read_source(path):
    data = Path(path).read_bytes()
    text = data.decode("utf-8")
    return {
        "path": str(path), "data": data, "text": text,
        "decoded": json.loads(text),
        "sha256": hashlib.sha256(data).hexdigest(),
        "git_blob": hashlib.sha1(
            b"blob " + str(len(data)).encode("ascii") + b"\0" + data
        ).hexdigest(),
        "bytes": len(data),
    }


def room_spans(source):
    top = object_members(source["text"])
    return object_members(source["text"], top["rooms"][1])


def raw_value(source, span):
    return source["text"][span[1]:span[2]].encode("utf-8")


def splice_rooms(base, replacements):
    spans = room_spans(base)
    text = base["text"]
    for key, replacement in sorted(
        replacements.items(), key=lambda item: spans[item[0]][1], reverse=True
    ):
        _, start, end = spans[key]
        text = text[:start] + replacement.decode("utf-8") + text[end:]
    return text.encode("utf-8")


def story_objectives(source):
    rooms_start = object_members(source["text"])["rooms"][1]
    result = {}
    for value, start, _ in array_values(source["text"], rooms_start):
        key = value["key"]
        if key in result:
            raise ValueError("Duplicate story room key")
        member = object_members(source["text"], start)["objects"]
        result[key] = (member[0], raw_value(source, member))
    return result


def editor_item(room, identity):
    matches = [item for item in room["editor_decor"]
               if item.get("editor_id") == identity]
    if len(matches) != 1:
        raise ValueError("Expected exactly one editor item: " + identity)
    return matches[0]


def node(room, identity):
    matches = [item for item in room["environment"]["nodes"]
               if item.get("id") == identity]
    if len(matches) != 1:
        raise ValueError("Expected exactly one node: " + identity)
    return matches[0]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline-maps", required=True)
    parser.add_argument("--gameplay-maps", required=True)
    parser.add_argument("--art-maps", required=True)
    parser.add_argument("--combined-maps", required=True)
    parser.add_argument("--baseline-story", required=True)
    parser.add_argument("--combined-story", required=True)
    parser.add_argument("--source", default="uncommitted")
    parser.add_argument("--output")
    args = parser.parse_args()
    sources = {
        name: read_source(getattr(args, name.replace("-", "_")))
        for name in ("baseline-maps", "gameplay-maps", "art-maps",
                     "combined-maps", "baseline-story", "combined-story")
    }
    base = sources["baseline-maps"]
    gameplay = sources["gameplay-maps"]
    art = sources["art-maps"]
    combined = sources["combined-maps"]
    spans = {name: room_spans(sources[name]) for name in
             ("baseline-maps", "gameplay-maps", "art-maps", "combined-maps")}
    checks = []

    def check(label, condition):
        checks.append({"check": label, "status": "PASS" if condition else "FAIL"})

    base_rooms = base["decoded"]["rooms"]
    combined_rooms = combined["decoded"]["rooms"]
    check("17 existing room identities and order",
          list(combined_rooms) == list(base_rooms) and len(combined_rooms) == 17)
    original_objectives = story_objectives(sources["baseline-story"])
    combined_objectives = story_objectives(sources["combined-story"])
    for key in LEGACY_ROOMS:
        check(key + ": raw room value bytes",
              raw_value(base, spans["baseline-maps"][key]) ==
              raw_value(combined, spans["combined-maps"][key]))
        check(key + ": decoded room payload",
              base_rooms[key] == combined_rooms[key])
        check(key + ": raw objective array bytes",
              original_objectives[key][1] == combined_objectives[key][1])
        check(key + ": decoded objective array",
              original_objectives[key][0] == combined_objectives[key][0])

    # Independently define the only admitted map field edits.
    expected_reservoir = copy.deepcopy(base_rooms["moonlit_reservoir"])
    expected_reservoir["objects"]["reservoir_tide_marks"] = [9, 4]
    editor_item(expected_reservoir, "lf-moonlit_reservoir-decor-13").update(
        x=152, y=79)
    check("Reservoir: only optional gauge object and matching decor move",
          gameplay["decoded"]["rooms"]["moonlit_reservoir"] ==
          expected_reservoir)

    expected_heart = copy.deepcopy(base_rooms["forest_heart"])
    node(expected_heart, "heart-cradle")["scale"] = 1.10
    for identity, fields in (
        ("lf-forest_heart-decor-13", {"x": 394, "y": 210, "scale": 0.72}),
        ("lf-forest_heart-decor-03", {"x": 216, "y": 176, "scale": 0.62}),
        ("lf-forest_heart-decor-08", {"x": 168, "y": 144, "scale": 0.58}),
    ):
        editor_item(expected_heart, identity).update(fields)
    check("Heart: only cradle scale and three existing decor transforms",
          art["decoded"]["rooms"]["forest_heart"] == expected_heart)

    reservoir_bytes = raw_value(gameplay, spans["gameplay-maps"]["moonlit_reservoir"])
    heart_bytes = raw_value(art, spans["art-maps"]["forest_heart"])
    check("Isolated gameplay map: exact baseline bytes except Reservoir",
          gameplay["data"] == splice_rooms(base, {"moonlit_reservoir": reservoir_bytes}))
    check("Isolated art map: exact baseline bytes except Heart",
          art["data"] == splice_rooms(base, {"forest_heart": heart_bytes}))
    check("Combined full file: exact baseline bytes plus two authenticated room values",
          combined["data"] == splice_rooms(
              base, {"moonlit_reservoir": reservoir_bytes, "forest_heart": heart_bytes}))
    expected_combined = copy.deepcopy(gameplay["decoded"])
    expected_combined["rooms"]["forest_heart"] = art["decoded"]["rooms"]["forest_heart"]
    check("Combined decoded file: gameplay map plus qualified Heart only",
          combined["decoded"] == expected_combined)
    for key in base_rooms:
        if key != "forest_heart":
            check(key + ": exact raw room bytes versus gameplay checkpoint",
                  raw_value(combined, spans["combined-maps"][key]) ==
                  raw_value(gameplay, spans["gameplay-maps"][key]))

    receipt = {
        "schema": "relay-moth-combined-map-compatibility/v1",
        "source": args.source,
        "scope": "Exact source data compatibility; not browser play or visual acceptance.",
        "status": "PASS" if all(c["status"] == "PASS" for c in checks) else "FAIL",
        "checks": checks,
        "check_count": len(checks),
        "original_room_count": len(LEGACY_ROOMS),
        "only_changed_rooms": ["moonlit_reservoir", "forest_heart"],
        "sources": {
            name: {key: value for key, value in item.items()
                   if key in ("path", "sha256", "git_blob", "bytes")}
            for name, item in sources.items()
        },
    }
    result = json.dumps(receipt, indent=2) + "\n"
    if args.output:
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        Path(args.output).write_text(result, encoding="utf-8")
    print(json.dumps({
        "status": receipt["status"], "checks": len(checks),
        "failed": [c["check"] for c in checks if c["status"] == "FAIL"],
        "source": args.source,
        "map_sha256": combined["sha256"], "map_git_blob": combined["git_blob"],
        "map_bytes": combined["bytes"],
    }))
    return 0 if receipt["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
