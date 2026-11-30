-- 건물별 층 안내(가좌캠퍼스) 시드 — 출처: 경상국립대학교 캠퍼스맵(건물/시설안내), 수집일 2026-11-30.
-- scripts/collect-gnu-campusmap/parse_campusmap.py 가 생성. 재실행 안전(UPSERT). building 이 없으면 아무것도 넣지 않는다.
-- 층 정보는 '층별로 어떤 시설이 있는지' 목록일 뿐이며 방의 위치·크기는 포함하지 않는다.

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["농협","신협","대학노조","학사지원과","주차관리실","경비실","당직실","학생과","공무원직원협의회","문서취급소"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 1
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["예비군연대","행정지원과","원격근무지원센터","학생상담실","교무과","국제협력과(유학생지원팀)","국제협력과(국제교류팀)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 1
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["접견실","총장집무실","상황실","교학부총장","대학원장실","학생처장실","행정본부장실","비서실","교육혁신처장실","입학처장실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 1
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["교육혁신지원과","교육과정지원실","안전관리본부","소회의실","안전관리본부장실","대학원실장실","대학원사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 1
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '5층', 5, 5, '["대회의실","중회의실","교환기계실","대학평의원회","대학평의원 의장실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 1
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["인포메이션 데스크(대출반납)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["북스퀘어존(PC존, 그룹 스터디룸)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '증축부2층~3층', 2, 3, '["열람실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["열람실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층~5층', 4, 5, '["자료실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '6층', 6, 6, '["사무실","독서인증평가실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 2
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '학생들을 위한 편의시설과 학생기구가 있습니다.', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 3
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["중앙식당","중앙매점","커피홀 베이커리"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 3
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["장애학생지원센터","장애학생 정보나눔터","스터디룸"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 3
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["소극장","인권센터","학생자치기구(총학생회, 총대의원회, 총동아리연합회)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 3
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층~6층', 4, 6, '["동아리방"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 3
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '정보전산처, 도서관 학술자료실, 교육혁신처 등이 있습니다.', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 4
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '지하1층', -1, -1, '["보존서고"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 4
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["정보전산처","정보화교육실","교육혁신처(실습실)","출판부(서고)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 4
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["정보전산처","스마트공동체 사업단","교육혁신처(스튜디오)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 4
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["도서관 학술자료실","개인·단체 학습실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 4
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '지하1층', -1, -1, '["기계실","보일러실","세탁실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 6
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["수영장","키즈짐","운영팀","지원팀","실장실","안내데스크","GS25","그린스미스&샌드베이","1층 피트니스센터"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 6
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["피트니스센터","GX룸","PT룸","코어&발란스룸","디지털 서킷 트레이닝룸","펑셔널룸"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 6
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["체육진흥원장실","대기구필라테스룸","소도구필라테스룸","요가룸","세미나실수강신청: http://sportscenter.gnu.ac.kr"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 6
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '지하1층', -1, -1, '["보존서고"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 7
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["진로취업지원실","대학일자리플러스센터","USG공유대학 학생라운지","현장실습지원센터","잡아카데미(잡서포트룸)","상상옷장","AI면접실","분장실","VIP실","다용도홀"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 7
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["입학처 입학과","입학처 입학정책실","전시홀","대강당(2층 ~ 5층)","홍보실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 7
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["다목적홀","계단강의실세미나실","토론학습실","다목적회의장"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 7
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["박물관","출판부","지앤유 북카페"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 11
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["어린이집"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 21
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '지하1층', -1, -1, '["식물생장실","문서고","LINC3.0 사업단 동아리실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["산학협력단장실","산학연구과","산학지원과","산학감사실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["공동지원시설(중회의실, 대회의실)","기초과학연구소","공학연구원","농업생명과학연구소","산학협력정책연구소","사회과학연구원","약학연구소"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["기술비즈니스센터","스마트팜연구센터","소회의실","산학연협력선도대학육성사업단(LINC 3.0)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["약학대학"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '5층', 5, 5, '["약학대학"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '6층', 6, 6, '["혁신연구실","약학대학교수실","약학대학 실험실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '7층', 7, 7, '["광화학나노소재전문 핵심연구지원센터","혁신연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '8층', 8, 8, '["코로나바이러스 연구센터","LINC 3.0 강의실(3D 프린터)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 28
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["Pioneer Auditorium(오디토리움)","기자재실","원장실","실장실","행정실Ⅰ","강의실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 29
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["강사실","강사휴게실","일본문화연구소","강의실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 29
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["강의실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 29
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["강의실","멀티미디어실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 29
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '30동(자연과학대학)항노화신소재과학과, 제약공학과, 학생상담센터 등이 있습니다.', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 30
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["학생상담센터(STUDENT COUNSELING CENETR)","항노화신소재과학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 30
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["제약공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 30
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["항노화신소재과학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 30
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["제약공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 30
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["강의실(31-101)","세미나실(31-104~105)","회의실(31-106)","남명전시실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 31
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["기록관","기록관 보존서고","남명홀"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 31
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["경남문화연구원","남명학연구소","전통문화콘텐츠센터","명산문화연구센터","경남문화연구센터","인권사회발전연구소","인문학연구소","한문학과 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 31
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["정보나눔터"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 41
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '주관부서: 체육진흥원예약/접수: https://my.gnu.ac.kr/', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 49
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["목공실","운전기사대기실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 58
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '학생생활관 5동', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 66
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '학생생활관 6, 7동', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 67
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["외국어 상황체험관"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 69
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["행정실","강사실(EZ영어)","자료실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 69
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층~6층', 3, 6, '["강의실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 69
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '부설고등학교', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 82
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '101동 인문대학', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 101
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["영어영문학부 영어영문학전공 사무실","국어국문학과 사무실","사학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 101
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["인문대학 행정실","한문학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 101
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["러시아학과 사무실","불어불문학과 사무실","문화콘텐츠학 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 101
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["독어독문학과 사무실","중어중문학과 사무실","철학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 101
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '102동(인문대학)', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 102
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["민속무용학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 102
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '151동(사회과학대학)', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 151
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["사회과학대학행정실(행정대학원 사무실)","경제학부 사무실","미디어커뮤니케이션학과 사무실","사회복지학부 사무실","사회학과 사무실","심리학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 151
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["정치외교학과 사무실","행정학과 사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 151
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '201동(경영대학)경영대학행정실 / 경영학부 / 경영정보학과 / 국제통상학부 / 회계세무학부 / 산업경영학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 201
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '미래혁', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '신관1층', 1, 1, '["인문대학(강의실, 세미나실)","학생회실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["인문대학 강의실","경제학부 강의실","아동가족학과 실습실 1","2","학생회실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["인문대학(강의실, PBL강의실 1,2, 물품보관실)","강의실(경제학부, 미디어커뮤니케이션학과, 아동가족학과)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["경영대학 강의실 1","2","3","4","5","전산강의실(스마트유통물류학과 1,2, 회계세무학부)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '5층', 5, 5, '["사회과학대학(교수연구실, 휴게실)","학과사무실(경제학부, 미디어커뮤니케이션학과, 아동가족학과)","경제학부(리서치랩, 경제분석실, 세미나실)","미디어커뮤니케이션학과(영상편집실, 미디어제작실, 세미나실)","아동가족학과(대학원세미나실)"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '6층', 6, 6, '["경영대학(교수연구실, 휴게실, 세미나실 1,2,3)","학과사무실(회계세무학부, 스마트유통물류학과, 산업경영학과)","GNU미래전략실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 202
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '251동(법과대학)법학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 251
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '252동(법과대학)법과대학행정실 / 법학도서관', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 252
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["국어문화원","중등교원연구센터","교육연구원","미래교육센터"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 301
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["행정실","수학교육과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 301
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["영어교육과","일어교육과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 301
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["교육학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 301
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["열람실","수업행동분석실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 302
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 1층', 1, 1, '["체육교육과사무실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 2층', 2, 2, '["체육교육과 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 3층', 3, 3, '["평생교육원"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 4층', 4, 4, '["국어교육과사무실 및 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 5층', 5, 5, '["유아교육과사무실 및 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 6층', 6, 6, '["윤리교육과사무실 및 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 7층', 7, 7, '["일반사회교육과","지리교육과사무실 및 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[연구동] 8층', 8, 8, '["역사교육과사무실 및 교수연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[강의동] 1층', 1, 1, '["학생식당","COOPSKET 교육문화점&바리스타"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '[강의동] 2층', 2, 2, '["교직원식당"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 303
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '중등교사 양성의 요람! 경상국립대학교 사범대학', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 304
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["미술교육과사무실","음악교육과사무실","콘서트홀"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 304
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '생명과학부 / 물리학과 / 물리교육과 / 생물교육과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 351
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["물리학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 351
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["생물교육과","물리교육과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 351
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["생명과학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 351
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '자연과학대학행정실 / 화학과 / 화학교육과, 과학영재교육원', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 352
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["과학영재교육원(Center of the Gifted Gyeongsang National University)","자연과학대학 행정실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 352
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["화학교육과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 352
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["화학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 352
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '의류학과 / 식품영양학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 353
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["식품영양학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 353
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["의류학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 353
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '정보통계학과 / 수학과 / 지질과학과 / 의예과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 354
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["의예과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 354
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["지질과학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 354
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["정보통계학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 354
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층', 4, 4, '["수학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 354
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["빅데이터혁신공유대학사업단","산업시스템공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 401
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["공과대학 행정실","융합과학구실대학원","항공우주특성화대학원","건축도시토목대학원","스마트인력양성사업단","산업시스템공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 401
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3~4층', 3, 4, '["산업시스템공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 401
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '나노신소재공학부(금속재료공학전공/세라믹공학전공)', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 402
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '기계공학부', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 403
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '나노신소재공학부(고분자공학전공)화학공학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 404
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '전기공학과 / 전자공학과 / 반도체공학과 / 제어계측공학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 405
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '도시공학과 / 토목공학과 / 건축학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 406
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '항공우주및소프트웨어공학부 / 건축공학부(건축공학전공)', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 407
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '451동(농업생명과학대학)농업생명과학대학행정실', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 451
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '452동 (농업생명과학대학)식품자원경제학과 / 농학과 / 식물의학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 452
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["식품공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 453
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["식품공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 453
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["환경생명화학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 453
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '454동(농업생명과학대학)축산과학부 / 동물생명융합학부', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 454
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '455동(농업생명과학대학)원예과학부', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 455
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '456동(농업생명과학대학)생물산업기계공학과 / 지역시스템공학과 / 환경재료과학과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 456
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["계단강의실(두레홀)","누리홀","농업생명과학연구원 토양분석실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 459
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["농업생명과학연구원 생명환경분석센터","학교기업 GAST 유전진단사업부","동물육종학연구실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 459
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["학술림사무실","영농정착 육성사업단 사무실","농업과학교육원(최고농업경영자과정)","농업생명과학연구원 생명환경분석센터"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 459
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '460동(농업생명과학대학)농업생명과학대학 행정실/축산과학부/원예과학부', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 460
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["COOPSKET느티마루점","느티마루 카페"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 500
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '501동(수의과대학)수의과대학행정실 / 수의학과 / 수의예과', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 501
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["CT실 X-RAY실","진단초음파검사실","영상판독실","현상실","감염진찰실","입원실","부검실","안령실"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 505
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["접수 및 수납실","초진실","응급처치실","보호자대기실","집중치료실","원무과","약국 등"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 505
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["수술실","동물행동클리닉","입원실","원장실","수의임상도서관 등홈페이지: https://gamc.gnu.ac.kr"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 505
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, '경남야생동물센터', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 507
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'note', '개요', NULL, NULL, '[]'::jsonb, 'IT 공과대학', 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET note = EXCLUDED.note, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '1층', 1, 1, '["IT공과대학 행정실","미래자동차공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '2층', 2, 2, '["미래자동차공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '3층', 3, 3, '["AI정보공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '4층~7층', 4, 7, '["컴퓨터공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '8층~9층', 8, 9, '["소프트웨어공학과"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;

INSERT INTO building_floor_info (building_id, kind, floor_label, floor_min, floor_max, items, note, source, collected_at)
SELECT b.id, 'floor', '10층', 10, 10, '["자율전공학부"]'::jsonb, NULL, 'gnu-campusmap', DATE '2026-11-30' FROM building b WHERE b.legacy_build_num = 601
ON CONFLICT (building_id, kind, floor_label) DO UPDATE SET floor_min = EXCLUDED.floor_min, floor_max = EXCLUDED.floor_max, items = EXCLUDED.items, source = EXCLUDED.source, collected_at = EXCLUDED.collected_at;
