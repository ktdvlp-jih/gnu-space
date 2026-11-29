import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { request as httpRequest } from 'node:http';
import request from 'supertest';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { loadAppConfig } from '../src/config/configuration';
import { AiModule } from '../src/modules/ai/ai.module';

/**
 * Phase 8 — NestJS 가 FastAPI 를 내부 호출하는 경로 검증.
 * 실제 FastAPI 대신 가짜 업스트림(Node http 서버)을 띄워 상태코드 매핑·헤더 전달·
 * timeout 을 검증한다. DB 가 필요 없어 AppModule 이 아니라 AiModule 만 구성한다.
 */
describe('AI 프록시 (e2e)', () => {
  let upstream: Server;
  let app: NestFastifyApplication;
  let behavior: (path: string) => { status: number; body: string; delayMs?: number };
  let lastHeaders: IncomingHttpHeaders = {};
  let lastBody = '';
  let hits = 0;

  beforeAll(async () => {
    upstream = createServer((req, res) => {
      hits += 1;
      lastHeaders = req.headers;
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        lastBody = raw;
        const { status, body, delayMs } = behavior(req.url ?? '');
        setTimeout(() => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(body);
        }, delayMs ?? 0);
      });
    });
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r));
    const port = (upstream.address() as AddressInfo).port;

    process.env.AI_SERVICE_URL = `http://127.0.0.1:${port}/`;
    process.env.INTERNAL_API_KEY = 'test-internal-key';
    process.env.AI_TIMEOUT_MS = '300';

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [loadAppConfig] }), AiModule],
      providers: [
        { provide: APP_PIPE, useValue: new ValidationPipe({ transform: true, whitelist: true }) },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ requestIdHeader: 'x-request-id' }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((r) => upstream.close(() => r()));
    delete process.env.AI_SERVICE_URL;
    delete process.env.INTERNAL_API_KEY;
    delete process.env.AI_TIMEOUT_MS;
  });

  beforeEach(() => {
    hits = 0;
    behavior = () => ({
      status: 200,
      body: JSON.stringify({ answer: '컴퓨터과학관은 30동입니다', sources: ['a'] }),
    });
  });

  it('RAG: 응답을 그대로 중계하고 내부 키·request-id 를 업스트림에 전달한다', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/ai/search/rag')
      .set('X-Request-Id', 'corr-123')
      .send({ question: '컴퓨터과학관 어디야?' })
      .expect(200);

    expect(res.body).toEqual({ answer: '컴퓨터과학관은 30동입니다', sources: ['a'] });
    expect(lastHeaders['x-internal-api-key']).toBe('test-internal-key');
    expect(lastHeaders['x-request-id']).toBe('corr-123');
    expect(JSON.parse(lastBody)).toEqual({ question: '컴퓨터과학관 어디야?' });
  });

  it('Vision: image_base64 를 전달하고 building_hint 를 돌려준다', async () => {
    behavior = (path) => {
      expect(path).toBe('/vision/building');
      return { status: 200, body: JSON.stringify({ building_hint: '도서관' }) };
    };
    const res = await request(app.getHttpServer())
      .post('/api/v1/ai/vision/building')
      .send({ image_base64: 'QUJD' })
      .expect(200);
    expect(res.body).toEqual({ building_hint: '도서관' });
  });

  it('입력 검증: 빈 질문은 400 이며 업스트림을 호출하지 않는다', async () => {
    await request(app.getHttpServer()).post('/api/v1/ai/search/rag').send({ question: '' }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/ai/search/rag').send({}).expect(400);
    expect(hits).toBe(0);
  });

  it('업스트림 지연이 timeout 을 넘으면 504 (재시도하지 않는다)', async () => {
    behavior = () => ({ status: 200, body: '{}', delayMs: 1000 });
    const res = await request(app.getHttpServer())
      .post('/api/v1/ai/search/rag')
      .send({ question: 'q' })
      .expect(504);
    expect(res.body.message).not.toMatch(/127\.0\.0\.1/);
    expect(hits).toBe(1);
  });

  it.each([
    [422, 400],
    [503, 503],
    [401, 502],
    [500, 502],
  ])('업스트림 %i → 클라이언트 %i, 내부 상세는 노출하지 않는다', async (up, down) => {
    behavior = () => ({ status: up, body: JSON.stringify({ detail: 'SECRET-INTERNAL-DETAIL' }) });
    const res = await request(app.getHttpServer())
      .post('/api/v1/ai/search/rag')
      .send({ question: 'q' })
      .expect(down);
    expect(JSON.stringify(res.body)).not.toContain('SECRET-INTERNAL-DETAIL');
  });

  it('업스트림이 JSON 이 아니면 502', async () => {
    behavior = () => ({ status: 200, body: '<html>not json</html>' });
    await request(app.getHttpServer()).post('/api/v1/ai/search/rag').send({ question: 'q' }).expect(502);
  });

  it('업스트림에 연결할 수 없으면 502 (호스트·포트 비노출)', async () => {
    await new Promise<void>((r) => upstream.close(() => r()));
    try {
      const res = await request(app.getHttpServer())
        .post('/api/v1/ai/search/rag')
        .send({ question: 'q' })
        .expect(502);
      expect(JSON.stringify(res.body)).not.toMatch(/127\.0\.0\.1|ECONNREFUSED/);
    } finally {
      // afterAll 의 close 가 중복 호출되지 않게 이미 닫힌 서버를 되살리지는 않는다.
      upstream = createServer();
    }
  });

  describe('SSE 스트림 (Phase 9)', () => {
    let closedByClient = false;

    // 업스트림이 SSE 를 내보내도록 별도 서버를 쓴다(기본 가짜 서버는 JSON 응답용).
    let sse: Server;
    let sseApp: NestFastifyApplication;
    let sseBase: string;

    beforeAll(async () => {
      sse = createServer((req, res) => {
        if (req.url === '/search/rag/stream') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write('event: sources\ndata: {"sources":["a"]}\n\n');
          // 이벤트 경계를 일부러 두 조각으로 쪼개 보낸다.
          setTimeout(() => res.write('event: token\ndata: {"te'), 50);
          setTimeout(() => res.write('xt":"안녕"}\n\n'), 100);
          setTimeout(() => res.end('event: done\ndata: {}\n\n'), 150);
          req.on('close', () => undefined);
        } else if (req.url === '/hang/search/rag/stream') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write('event: sources\ndata: {"sources":[]}\n\n');
          res.on('close', () => (closedByClient = true));
        } else {
          res.writeHead(503);
          res.end('{}');
        }
      });
      await new Promise<void>((r) => sse.listen(0, '127.0.0.1', r));
      const sport = (sse.address() as AddressInfo).port;
      // 경로 prefix 로 시나리오를 나눈다: AI_SERVICE_URL 의 path 를 바꿔 hang 시나리오를 만든다.
      process.env.AI_SERVICE_URL = `http://127.0.0.1:${sport}`;
      process.env.AI_STREAM_TIMEOUT_MS = '5000';
      const moduleRef = await Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, load: [loadAppConfig] }), AiModule],
        providers: [
          { provide: APP_PIPE, useValue: new ValidationPipe({ transform: true, whitelist: true }) },
          { provide: APP_FILTER, useClass: AllExceptionsFilter },
        ],
      }).compile();
      sseApp = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      await sseApp.init();
      await sseApp.listen(0, '127.0.0.1');
      sseBase = await sseApp.getUrl();
    });

    afterAll(async () => {
      await sseApp.close();
      await new Promise<void>((r) => sse.close(() => r()));
      delete process.env.AI_STREAM_TIMEOUT_MS;
    });

    function post(path: string, body: unknown, onData: (c: string, at: number) => void) {
      const started = Date.now();
      return new Promise<{ status: number; type: string; req: ReturnType<typeof httpRequest> }>(
        (resolve) => {
          const u = new URL(sseBase + path);
          const req = httpRequest(
            { host: u.hostname, port: u.port, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json' } },
            (res) => {
              res.setEncoding('utf8');
              res.on('data', (c) => onData(c, Date.now() - started));
              res.on('end', () => resolve({ status: res.statusCode ?? 0, type: String(res.headers['content-type']), req }));
              res.on('error', () => resolve({ status: res.statusCode ?? 0, type: '', req }));
            },
          );
          req.on('error', () => undefined);
          req.end(JSON.stringify(body));
        },
      );
    }

    it('이벤트가 한꺼번에가 아니라 순차적으로 도착하고 내용이 보존된다', async () => {
      const arrivals: { at: number; text: string }[] = [];
      const result = await post('/api/v1/ai/search/rag/stream', { question: 'q' }, (text, at) =>
        arrivals.push({ at, text }),
      );
      const all = arrivals.map((a) => a.text).join('');
      expect(result.status).toBe(200);
      expect(result.type).toContain('text/event-stream');
      expect(all).toContain('event: sources');
      expect(all).toContain('data: {"text":"안녕"}');
      expect(all.trim().endsWith('data: {}')).toBe(true);
      // 첫 조각이 마지막 조각보다 충분히 먼저 도착해야 "스트리밍"이다(버퍼링되지 않음).
      expect(arrivals[arrivals.length - 1].at - arrivals[0].at).toBeGreaterThanOrEqual(80);
    });

    it('검증 실패는 스트림이 아니라 400 JSON 이다', async () => {
      await request(sseApp.getHttpServer())
        .post('/api/v1/ai/search/rag/stream')
        .send({ question: '' })
        .expect(400);
    });

    it('클라이언트가 연결을 끊으면 업스트림 연결도 닫힌다', async () => {
      closedByClient = false;
      const u = new URL(sseBase + '/api/v1/ai/search/rag/stream');
      // hang 시나리오는 업스트림 경로가 달라야 하므로 AI_SERVICE_URL 에 prefix 를 둔 앱을 따로 만든다.
      process.env.AI_SERVICE_URL = `http://127.0.0.1:${(sse.address() as AddressInfo).port}/hang`;
      const moduleRef = await Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, load: [loadAppConfig] }), AiModule],
      }).compile();
      const hangApp = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      await hangApp.init();
      await hangApp.listen(0, '127.0.0.1');
      try {
        const base = new URL(await hangApp.getUrl());
        await new Promise<void>((resolve) => {
          const req = httpRequest(
            { host: base.hostname, port: base.port, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/json' } },
            (res) => {
              res.once('data', () => {
                req.destroy(); // 첫 이벤트를 받은 직후 모바일이 사라진 상황
                resolve();
              });
            },
          );
          req.on('error', () => undefined);
          req.end(JSON.stringify({ question: 'q' }));
        });
        for (let i = 0; i < 20 && !closedByClient; i += 1) {
          await new Promise((r) => setTimeout(r, 50));
        }
        expect(closedByClient).toBe(true);
      } finally {
        await hangApp.close();
      }
    });
  });
});
