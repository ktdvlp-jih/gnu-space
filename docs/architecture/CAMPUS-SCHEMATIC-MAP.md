# 캠퍼스 도식 지도 (OpenStreetMap 기반 자체 벡터)

> 구현: `mobile/src/components/CampusSchematicMap.tsx`, `mobile/src/lib/campusSchematic.ts`, 데이터 `mobile/src/assets/campus-osm.json`.

## 무엇을 그리나
- OSM 의 도로(주요·보조)·보행로·계단·하천·운동장·건물 외곽을 SVG 로 직접 그린다. 이미지 타일이나 학교 안내 책자 그림은 쓰지 않는다.
- 건물 핀은 **우리 DB 좌표**다. 핀이 속한 OSM 건물 외곽(포함 → 없으면 35m 이내 가장 가까운 외곽)을 단과대 색으로 칠한다(`matchFootprints`).
- 동작: 핀 탭 → 건물 시트, `＋/－` 확대(최대 4배), 확대 상태에서 드래그 이동, 범례, 출처 표기.

## 데이터 출처·라이선스
- © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/). **앱 화면에 출처를 표기해야 한다**(지도 하단에 표시 중). 이 데이터를 가공해 배포하면 같은 라이선스(ODbL)의 의무가 따른다.
- 수집일: 2026-12-01. 조회 bbox `35.148,128.090,35.161,128.106`, Overpass API(공개 미러). 쿼리는 `scripts/osm-campus/convert_osm_campus.py` 머리말에 있다.
- 갱신: 같은 쿼리로 다시 받아 `python3 scripts/osm-campus/convert_osm_campus.py <building.json> <highway.json> <other.json> mobile/src/assets/campus-osm.json`.
- 규모: 건물 175(이름 있는 것 53), 도로 250, 보행로 272, 계단 48, 하천 3, 운동장·트랙 18. 파일 약 117KB.

## 한계 (확인 사실)
- OSM 은 자원봉사 데이터라 최신·정확하지 않을 수 있다(건물 누락, 이름 없는 건물, 학교 번호와 불일치). 핀과 외곽의 짝짓기는 근사다.
- 건물 모양을 DB 에 저장하지 않았다(`footprint` 컬럼은 여전히 20m 버퍼 근사). OSM 외곽을 DB 로 옮길지는 별도 결정(migration 필요).
- 보행로(`footway`·`path`·`steps`)와 도로는 길찾기의 보행 그래프로도 쓴다 — [NAVIGATION-ROUTING](NAVIGATION-ROUTING.md).
- 미확인: 실기기 성능(SVG 약 800개 선 → 종류별 6~7개 path 로 합쳐 둠), 확대 시 핀 크기 체감.
