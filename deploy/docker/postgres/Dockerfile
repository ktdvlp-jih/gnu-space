# GNU-SPACE Postgres — PostGIS + pgvector
#
# 발견한 전제 오류: deploy/README.md·docs/인프라-구성.md 가
# "postgis/postgis:17-3.5 가 PostGIS 와 pgvector 를 모두 제공한다"고 기술했으나
# 실제로는 pgvector 가 설치되어 있지 않다 (vector.control 없음,
# pg_available_extensions 에 없음 — 2026-11-27 실제 컨테이너로 확인).
# init-pgvector.sql 의 CREATE EXTENSION 이 조용히 실패해 campus_document 를
# 만드는 Flyway V2 마이그레이션까지 실패하는 배포 결함이었다.
#
# postgis/postgis:17-3.5 (Debian 11 bullseye) 는 PGDG 가 bullseye 저장소 서비스를
# 중단해(404, 2026-11-27 확인) apt 설치·소스 빌드용 서버 헤더 둘 다 구할 수 없다.
# 17-3.7 (Debian 13 trixie) 로 올려서 PGDG 패키지로 설치한다.
# PostGIS 3.5→3.7 은 이 프로젝트가 쓰는 기본 함수(ST_DWithin/ST_Distance/geography)
# 범위에서 호환된다.
FROM postgis/postgis:17-3.7

RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-17-pgvector \
    && rm -rf /var/lib/apt/lists/*
