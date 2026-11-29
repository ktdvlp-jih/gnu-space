import {apiClient} from './client';

/**
 * AI 기능은 NestJS(/api/v1/ai/*)를 통해서만 호출한다 (Phase 8).
 * FastAPI 는 내부 서비스라 모바일이 직접 호출하지 않으며, 별도 AI_BASE_URL 도 없다.
 * 모델 호출이 느릴 수 있어 일반 API 보다 긴 timeout 을 요청 단위로 지정한다.
 */
const AI_TIMEOUT_MS = 30000;

export interface RagResponse {
  answer: string;
  sources: string[];
}

export interface VisionResponse {
  building_hint: string;
}

export async function searchRag(question: string): Promise<RagResponse> {
  const {data} = await apiClient.post<RagResponse>(
    '/api/v1/ai/search/rag',
    {question},
    {timeout: AI_TIMEOUT_MS},
  );
  return data;
}

export async function visionBuilding(
  imageBase64: string,
): Promise<VisionResponse> {
  const {data} = await apiClient.post<VisionResponse>(
    '/api/v1/ai/vision/building',
    {image_base64: imageBase64},
    {timeout: AI_TIMEOUT_MS},
  );
  return data;
}
