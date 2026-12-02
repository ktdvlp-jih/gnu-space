#!/usr/bin/env python3
"""
앱 지도 자산(mobile/src/assets/campus-osm.json)의 길 데이터 → 백엔드 길찾기용 보행로 파일.

사용: python3 scripts/osm-campus/build_walk_graph.py
데이터 © OpenStreetMap contributors, ODbL.
통행 제한 태그(access, foot)는 원본 변환에서 버려졌으므로 반영되지 않는다.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "mobile/src/assets/campus-osm.json"
OUT = ROOT / "backend-nestjs/src/modules/routes/data/campus-walk.json"


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    lines = [
        {"steps": kind == "steps", "pts": pts}
        for kind in ("major", "minor", "foot", "steps")
        for pts in data["roads"][kind]
    ]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps({"attribution": data["attribution"], "lines": lines}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(len(lines), "lines ->", OUT.relative_to(ROOT), OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
