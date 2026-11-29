import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { FastifyRequest } from 'fastify';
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
}
