#!/usr/bin/env python3
"""
OpenStreetMap(Overpass `out geom`) 원본 → 앱용 경량 정적 파일(mobile/src/assets/campus-osm.json).

사용: convert_osm_campus.py <building.json> <highway.json> <other.json> <out.json>
조회 쿼리(모두 bbox 35.148,128.090,35.161,128.106):
  building : way["building"]
  highway  : way["highway"]
  other    : way["waterway"], way["leisure"~"pitch|track|stadium"]
데이터 © OpenStreetMap contributors, ODbL — 앱 화면에 출처를 표기한다.
좌표는 소수 5자리(약 1m)로 줄인다.
"""
import json
import sys

MAJOR = {"primary", "secondary", "tertiary", "unclassified", "residential", "living_street"}
FOOT = {"footway", "path", "pedestrian", "cycleway", "track"}


def pts(e):
    return [[round(p["lat"], 5), round(p["lon"], 5)] for p in e.get("geometry", [])]


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)["elements"]


def main(argv):
    b_path, h_path, o_path, out = argv
    buildings, roads, water, pitches = [], {"major": [], "minor": [], "foot": [], "steps": []}, [], []

    for e in load(b_path):
        p = pts(e)
        if len(p) >= 4 and p[0] == p[-1]:
            t = e.get("tags", {})
            buildings.append({"pts": p, "name": t.get("name") or t.get("name:ko")})

    for e in load(h_path):
        t, p = e.get("tags", {}), pts(e)
        if len(p) < 2:
            continue
        h = t.get("highway")
        if h == "steps":
            roads["steps"].append(p)
        elif h in MAJOR:
            roads["major"].append(p)
        elif h in FOOT:
            roads["foot"].append(p)
        elif h == "service":
            roads["minor"].append(p)

    for e in load(o_path):
        t, p = e.get("tags", {}), pts(e)
        if "waterway" in t and len(p) >= 2:
            water.append(p)
        elif t.get("leisure") in {"pitch", "track", "stadium"} and len(p) >= 4:
            pitches.append({"pts": p, "kind": t["leisure"]})

    data = {
        "attribution": "© OpenStreetMap contributors (ODbL)",
        "buildings": buildings,
        "roads": roads,
        "water": water,
        "pitches": pitches,
    }
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print({k: (len(v) if not isinstance(v, dict) else {kk: len(vv) for kk, vv in v.items()}) for k, v in data.items() if k != "attribution"})


if __name__ == "__main__":
    main(sys.argv[1:])
