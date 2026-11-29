import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'node:http';
import { AddressInfo } from 'node:net';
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
});
