import { INestApplication } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

/**
 * 라우팅·인증·DB를 포함하므로 e2e 로 검증한다.
 * 로컬 개발 DB(gnu_space)에 읽기 전용으로 접근한다 (/ready 의 SELECT 1).
 *
 * 검증 대상은 "클라이언트가 보는 것" — 상태코드와 본문이다.
 * 기준 계약: docs/migration/API-INVENTORY.md
 *
 * 건물의 실제 PK(id)는 환경마다 다르다 — 로컬 DB는 과거 작업으로 시퀀스가
 * 전진해 59~116 이지만, 신규 DB(CI)는 BIGSERIAL 이 1부터 시작한다. 그래서
 * id 를 하드코딩하지 않고 legacyBuildNum(동번호, 레거시 데이터에 고정된 값)
 * 으로 대상을 찾아 그 응답의 id 를 쓴다. 이렇게 하면 동일한 GNU-SPACE 데이터가
 * 적재된 어떤 DB 에서도(로컬이든 CI든) 테스트가 그대로 성립한다.
 */
describe('App (e2e)', () => {
  let app: INestApplication;
  /** legacyBuildNum(동번호) → id. beforeAll 에서 한 번 채운다. */
  let idByLegacyNum: Map<number, number>;

  async function idOf(legacyBuildNum: number): Promise<number> {
    const id = idByLegacyNum.get(legacyBuildNum);
    if (id === undefined) {
      throw new Error(`legacyBuildNum=${legacyBuildNum} 인 건물이 시드 데이터에 없다`);
    }
    return id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    const res = await request(app.getHttpServer()).get('/api/v1/buildings').expect(200);
    idByLegacyNum = new Map(
      res.body.map((b: { id: number; legacyBuildNum: number }) => [b.legacyBuildNum, b.id]),
    );
  });

  afterAll(async () => {
    // 커넥션·타이머를 닫는다. 남겨두면 Jest 가 종료되지 않는다.
    await app.close();
  });

  describe('GET /actuator/health — 기존 Spring 계약', () => {
    it('200 과 {"status":"UP"} 를 정확히 반환한다', async () => {
      const res = await request(app.getHttpServer()).get('/actuator/health').expect(200);

      // nginx 2종·compose healthcheck·deploy.yml 스모크가 이 본문에 의존한다
      expect(res.body).toEqual({ status: 'UP' });
    });
  });

  describe('GET /ready — 신규 준비성 프로브', () => {
    it('DB에 도달하면 200 과 database UP 을 반환한다', async () => {
      const res = await request(app.getHttpServer()).get('/ready').expect(200);

      expect(res.body).toEqual({ status: 'UP', database: 'UP' });
    });
  });

  describe('GET /api/v1/routes — 신규 보행 경로', () => {
    const campusCenter = { fromLat: 35.1532, fromLon: 128.0986 };

    it('토큰 없이 200, 경로 좌표·거리·시간·출처를 반환한다', async () => {
      const toBuildingId = await idOf(2);
      const res = await request(app.getHttpServer())
        .get('/api/v1/routes')
        .query({ ...campusCenter, toBuildingId })
        .expect(200);

      expect(res.body.destination).toEqual({ id: toBuildingId, name: expect.any(String) });
      expect(res.body.distanceMeters).toBeGreaterThan(0);
      expect(res.body.durationSeconds).toBeGreaterThan(0);
      expect(typeof res.body.includesSteps).toBe('boolean');
      expect(res.body.points.length).toBeGreaterThan(1);
      expect(res.body.points[0]).toEqual({ latitude: 35.1532, longitude: 128.0986 });
      expect(res.body.attribution).toContain('OpenStreetMap');
    });

    it('없는 건물은 404', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/routes')
        .query({ ...campusCenter, toBuildingId: 999999 })
        .expect(404);

      expect(res.body).toEqual({ status: 404, error: 'Not Found', message: 'Building not found' });
    });

    it.each([
      ['파라미터 없음', {}],
      ['위도 범위 밖', { fromLat: 91, fromLon: 128, toBuildingId: 1 }],
      ['건물 id 가 정수 아님', { fromLat: 35, fromLon: 128, toBuildingId: 'a' }],
      ['건물 id 가 int4 초과', { fromLat: 35, fromLon: 128, toBuildingId: 3000000000 }],
    ])('잘못된 요청(%s)은 400', async (_name, query) => {
      await request(app.getHttpServer()).get('/api/v1/routes').query(query).expect(400);
    });

    it('캠퍼스에서 먼 출발지는 422', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/routes')
        .query({ fromLat: 37.5666, fromLon: 126.9784, toBuildingId: await idOf(2) })
        .expect(422);

      expect(res.body.status).toBe(422);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('정상 자격증명이면 200 과 accessToken·tokenType 을 반환한다 (201 아님)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'mobile', password: 'mobile123' })
        .expect(200);

      expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'tokenType']);
      expect(res.body.tokenType).toBe('Bearer');
      expect(typeof res.body.accessToken).toBe('string');
    });

    it('비밀번호가 틀리면 401 과 기존 오류 본문 형식을 반환한다', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'mobile', password: 'wrong' })
        .expect(401);

      expect(res.body).toEqual({
        status: 401,
        error: 'Unauthorized',
        message: '인증 실패',
      });
    });

    it('빈 본문은 400 이 아니라 401 이다 (기존 계약 보존)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({})
        .expect(401);

      expect(res.body.message).toBe('인증 실패');
    });
  });

  describe('GET /api/v1/buildings — 목록', () => {
    it('200 과 58건을 id 오름차순으로 반환한다', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/buildings').expect(200);

      expect(res.body).toHaveLength(58);
      const ids = res.body.map((b: { id: number }) => b.id);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
    });

    it('응답 필드가 기존 BuildingSummaryResponse 와 동일하다', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/buildings').expect(200);

      expect(Object.keys(res.body[0]).sort()).toEqual([
        'college', 'id', 'imageUrl', 'latitude', 'legacyBuildNum',
        'longitude', 'name', 'wifi',
      ]);
      // id 가 문자열이 아니라 number 여야 한다 (pg 는 int8 을 문자열로 반환한다)
      expect(typeof res.body[0].id).toBe('number');
      expect(typeof res.body[0].latitude).toBe('number');
      expect(typeof res.body[0].wifi).toBe('boolean');
    });
  });

  describe('GET /api/v1/buildings/search', () => {
    /**
     * 동번호 별칭 검색. SQL 은 `ORDER BY b.name ASC` — DB 콜레이션에 위임한다.
     *
     * 2026-11-27 발견: 같은 콜레이션 이름(`en_US.utf8`)이라도 한글 정렬 결과가
     * macOS(Homebrew libc) 와 Linux(glibc, CI·배포 컨테이너와 동일) 사이에서
     * 다르다 — "교육문화센터" 와 "예술관" 의 순서가 뒤바뀐다. 이는 애플리케이션
     * 코드가 아니라 SQL 이 위임한 DB 콜레이션 구현의 플랫폼 차이이며, 기존 Spring
     * 구현도 동일하게 이 위험을 안고 있었다(동일한 ORDER BY name ASC 위임).
     *
     * 그래서 이 e2e(환경 비의존, CI 포함 어디서나 통과해야 함)는 **집합**만
     * 검증한다. 정확한 순서 일치는 "같은 머신·같은 DB에서 Spring 과 NestJS 를
     * 둘 다 띄워 비교"하는 `baseline/compare.py`(로컬 전용)의 책임으로 분리한다
     * — 그 경우 두 서버가 동일 OS·동일 콜레이션을 보므로 순서가 결정적으로 일치한다.
     */
    it('q=30 이면 별칭으로 5건을 찾는다 (정확한 순서는 compare.py 가 로컬에서 검증)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/search?q=30')
        .expect(200);

      expect(new Set(res.body.map((b: { name: string }) => b.name))).toEqual(
        new Set(['교육문화센터', '예술관', '컴퓨터과학관', '교육1호관', '교육2호관']),
      );
    });

    it('한글 검색어가 동작한다', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/search')
        .query({ q: '도서관' })
        .expect(200);

      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body.map((b: { name: string }) => b.name)).toContain('도서관');
    });

    // 빈 검색어는 findAll 폴백 — 정렬이 name ASC 가 아니라 id ASC 가 된다.
    // "첫 건물이 id ASC 로 정렬된 전체 목록의 첫 건물과 같다"로 검증한다.
    it('q 가 빈 값이면 전체 58건을 findAll 과 동일한 순서로 반환한다', async () => {
      const all = await request(app.getHttpServer()).get('/api/v1/buildings').expect(200);
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/search?q=')
        .expect(200);

      expect(res.body).toEqual(all.body);
    });

    // 승인된 의도적 차이: 기존 Spring 은 500 이었다 (deviations.json)
    it('q 가 없으면 400 이다 (기존 500 에서 의도적 변경)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/search')
        .expect(400);

      expect(res.body.status).toBe(400);
      expect(res.body.error).toBe('Bad Request');
    });
  });

  describe('GET /api/v1/buildings/nearby — PostGIS', () => {
    it('radius=300 이면 26건을 거리순으로 반환하고 최근접은 컴퓨터과학관이다', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=35.1545&lon=128.0985&radius=300')
        .expect(200);

      expect(res.body).toHaveLength(26);
      expect(res.body[0].name).toBe('컴퓨터과학관');
      const distances = res.body.map((b: { distanceMeters: number }) => b.distanceMeters);
      expect(distances).toEqual([...distances].sort((a, b) => a - b));
    });

    it('radius 를 생략하면 기본값 200 이 적용된다', async () => {
      const withDefault = await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=35.1545&lon=128.0985')
        .expect(200);
      const explicit = await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=35.1545&lon=128.0985&radius=200')
        .expect(200);

      expect(withDefault.body).toEqual(explicit.body);
    });

    it('응답 필드가 기존 NearbyBuildingResponse 와 동일하다 (목록 DTO 와 다름)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=35.1545&lon=128.0985')
        .expect(200);

      expect(Object.keys(res.body[0]).sort()).toEqual([
        'college', 'distanceMeters', 'id', 'latitude', 'longitude', 'name',
      ]);
    });

    it('lat 이 없으면 400 (기존 500 에서 의도적 변경)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lon=128.0985')
        .expect(400);
    });

    it('lat 이 숫자가 아니면 400', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=abc&lon=128.0985')
        .expect(400);
    });
  });

  describe('GET /api/v1/buildings/:id — 상세', () => {
    it('학과를 포함해 반환한다 (학과 순서는 DB 가 부여한 순서)', async () => {
      const id = await idOf(30); // 30동 = 컴퓨터과학관
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}`)
        .expect(200);

      expect(res.body.name).toBe('컴퓨터과학관');
      expect(res.body.departments.map((d: { deptName: string }) => d.deptName)).toEqual([
        '컴퓨터과학과', '컴퓨터비전연구실',
      ]);
      expect(Object.keys(res.body.departments[0]).sort()).toEqual([
        'deptName', 'description', 'id', 'roomNumber', 'webPage',
      ]);
    });

    it('없는 건물은 404 와 기존 오류 본문을 반환한다', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/999999')
        .expect(404);

      expect(res.body).toEqual({
        status: 404,
        error: 'Not Found',
        message: 'Building not found',
      });
    });

    it('id 가 숫자가 아니면 400 (기존 500 에서 의도적 변경)', async () => {
      await request(app.getHttpServer()).get('/api/v1/buildings/abc').expect(400);
    });

    // 정적 경로가 :id 보다 우선 매칭되는지 (Fastify 는 구체성 기준)
    it('search·nearby 가 :id 로 해석되지 않는다', async () => {
      await request(app.getHttpServer()).get('/api/v1/buildings/search?q=30').expect(200);
      await request(app.getHttpServer())
        .get('/api/v1/buildings/nearby?lat=35.1545&lon=128.0985')
        .expect(200);
    });
  });

  describe('GET /api/v1/buildings/:id/floors — 층별 지도', () => {
    it('floor 오름차순으로 반환한다', async () => {
      const id = await idOf(30); // 30동 = 컴퓨터과학관, floor_map 에 3·4층 데이터가 있다
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floors`)
        .expect(200);

      expect(res.body.map((f: { floor: number }) => f.floor)).toEqual([3, 4]);
    });

    it('건물은 있고 층 데이터가 없으면 200 과 빈 배열이다', async () => {
      const id = await idOf(2); // 2동 = 도서관, floor_map 에 데이터 없음
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floors`)
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('없는 건물이면 404 다', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/buildings/999999/floors')
        .expect(404);
    });
  });

  describe('GET /api/v1/buildings/containing — 건물 외곽 포함 판정 (0001, 신규)', () => {
    /** 위도 1도 ≈ 111,320m. 북쪽으로 meters 만큼 이동한 위도 */
    const northOf = (lat: number, meters: number): number => lat + meters / 111320;

    async function buildingPoint(legacyNum: number): Promise<{ id: number; lat: number; lon: number }> {
      const id = await idOf(legacyNum);
      const res = await request(app.getHttpServer()).get(`/api/v1/buildings/${id}`).expect(200);
      return { id, lat: res.body.latitude, lon: res.body.longitude };
    }

    it('건물 위치점은 자기 외곽에 포함되고 근사 외곽임을 알린다', async () => {
      const b = await buildingPoint(30);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/containing?lat=${b.lat}&lon=${b.lon}`)
        .expect(200);

      const self = res.body.find((x: { id: number }) => x.id === b.id);
      expect(self).toBeDefined();
      expect(self.footprintSource).toBe('approx-buffer-20m');
      expect(self.distanceMeters).toBeLessThan(1);
    });

    it('외곽 안쪽(북쪽 15m)은 포함, 바깥쪽(북쪽 40m)은 이 건물에 포함되지 않는다', async () => {
      const b = await buildingPoint(30);
      const inside = await request(app.getHttpServer())
        .get(`/api/v1/buildings/containing?lat=${northOf(b.lat, 15)}&lon=${b.lon}`)
        .expect(200);
      const outside = await request(app.getHttpServer())
        .get(`/api/v1/buildings/containing?lat=${northOf(b.lat, 40)}&lon=${b.lon}`)
        .expect(200);

      expect(inside.body.some((x: { id: number }) => x.id === b.id)).toBe(true);
      expect(outside.body.some((x: { id: number }) => x.id === b.id)).toBe(false);
    });

    it('어느 건물 안도 아니면 빈 배열이다(404 가 아니다)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/containing?lat=0&lon=0')
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('결과는 위치점 거리순이고 같은 건물이 중복되지 않는다', async () => {
      const b = await buildingPoint(30);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/containing?lat=${b.lat}&lon=${b.lon}`)
        .expect(200);
      const d = res.body.map((x: { distanceMeters: number }) => x.distanceMeters);
      expect(d).toEqual([...d].sort((x: number, y: number) => x - y));
      const ids = res.body.map((x: { id: number }) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it.each([
      ['위도 범위 초과', 'lat=91&lon=128'],
      ['경도 범위 초과', 'lat=35&lon=181'],
      ['숫자가 아님', 'lat=abc&lon=128'],
      ['경도 누락', 'lat=35'],
    ])('잘못된 입력(%s)은 400 이다', async (_name, qs) => {
      await request(app.getHttpServer()).get(`/api/v1/buildings/containing?${qs}`).expect(400);
    });

    it('/:id 라우트에 가로채이지 않는다(정적 경로 우선)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/buildings/containing?lat=0&lon=0')
        .expect(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/v1/buildings/:id/floor-plans — 층별 도식 (0002, 신규)', () => {
    it('컴퓨터과학관(30동)은 1~4층 도식을 층 오름차순으로 반환한다', async () => {
      const id = await idOf(30);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floor-plans`)
        .expect(200);

      expect(res.body.map((p: { floor: number }) => p.floor)).toEqual([1, 2, 3, 4]);
      const f4 = res.body[3];
      expect(f4.layout.kind).toBe('schematic');
      const ids = f4.layout.rooms.map((r: { id: string }) => r.id);
      // DB(department)에 있는 호실은 4층 도식에 있어야 호실 → 방 강조가 동작한다
      expect(ids).toEqual(expect.arrayContaining(['408', '415']));
      // 408호는 현재도 있음을 확인했고(2026-12-22), 415호는 2018 레거시 자료뿐이라 '확실'로 표시하지 않는다
      const byId = (id: string) => f4.layout.rooms.find((x: { id: string }) => x.id === id);
      expect(byId('408').confidence).toBe('high');
      expect(byId('408').source).toContain('owner-confirmed');
      expect(byId('415').confidence).toBe('low');
      expect(byId('415').source).toBe('legacy-db-2018');
      for (const p of res.body) {
        expect(p.layout.note).toContain('2018년 자료');
      }
      // 모든 방에 출처와 신뢰도가 있다(근거 없는 정보를 구분하기 위함)
      for (const r of f4.layout.rooms) {
        expect(typeof r.source).toBe('string');
        expect(['high', 'medium', 'low']).toContain(r.confidence);
      }
    });

    it('도식이 없는 건물은 200 + 빈 배열이다', async () => {
      const id = await idOf(2); // 도서관 — 도식 미등록
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floor-plans`)
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('없는 건물은 404, 숫자가 아닌 id 는 400 이다', async () => {
      await request(app.getHttpServer()).get('/api/v1/buildings/99999999/floor-plans').expect(404);
      await request(app.getHttpServer()).get('/api/v1/buildings/abc/floor-plans').expect(400);
    });

    it('기존 /floors 계약은 변하지 않는다(floor_map 은 그대로 3·4층)', async () => {
      const id = await idOf(30);
      const res = await request(app.getHttpServer()).get(`/api/v1/buildings/${id}/floors`).expect(200);
      expect(res.body.map((f: { floor: number }) => f.floor)).toEqual([3, 4]);
    });
  });

  describe('GET /api/v1/buildings/:id/floor-info — 층별 안내 (0003, 신규)', () => {
    it('컴퓨터과학관(30동): 학교 캠퍼스맵 기준 층별 시설과 출처·수집일을 반환한다', async () => {
      const id = await idOf(30);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floor-info`)
        .expect(200);

      expect(res.body.source).toBe('gnu-campusmap');
      expect(res.body.collectedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(res.body.floors.map((f: { label: string }) => f.label)).toEqual(['1층', '2층', '3층', '4층']);
      const f1 = res.body.floors[0];
      expect(f1.items.some((i: string) => i.includes('학생상담센터'))).toBe(true);
      expect(f1.floorMin).toBe(1);
      expect(res.body.note).toContain('30동');
    });

    it('지하층은 음수 floorMin 으로 가장 먼저 정렬된다(학술정보관 4동)', async () => {
      const id = await idOf(4);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/buildings/${id}/floor-info`)
        .expect(200);
      const labels = res.body.floors.map((f: { label: string }) => f.label);
      expect(labels[0]).toBe('지하1층');
      expect(res.body.floors[0].floorMin).toBe(-1);
    });

    it('안내가 없는 건물은 200 + 빈 floors, 건물이 없으면 404, id 가 숫자가 아니면 400', async () => {
      const id = await idOf(5); // 체육관 — 학교 안내에 층 정보 없음
      const empty = await request(app.getHttpServer()).get(`/api/v1/buildings/${id}/floor-info`).expect(200);
      expect(empty.body).toEqual({ note: null, floors: [], source: null, collectedAt: null });
      await request(app.getHttpServer()).get('/api/v1/buildings/99999999/floor-info').expect(404);
      await request(app.getHttpServer()).get('/api/v1/buildings/abc/floor-info').expect(400);
    });
  });

  describe('AI 엔드포인트 — 로그인 필요 (2026-11-30)', () => {
    const aiRoutes: [string, object][] = [
      ['/api/v1/ai/search/rag', { question: '도서관 어디야?' }],
      ['/api/v1/ai/search/rag/stream', { question: '도서관 어디야?' }],
      ['/api/v1/ai/vision/building', { image_base64: 'dGVzdA==' }],
    ];

    it.each(aiRoutes)('토큰이 없으면 %s 는 401 (업스트림 호출 전에 차단, SSE 아님)', async (path, body) => {
      const res = await request(app.getHttpServer()).post(path).send(body).expect(401);
      expect(res.headers['content-type']).toContain('application/json');
      expect(res.body.status).toBe(401);
    });

    it('잘못된 토큰은 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/ai/search/rag')
        .set('Authorization', 'Bearer not-a-valid-token')
        .send({ question: 'q' })
        .expect(401);
    });

    it('유효한 토큰이면 인증을 통과한다(이 테스트에서는 FastAPI 가 없어 502 가 정상)', async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'mobile', password: 'mobile123' })
        .expect(200);
      const res = await request(app.getHttpServer())
        .post('/api/v1/ai/search/rag')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .send({ question: 'q' });
      // 401 이 아니면 인증은 통과한 것이다. FastAPI 가 없으면 502, 떠 있으면 200.
      expect([200, 502, 504]).toContain(res.status);
    });
  });

  describe('전역 인증 Guard — 기본 차단 태세', () => {
    it('정의되지 않은 경로는 404 다 (기존 Spring 은 403 — 문서화된 허용 차이)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/secret').expect(404);

      // 오류 본문 형식은 기존과 동일하게 유지된다
      expect(res.body.status).toBe(404);
      expect(res.body.error).toBe('Not Found');
    });
  });
});
