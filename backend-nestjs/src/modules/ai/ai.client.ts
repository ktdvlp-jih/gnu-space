import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig, appConfigFrom } from '../../config/configuration';

/**
 * FastAPI 내부 서비스 호출 클라이언트.
 *
 * 정책(CLAUDE.md §3):
 *  - timeout 을 항상 건다.
 *  - request/correlation ID 를 전달한다.
 *  - 업스트림 오류를 클라이언트 계약의 상태코드로 매핑한다. 업스트림 본문·URL·내부
 *    호스트명은 응답에 노출하지 않는다(로그에만 남긴다).
 *  - 자동 재시도하지 않는다. /search/rag·/vision 은 OpenAI 비용이 발생하는 호출이라
 *    멱등성이 보장되지 않는다(재시도 = 비용 중복). 재시도는 호출자가 결정한다.
 */
@Injectable()
export class AiClient {
  private readonly logger = new Logger(AiClient.name);
  private readonly config: AppConfig['ai'];

  constructor(configService: ConfigService) {
    this.config = appConfigFrom(configService).ai;
  }

  async post<TRes>(path: string, body: unknown, requestId: string): Promise<TRes> {
    const response = await this.send(
      path,
      body,
      requestId,
      AbortSignal.timeout(this.config.timeoutMs),
    );
    try {
      return (await response.json()) as TRes;
    } catch (error) {
      // 헤더 수신 후 본문을 읽는 도중에도 같은 signal 이 만료될 수 있다.
      if (isTimeout(error)) {
        throw new GatewayTimeoutException('AI 서비스 응답 시간이 초과되었습니다.');
      }
      this.logger.error(`AI 응답이 JSON 이 아님 path=${path} requestId=${requestId}`);
      throw new BadGatewayException('AI 서비스 응답을 해석할 수 없습니다.');
    }
  }

  /**
   * SSE 스트림을 연다. 헤더 수신 전의 실패(연결·4xx/5xx·timeout)는 예외로 던져
   * 호출자가 정상적인 HTTP 오류 응답을 보낼 수 있게 한다. 본문 소비는 호출자 몫이며,
   * `clientSignal` 이 abort 되면(모바일 연결 종료) 업스트림도 즉시 끊는다.
   */
  openStream(
    path: string,
    body: unknown,
    requestId: string,
    clientSignal: AbortSignal,
  ): Promise<Response> {
    return this.send(
      path,
      body,
      requestId,
      AbortSignal.any([clientSignal, AbortSignal.timeout(this.config.streamTimeoutMs)]),
      'text/event-stream',
    );
  }

  private async send(
    path: string,
    body: unknown,
    requestId: string,
    signal: AbortSignal,
    accept = 'application/json',
  ): Promise<Response> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Request-Id': requestId,
      Accept: accept,
    };
    if (this.config.internalApiKey) {
      headers['X-Internal-Api-Key'] = this.config.internalApiKey;
    }

    let response: Response;
    try {
      response = await fetch(`${this.config.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (isTimeout(error)) {
        this.logger.warn(`AI 호출 타임아웃 path=${path} requestId=${requestId}`);
        throw new GatewayTimeoutException('AI 서비스 응답 시간이 초과되었습니다.');
      }
      this.logger.error(
        `AI 호출 연결 실패 path=${path} requestId=${requestId} cause=${describe(error)}`,
      );
      throw new BadGatewayException('AI 서비스에 연결할 수 없습니다.');
    }

    if (!response.ok) {
      // 본문은 로그에만 남기고 길이를 제한한다(프롬프트·내부 정보 유출 방지).
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      this.logger.warn(
        `AI 업스트림 오류 path=${path} status=${response.status} requestId=${requestId} detail=${detail}`,
      );
      throw mapUpstreamStatus(response.status);
    }

    return response;
  }
}

function mapUpstreamStatus(status: number): Error {
  if (status === 400 || status === 422) {
    return new BadRequestException('AI 서비스가 요청을 처리할 수 없습니다.');
  }
  if (status === 503) {
    return new ServiceUnavailableException('AI 서비스를 사용할 수 없습니다.');
  }
  if (status === 504) {
    return new GatewayTimeoutException('AI 서비스 응답 시간이 초과되었습니다.');
  }
  // 401/403(내부 키 불일치)·404·500 등은 클라이언트 잘못이 아니라 서버 간 구성 문제다.
  return new BadGatewayException('AI 서비스 오류입니다.');
}

/**
 * DOMException 은 `instanceof Error` 가 환경(Jest vm 등)에 따라 false 일 수 있어
 * name 으로 판별한다.
 */
function isTimeout(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === 'TimeoutError';
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: { code?: string } }).cause;
    return `${error.name}${cause?.code ? `:${cause.code}` : ''}`;
  }
  return 'unknown';
}
