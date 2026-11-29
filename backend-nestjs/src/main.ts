import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { appConfigFrom } from './config/configuration';

async function bootstrap(): Promise<void> {
  // 주의: Fastify 어댑터를 쓸 때 옵션은 "3번째" 인자다.
  // 2번째로 넘기면 조용히 무시된다.
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      // /api/v1/ai/vision/building 은 base64 이미지를 받는다. Fastify 기본값(1MiB)으로는
      // 카메라 프레임이 413 이 된다. DTO(@MaxLength)와 nginx client_max_body_size 가
      // 실제 상한이고, 이 값은 그보다 약간 크게 둔다.
      bodyLimit: 10 * 1024 * 1024,
      // 클라이언트가 보낸 X-Request-Id 를 그대로 correlation ID 로 쓴다.
      requestIdHeader: 'x-request-id',
    }),
    {
      // 구조화 JSON 로그 — 플랫폼이 stdout 을 수집한다.
      // NestJS 11 의 ConsoleLoggerOptions 에는 `redact` 가 없다(12 전용).
      // 따라서 민감값은 애초에 로그에 넣지 않는다: 요청 본문·Authorization 헤더·
      // 토큰을 로깅하는 코드를 두지 않는다.
      logger: new ConsoleLogger({
        json: true,
        logLevels: ['log', 'warn', 'error', 'fatal'],
      }),
    },
  );

  // ValidationPipe / 예외 필터 / 인증 Guard 는 AppModule 의 프로바이더로 등록된다.
  // (테스트 앱이 main.ts 를 실행하지 않으므로 여기서 등록하지 않는다)

  // 없으면 OnApplicationShutdown 이 호출되지 않아 pg Pool 이 닫히지 않는다.
  app.enableShutdownHooks();

  // 기존 Spring 에 CORS 설정이 없었다. 옵션 없는 enableCors() 는 모든 origin 을
  // 허용하므로 호출하지 않는다.

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('GNU-SPACE API')
      .setDescription('경상국립대학교 캠퍼스 안내 API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build(),
  );
  // 기존 springdoc 경로를 유지한다 (nginx 2종이 프록시하는 경로).
  SwaggerModule.setup('swagger-ui', app, swaggerDocument, {
    jsonDocumentUrl: 'api-docs',
  });

  const { port } = appConfigFrom(app.get(ConfigService));
  // 컨테이너에서 외부 접근이 가능해야 한다.
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
