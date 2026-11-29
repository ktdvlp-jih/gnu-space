#!/usr/bin/env python3
"""
GNU-SPACE 전환 계약 검증 — 구 API(Spring Boot)와 신 API(NestJS) 응답 구조 비교.

적용 Skill: api-contract-verification
  - 판정 어휘: compatible / approved-deviation / incompatible / not-tested / blocked
  - 육안 비교 금지 → 구조적(JSON) 비교
  - 동적 필드만 마스킹. 의미 있는 차이를 정규화로 지우지 않는다
  - HTTP 200 이라는 이유로 compatible 처리하지 않는다

사용법:
  ./capture.sh http://127.0.0.1:8080 ./spring     # 구 API
  ./capture.sh http://127.0.0.1:8082 ./nestjs     # 신 API
  python3 compare.py spring nestjs
  python3 compare.py spring nestjs --tolerance 1e-6   # 부동소수 허용오차
  python3 compare.py spring nestjs --strict           # 승인된 차이도 실패 처리

승인된 의도적 차이는 deviations.json 에 선언한다. 선언된 상태코드 전이와
정확히 일치할 때만 approved-deviation 으로 인정하며, 다르면 incompatible 이다.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# 요청마다 값이 바뀌는 필드. 값은 비교하지 않고 "존재·타입"만 본다.
DYNAMIC_FIELDS = {"accessToken"}

# 부동소수 비교 기본 허용오차.
# distanceMeters 는 PostGIS sphere 모드와 기존 Java Haversine 의 지구반경 상수 차이로
# 상대오차 약 1.4e-6 이 발생한다 (API-INVENTORY.md 3.3 참조).
DEFAULT_TOLERANCE = 2e-6


class Diff:
    def __init__(self) -> None:
        self.items: list[str] = []

    def add(self, path: str, msg: str) -> None:
        self.items.append(f"{path or '$'}: {msg}")

    def __bool__(self) -> bool:
        return bool(self.items)


def type_name(v: object) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "boolean"
    if isinstance(v, (int, float)):
        return "number"
    if isinstance(v, str):
        return "string"
    if isinstance(v, list):
        return "array"
    if isinstance(v, dict):
        return "object"
    return type(v).__name__


def compare(old: object, new: object, diff: Diff, tol: float, path: str = "") -> None:
    # null vs 누락 vs 빈문자열을 구분해야 하므로 타입부터 본다
    if type_name(old) != type_name(new):
        diff.add(path, f"타입 불일치 old={type_name(old)} new={type_name(new)}")
        return

    if isinstance(old, dict):
        assert isinstance(new, dict)
        missing = [k for k in old if k not in new]
        extra = [k for k in new if k not in old]
        if missing:
            diff.add(path, f"신 응답에 키 누락 {missing}")
        if extra:
            diff.add(path, f"신 응답에 키 추가 {extra}")
        for k in old:
            if k not in new:
                continue
            child = f"{path}.{k}" if path else k
            if k in DYNAMIC_FIELDS:
                # 동적 필드: 값은 비교하지 않되 타입과 비어있지 않음은 확인
                if type_name(old[k]) != type_name(new[k]):
                    diff.add(child, f"동적 필드 타입 불일치 {type_name(old[k])} vs {type_name(new[k])}")
                elif isinstance(new[k], str) and not new[k]:
                    diff.add(child, "동적 필드가 빈 문자열")
                continue
            compare(old[k], new[k], diff, tol, child)
        return

    if isinstance(old, list):
        assert isinstance(new, list)
        if len(old) != len(new):
            diff.add(path, f"배열 길이 불일치 old={len(old)} new={len(new)}")
        # 정렬은 계약이다 → 인덱스 단위로 비교한다 (정렬 후 비교 금지)
        for i in range(min(len(old), len(new))):
            compare(old[i], new[i], diff, tol, f"{path}[{i}]")
        return

    if isinstance(old, bool) or isinstance(new, bool):
        if old != new:
            diff.add(path, f"값 불일치 old={old!r} new={new!r}")
        return

    if isinstance(old, (int, float)):
        if old == new:
            return
        denom = max(abs(float(old)), 1e-12)
        rel = abs(float(old) - float(new)) / denom
        if rel > tol:
            diff.add(path, f"수치 불일치 old={old!r} new={new!r} (상대오차 {rel:.3e} > {tol:.0e})")
        return

    if old != new:
        o, n = repr(old), repr(new)
        if len(o) > 80:
            o = o[:77] + "...'"
        if len(n) > 80:
            n = n[:77] + "...'"
        diff.add(path, f"값 불일치 old={o} new={n}")


def load_deviations(base: Path) -> dict[str, dict[str, str]]:
    """승인된 의도적 차이 선언을 읽는다. 파일이 없으면 승인된 차이가 없다는 뜻이다."""
    f = base / "deviations.json"
    if not f.exists():
        return {}
    data = json.loads(f.read_text(encoding="utf-8"))
    return data.get("deviations", {})


def read_status(d: Path) -> dict[str, str]:
    f = d / "_status.txt"
    if not f.exists():
        return {}
    out: dict[str, str] = {}
    for line in f.read_text().splitlines():
        parts = line.split()
        if len(parts) == 2:
            out[parts[0]] = parts[1]
    return out


def load_json(f: Path) -> tuple[object, str | None]:
    """반환: (파싱값, 오류메시지). 빈 파일은 (None, None) — 본문 없는 응답(403 등)."""
    if not f.exists():
        return None, "파일 없음"
    raw = f.read_text().strip()
    if not raw:
        return None, None
    try:
        return json.loads(raw), None
    except json.JSONDecodeError as e:
        return None, f"JSON 파싱 실패: {e}"


def main() -> int:
    ap = argparse.ArgumentParser(description="구/신 API 계약 비교")
    ap.add_argument("old_dir", help="구 API 캡처 디렉터리 (예: spring)")
    ap.add_argument("new_dir", help="신 API 캡처 디렉터리 (예: nestjs)")
    ap.add_argument("--tolerance", type=float, default=DEFAULT_TOLERANCE,
                    help=f"부동소수 상대 허용오차 (기본 {DEFAULT_TOLERANCE:.0e})")
    ap.add_argument("--verbose", action="store_true", help="일치 항목의 상세도 출력")
    ap.add_argument("--strict", action="store_true",
                    help="deviations.json 의 승인된 차이도 실패로 처리")
    args = ap.parse_args()

    base = Path(__file__).resolve().parent
    old_dir = Path(args.old_dir) if Path(args.old_dir).is_absolute() else base / args.old_dir
    new_dir = Path(args.new_dir) if Path(args.new_dir).is_absolute() else base / args.new_dir

    if not old_dir.is_dir():
        print(f"구 API 캡처 디렉터리 없음: {old_dir}", file=sys.stderr)
        return 2

    old_status = read_status(old_dir)
    if not old_status:
        print(f"_status.txt 없음 또는 비어있음: {old_dir}", file=sys.stderr)
        return 2

    if not new_dir.is_dir():
        print(f"신 API 캡처 없음: {new_dir}")
        print(f"→ 전체 {len(old_status)}건 not-tested. capture.sh 로 신 API를 먼저 캡처하세요.")
        return 1

    new_status = read_status(new_dir)
    deviations = {} if args.strict else load_deviations(base)

    verdicts: dict[str, list[str]] = {
        "compatible": [], "approved-deviation": [],
        "incompatible": [], "not-tested": [], "blocked": []
    }
    details: list[tuple[str, list[str]]] = []

    for name in old_status:
        oc = old_status[name]
        nc = new_status.get(name)

        if nc is None:
            verdicts["not-tested"].append(name)
            continue

        # 승인된 의도적 차이인지 먼저 판별한다.
        # 엔드포인트 이름만으로 넘기지 않고, 선언된 상태코드 전이와 정확히 일치해야 한다.
        declared = deviations.get(name)
        if declared is not None and declared.get("old_status") == oc and declared.get("new_status") == nc:
            verdicts["approved-deviation"].append(name)
            details.append((name, [
                f"승인된 차이 {oc} → {nc} (승인 {declared.get('approved', '?')})",
                declared.get("reason", ""),
            ]))
            continue

        diff = Diff()
        if oc != nc:
            diff.add("", f"상태코드 불일치 old={oc} new={nc}")
            if declared is not None:
                diff.add("", f"deviations.json 에 선언된 전이는 "
                             f"{declared.get('old_status')} → {declared.get('new_status')} 인데 실제와 다르다")

        ov, oerr = load_json(old_dir / f"{name}.json")
        nv, nerr = load_json(new_dir / f"{name}.json")

        if oerr or nerr:
            if oerr:
                diff.add("body", f"구 응답 {oerr}")
            if nerr:
                diff.add("body", f"신 응답 {nerr}")
            verdicts["blocked"].append(name)
            details.append((name, diff.items))
            continue

        compare(ov, nv, diff, args.tolerance)

        if diff:
            verdicts["incompatible"].append(name)
            details.append((name, diff.items))
        else:
            verdicts["compatible"].append(name)
            if args.verbose:
                details.append((name, [f"상태 {oc}, 본문 구조·값 일치"]))

    width = max(len(n) for n in old_status)
    print("=" * (width + 46))
    print(f"{'엔드포인트':<{width}}  {'구':>4} {'신':>4}  판정")
    print("=" * (width + 46))
    for name in old_status:
        v = next(k for k, lst in verdicts.items() if name in lst)
        mark = {"compatible": "OK  ", "approved-deviation": "APPR",
                "incompatible": "FAIL", "not-tested": "----", "blocked": "BLCK"}[v]
        print(f"{name:<{width}}  {old_status[name]:>4} {new_status.get(name, '-'):>4}  {mark} {v}")

    if details:
        print("\n" + "-" * (width + 46))
        print("상세")
        print("-" * (width + 46))
        for name, items in details:
            print(f"\n[{name}]")
            for it in items:
                print(f"  - {it}")

    total = len(old_status)
    print("\n" + "=" * (width + 46))
    print(f"총 {total}건 | "
          f"compatible {len(verdicts['compatible'])} | "
          f"approved-deviation {len(verdicts['approved-deviation'])} | "
          f"incompatible {len(verdicts['incompatible'])} | "
          f"not-tested {len(verdicts['not-tested'])} | "
          f"blocked {len(verdicts['blocked'])}")
    print(f"부동소수 허용오차: 상대 {args.tolerance:.0e} | 마스킹 필드: {sorted(DYNAMIC_FIELDS)}")
    print("=" * (width + 46))

    # 미승인 불일치 / 파싱 실패 / 미캡처가 있으면 실패 종료.
    # 승인된 차이(approved-deviation)는 실패로 보지 않는다 (--strict 로 끌 수 있다).
    unresolved = (
        verdicts["incompatible"] + verdicts["blocked"] + verdicts["not-tested"]
    )
    return 0 if not unresolved else 1


if __name__ == "__main__":
    sys.exit(main())
