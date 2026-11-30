#!/usr/bin/env python3
"""
경상국립대학교 캠퍼스맵(건물/시설안내)의 건물별 층 안내 텍스트를 파싱해 시드 SQL 을 만든다.

입력: 사람이 받아 둔 페이지 HTML 파일 한 개(이 스크립트는 **네트워크 요청을 하지 않는다**).
  받는 방법(1회, 천천히):  curl -sL -A "<식별 가능한 UA>" https://www.gnu.ac.kr/main/cm/map/mapBldng.do -o bldng.html
  - 가좌캠퍼스 건물 목록과 층 안내가 이 페이지의 JS(markerList)에 이미 들어 있어 추가 요청이 필요 없다.
  - 원본 HTML 은 저장소에 커밋하지 않는다(학교 콘텐츠). 커밋하는 것은 추출한 사실 정보(시드 SQL)뿐이다.

출력: backend-nestjs/src/database/seeds/0002_building_floor_info_gajwa.sql (멱등) 와 요약 리포트(stdout).

사용: python3 parse_campusmap.py <bldng.html> [--out <sql>] [--date YYYY-MM-DD]
"""
import argparse
import html
import json
import re
import sys

SOURCE = "gnu-campusmap"

# 층 표기: "1층 :", "지하1층 :", "증축부2층~3층:", "신관1층 :", "4층~6층 :", "1~2층:"
MARKER = re.compile(
    r"(?P<prefix>증축부|신관|구관|별관|본관)?\s*(?P<basement>지하)?\s*(?P<lo>\d+)\s*(?:층)?"
    r"(?:\s*[~～]\s*(?P<hi>\d+)\s*층?)?\s*[:：]"
)


def clean(s: str) -> str:
    s = html.unescape(s or "").replace("\xa0", " ")
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"[ \t]+", " ", s).strip()


def split_top_level(text: str) -> list[str]:
    """'/' 와 ',' 로 나누되 괄호 안은 나누지 않는다."""
    text = text.replace("://", "\u0000")  # URL 의 '//' 에서 나누지 않는다
    out, buf, depth = [], [], 0
    for ch in text:
        if ch in "(（":
            depth += 1
        elif ch in ")）":
            depth = max(0, depth - 1)
        if depth == 0 and ch in "/,":
            out.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
    out.append("".join(buf))
    return [re.sub(r"\s+", " ", x.replace("\u0000", "://")).strip(" •·-") for x in out if x.strip(" •·-")]


def parse_floors(cn: str):
    cn = clean(cn)
    ms = list(MARKER.finditer(cn))
    if not ms:
        return cn.lstrip("• ").strip(), []
    note = cn[: ms[0].start()].lstrip("• ").strip()
    floors = []
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(cn)
        body = cn[m.end():end].strip()
        lo = int(m.group("lo")) * (-1 if m.group("basement") else 1)
        hi = int(m.group("hi")) if m.group("hi") else lo
        label = re.sub(r"\s+", "", m.group(0).rstrip(":：")).strip()
        floors.append({"label": label, "min": lo, "max": hi, "items": split_top_level(body)})
    return note, floors


def read_markers(path: str):
    t = open(path, encoding="utf-8", errors="ignore").read()
    raw = re.findall(r"markerList\.push\(\{(.*?)\n\t\t\}\);", t, flags=re.S)

    def field(b, name):
        m = re.search(r"\n\s*" + name + r' : "(.*?)",?\s*\n', b, flags=re.S)
        return m.group(1) if m else None

    keys = ("title", "bdnbr", "campusmapDc", "campusmapCn", "campusNm", "campusmapGubun")
    return [{k: field(b, k) for k in keys} for b in raw]


def sql_str(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    ap.add_argument("--out", default="backend-nestjs/src/database/seeds/0002_building_floor_info_gajwa.sql")
    ap.add_argument("--date", required=True, help="수집일 YYYY-MM-DD")
    a = ap.parse_args()

    rows = [r for r in read_markers(a.html) if r["campusNm"] == "가좌" and r["campusmapGubun"] == "bldng"]
    stmts, report = [], []
    # 같은 건물번호가 여러 항목이면(예: 303 연구동/강의동) 층 라벨 앞에 구분을 붙여 서로 덮어쓰지 않게 한다
    counts = {}
    for r in rows:
        n = (r["bdnbr"] or "").strip()
        counts[n] = counts.get(n, 0) + 1
    for r in rows:
        num = (r["bdnbr"] or "").strip()
        if not num.isdigit() or not (r["campusmapCn"] or "").strip():
            continue  # 건물번호가 숫자가 아니거나(3-1 등) 안내 텍스트가 없으면 제외
        note, floors = parse_floors(r["campusmapCn"])
        title = clean(r["title"])
        if counts[num] > 1:
            part = (re.search(r"[(（]([^)）]+)[)）]\s*$", title) or [None, title])[1]
            for f in floors:
                f["label"] = f"[{part}] {f['label']}"
            if note:
                note = f"[{part}] {note}"
        report.append((int(num), title, len(floors), bool(note)))
        base = f"FROM building b WHERE b.legacy_build_num = {int(num)}"
        if note:
            stmts.append(
                "INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)\n"
                f"SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, {sql_str(note)}, '{SOURCE}', DATE '{a.date}' {base}\n"
                "ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;"
            )
        for f in floors:
            items = json.dumps(f["items"], ensure_ascii=False, separators=(",", ":"))
            stmts.append(
                "INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)\n"
                f"SELECT b.id, 'floor', {sql_str(f['label'])}, {f['min']}, {f['max']}, {sql_str(items)}::jsonb, NULL, '{SOURCE}', DATE '{a.date}' {base}\n"
                "ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;"
            )
    header = (
        "-- 건물별 층 안내(가좌캠퍼스) 시드 — 출처: 경상국립대학교 캠퍼스맵(건물/시설안내), 수집일 " + a.date + ".\n"
        "-- scripts/collect-gnu-campusmap/parse_campusmap.py 가 생성. 재실행 안전(UPSERT). building 이 없으면 아무것도 넣지 않는다.\n"
        "-- 층 정보는 '층별로 어떤 시설이 있는지' 목록일 뿐이며 방의 위치·크기는 포함하지 않는다.\n"
    )
    open(a.out, "w", encoding="utf-8").write(header + "\n" + "\n\n".join(stmts) + "\n")
    print(f"건물 {len(report)}곳, 문장 {len(stmts)}개 → {a.out}")
    for num, title, nf, hasnote in report:
        print(f"  {num:>4} {title} | 층 {nf}개{' + 개요' if hasnote else ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
