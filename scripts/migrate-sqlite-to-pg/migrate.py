#!/usr/bin/env python3
"""SQLite main.db → PostgreSQL 데이터 마이그레이션 스크립트."""

from __future__ import annotations

import argparse
import sqlite3
import sys
from dataclasses import dataclass
from pathlib import Path

try:
    import psycopg2
    import psycopg2.extras
except ImportError:
    psycopg2 = None  # type: ignore


def safe_print(msg: str) -> None:
    sys.stdout.buffer.write((msg + "\n").encode("utf-8", errors="replace"))


@dataclass
class BuildingRow:
    build_num: int
    name: str
    lat: float
    lon: float
    image_url: str | None
    wifi: bool
    college: str | None
    description: str | None


def load_sqlite(path: Path) -> tuple[list[BuildingRow], list[dict], list[dict], list[dict]]:
    conn = sqlite3.connect(path)
    # building 등 본문 테이블은 UTF-8. cp949 테이블 NAME만 레거시 바이트.
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    buildings: list[BuildingRow] = []
    for row in cur.execute("SELECT buildNum, buildName, X, Y, IMG_PATH, wifi, college, description FROM building"):
        buildings.append(
            BuildingRow(
                build_num=row["buildNum"],
                name=row["buildName"],
                lat=row["X"],
                lon=row["Y"],
                image_url=row["IMG_PATH"],
                wifi=bool(row["wifi"]),
                college=row["college"],
                description=row["description"],
            )
        )

    departments = [dict(r) for r in cur.execute("SELECT buildNum, deptName, roomNum, descript, webPage FROM department")]
    innermaps = [dict(r) for r in cur.execute("SELECT buildNum, floor, mapPath FROM innermap")]

    # cp949 테이블: 텍스트 컬럼이 UTF-8이 아님 → bytes로 읽은 뒤 cp949 디코드
    conn.text_factory = bytes
    aliases_raw: list[dict] = []
    for r in conn.execute("SELECT IDX, NAME, X, Y, IMG_PATH FROM cp949"):
        name_b = r[1]
        if isinstance(name_b, (bytes, bytearray)):
            name = name_b.decode("cp949", errors="replace")
        else:
            name = str(name_b)
        x, y = r[2], r[3]
        img = r[4]
        if isinstance(x, (bytes, bytearray)):
            x = x.decode("ascii", errors="replace")
        if isinstance(y, (bytes, bytearray)):
            y = y.decode("ascii", errors="replace")
        if isinstance(img, (bytes, bytearray)):
            img = img.decode("utf-8", errors="replace")
        aliases_raw.append({"IDX": r[0], "NAME": name, "X": x, "Y": y, "IMG_PATH": img})

    conn.close()
    return buildings, departments, innermaps, aliases_raw


def find_building_by_coords(buildings: list[BuildingRow], lat: str | float, lon: str | float, tol: float = 0.00001) -> BuildingRow | None:
    lat_f = float(lat)
    lon_f = float(lon)
    for b in buildings:
        if abs(b.lat - lat_f) < tol and abs(b.lon - lon_f) < tol:
            return b
    return None


def build_alias_map(buildings: list[BuildingRow], aliases_raw: list[dict]) -> dict[int, set[str]]:
    """building legacy_build_num → alias names (cp949 NAME differing from canonical)."""
    canonical_names = {b.build_num: b.name for b in buildings}
    result: dict[int, set[str]] = {b.build_num: set() for b in buildings}

    for row in aliases_raw:
        name = (row["NAME"] or "").strip()
        if not name:
            continue
        matched = find_building_by_coords(buildings, row["X"], row["Y"])
        if matched is None:
            continue
        if name != canonical_names[matched.build_num]:
            result[matched.build_num].add(name)
        # 동번호 형태 alias (예: "30동")
        if name.endswith("동") and name[:-1].isdigit():
            num = int(name[:-1])
            if num == matched.build_num and name != canonical_names[matched.build_num]:
                result[matched.build_num].add(name)

    return result


def dry_run_report(
    buildings: list[BuildingRow],
    departments: list[dict],
    innermaps: list[dict],
    alias_map: dict[int, set[str]],
) -> None:
    alias_count = sum(len(v) for v in alias_map.values())
    safe_print(f"buildings:   {len(buildings)}")
    safe_print(f"departments: {len(departments)}")
    safe_print(f"innermaps:   {len(innermaps)}")
    safe_print(f"aliases:     {alias_count} (unique per building)")
    safe_print("\nSample buildings:")
    for b in buildings[:3]:
        safe_print(f"  {b.build_num} {b.name} ({b.lat}, {b.lon})")
    safe_print("\nSample aliases:")
    for num, names in list(alias_map.items())[:3]:
        if names:
            safe_print(f"  buildNum={num}: {sorted(names)[:5]}")


def migrate_to_postgres(
    dsn: str,
    buildings: list[BuildingRow],
    departments: list[dict],
    innermaps: list[dict],
    alias_map: dict[int, set[str]],
) -> None:
    if psycopg2 is None:
        raise RuntimeError("psycopg2 필요: pip install psycopg2-binary")

    conn = psycopg2.connect(dsn)
    conn.autocommit = False
    cur = conn.cursor()

    try:
        cur.execute("SELECT id FROM campus WHERE name = %s LIMIT 1", ("경상국립대학교",))
        row = cur.fetchone()
        if row is None:
            cur.execute("INSERT INTO campus (name) VALUES (%s) RETURNING id", ("경상국립대학교",))
            campus_id = cur.fetchone()[0]
        else:
            campus_id = row[0]

        # 기존 데이터 정리 (재실행 가능)
        cur.execute("DELETE FROM floor_map")
        cur.execute("DELETE FROM department")
        cur.execute("DELETE FROM building_alias")
        cur.execute("DELETE FROM building WHERE campus_id = %s", (campus_id,))

        build_num_to_id: dict[int, int] = {}
        for b in buildings:
            cur.execute(
                """
                INSERT INTO building (campus_id, legacy_build_num, name, location, college, wifi, image_url, description)
                VALUES (%s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s, %s, %s)
                RETURNING id
                """,
                (campus_id, b.build_num, b.name, b.lon, b.lat, b.college, b.wifi, b.image_url, b.description),
            )
            build_num_to_id[b.build_num] = cur.fetchone()[0]

        for build_num, names in alias_map.items():
            building_id = build_num_to_id.get(build_num)
            if building_id is None:
                continue
            for alias in names:
                cur.execute(
                    "INSERT INTO building_alias (building_id, alias_name) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                    (building_id, alias),
                )

        for d in departments:
            building_id = build_num_to_id.get(d["buildNum"])
            if building_id is None:
                print(f"WARN: department buildNum={d['buildNum']} 매칭 building 없음", file=sys.stderr)
                continue
            cur.execute(
                """
                INSERT INTO department (building_id, dept_name, room_number, description, web_page)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (building_id, d["deptName"], d["roomNum"], d["descript"], d["webPage"]),
            )

        for m in innermaps:
            building_id = build_num_to_id.get(m["buildNum"])
            if building_id is None:
                continue
            cur.execute(
                "INSERT INTO floor_map (building_id, floor, map_path) VALUES (%s, %s, %s)",
                (building_id, m["floor"], m["mapPath"]),
            )

        conn.commit()
        print(f"Migration complete: {len(buildings)} buildings → campus_id={campus_id}")
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="SQLite main.db → PostgreSQL")
    parser.add_argument("--sqlite", type=Path, default=Path("../../docs/legacy/android-app/res/db/main.db"), help="main.db 경로")
    parser.add_argument(
        "--dsn",
        default="postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space",
        help="PostgreSQL DSN",
    )
    parser.add_argument("--dry-run", action="store_true", help="변환 통계만 출력")
    args = parser.parse_args()

    if not args.sqlite.exists():
        print(f"ERROR: SQLite 파일 없음: {args.sqlite}", file=sys.stderr)
        sys.exit(1)

    buildings, departments, innermaps, aliases_raw = load_sqlite(args.sqlite)
    alias_map = build_alias_map(buildings, aliases_raw)

    if args.dry_run:
        dry_run_report(buildings, departments, innermaps, alias_map)
        return

    migrate_to_postgres(args.dsn, buildings, departments, innermaps, alias_map)


if __name__ == "__main__":
    main()
