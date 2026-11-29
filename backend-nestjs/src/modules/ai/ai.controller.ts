import { Body, Controller, HttpCode, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { Public } from '../../common/decorators/public.decorator';
import { AiClient } from './ai.client';
import {
  RagSearchRequestDto,
  RagSearchResponseDto,
  VisionBuildingRequestDto,
  VisionBuildingResponseDto,
} from './dto/ai.dto';

/**
 * 모바일 → NestJS → FastAPI. 모바일은 FastAPI 를 직접 호출하지 않는다(Phase 8).
 *
 * 기존에 FastAPI 를 직접 호출하던 읽기 경로(/search/rag, /vision/building)와
 * 동일하게 인증 없이 열려 있다(동작 보존). 인증 도입은 모바일 로그인 UI 가
 * 생긴 뒤의 별도 결정이며, 그동안은 nginx 의 속도 제한이 비용 방어선이다.
 */
@ApiTags('AI')
@Controller('api/v1/ai')
export class AiController {
  private readonly logger = new Logger(AiController.name);

  constructor(private readonly ai: AiClient) {}

  @Public()
  @Post('search/rag')
  @HttpCode(200)
  @ApiOperation({ summary: 'RAG 질의응답 (FastAPI /search/rag 중계)' })
  rag(
    @Body() body: RagSearchRequestDto,
    @Req() req: FastifyRequest,
  ): Promise<RagSearchResponseDto> {
    return this.ai.post<RagSearchResponseDto>(
      '/search/rag',
      { question: body.question },
      String(req.id),
    );
  }

  @Public()
  @Post('vision/building')
  @HttpCode(200)
  @ApiOperation({ summary: '건물 이미지 인식 (FastAPI /vision/building 중계)' })
  vision(
    @Body() body: VisionBuildingRequestDto,
    @Req() req: FastifyRequest,
  ): Promise<VisionBuildingResponseDto> {
    return this.ai.post<VisionBuildingResponseDto>(
      '/vision/building',
      { image_base64: body.image_base64 },
      String(req.id),
    );
  }

  /**
   * RAG 답변을 SSE 로 중계한다 (Phase 9). 본문 형식은 /search/rag 와 같고, 응답은
   * `sources` → `token`* → `done` (또는 `error`) 이벤트 스트림이다.
   *
   * - 스트림 시작 전의 실패는 일반 JSON 오류(400/502/503/504)로 응답한다.
   * - 모바일이 연결을 끊으면 업스트림 요청도 즉시 abort 해 OpenAI 토큰 낭비를 막는다.
   * - 스트림 도중 업스트림이 끊기면 `error` 이벤트를 보내고 종료한다(이미 200 을 보냈다).
   */
  @Public()
  @Post('search/rag/stream')
  @HttpCode(200)
  @ApiOperation({ summary: 'RAG 질의응답 SSE 스트림 (FastAPI /search/rag/stream 중계)' })
  async ragStream(
    @Body() body: RagSearchRequestDto,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const requestId = String(req.id);
    const aborter = new AbortController();
    // 클라이언트 연결 종료 감지. 응답이 정상 종료된 뒤의 close 도 오지만 abort 는 무해하다.
    reply.raw.on('close', () => aborter.abort());

    const upstream = await this.ai.openStream(
      '/search/rag/stream',
      { question: body.question },
      requestId,
      aborter.signal,
    );
    if (!upstream.body) {
      throw new Error('AI 스트림 본문이 없습니다.');
    }

    // 여기서부터는 Fastify 의 응답 생명주기를 우회해 직접 쓴다.
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // nginx 등 프록시의 응답 버퍼링을 끈다.
      'X-Accel-Buffering': 'no',
      'X-Request-Id': requestId,
    });

    try {
      for await (const chunk of upstream.body as unknown as AsyncIterable<Uint8Array>) {
        if (aborter.signal.aborted) {
          break;
        }
        if (!reply.raw.write(chunk)) {
          // 클라이언트가 사라지면 'drain' 이 오지 않으므로 'close' 도 함께 기다린다.
          await new Promise<void>((resolve) => {
            const done = (): void => {
              reply.raw.off('drain', done);
              reply.raw.off('close', done);
              resolve();
            };
            reply.raw.once('drain', done);
            reply.raw.once('close', done);
          });
        }
      }
    } catch (error) {
      if (!aborter.signal.aborted) {
        this.logger.warn(`AI 스트림 중단 requestId=${requestId} cause=${(error as Error).name}`);
        reply.raw.write(
          'event: error\ndata: {"message":"AI 서비스 연결이 끊어졌습니다."}\n\n',
        );
      }
    } finally {
      reply.raw.end();
    }
  }
}
