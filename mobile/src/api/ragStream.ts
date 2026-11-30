import {apiClient, getAuthToken} from './client';
import {SseParser} from './sse/parseSse';

/**
 * RAG 답변 SSE 스트림 클라이언트 (Phase 9).
 *
 * 왜 fetch 가 아니라 XMLHttpRequest 인가:
 *  React Native 0.86 의 fetch 는 whatwg-fetch(XHR 기반) 폴리필이라 `response.body`
 *  (ReadableStream)를 제공하지 않는다(node_modules/react-native/Libraries/Network 확인,
 *  ReadableStream·textStreaming 없음). 반면 XHR 은 `onprogress` 를 지정하면 네이티브가
 *  수신 조각마다 `responseText` 를 갱신하는 증분 모드(incrementalUpdates)를 지원한다.
 *  그래서 추가 의존성 없이 XHR 로 구현한다. 일반 REST 는 계속 Axios 를 쓴다.
 *
 * 재연결하지 않는다: 이 호출은 OpenAI 비용이 드는 비멱등 요청이라, 끊기면 사용자가
 * 다시 질문하게 한다(자동 재시도 = 비용 중복).
 */

export interface RagStreamHandlers {
  onSources?: (sources: string[]) => void;
  onToken: (text: string) => void;
  onDone: () => void;
  /** 네트워크·HTTP·서버 이벤트 오류를 한 곳으로 모은다. abort 는 호출되지 않는다. */
  onError: (message: string, status?: number) => void;
}

export interface RagStreamHandle {
  abort: () => void;
}

const STREAM_TIMEOUT_MS = 120000;

export function streamRag(
  question: string,
  handlers: RagStreamHandlers,
): RagStreamHandle {
  const xhr = new XMLHttpRequest();
  const parser = new SseParser();
  let consumed = 0; // responseText 에서 이미 파서에 넘긴 길이
  let finished = false;

  const finish = (fn: () => void) => {
    if (finished) {
      return;
    }
    finished = true;
    fn();
  };

  const dispatch = (event: string, data: string) => {
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return; // 해석 불가한 이벤트는 무시한다
    }
    if (event === 'sources' && Array.isArray(payload.sources)) {
      handlers.onSources?.(payload.sources as string[]);
    } else if (event === 'token' && typeof payload.text === 'string') {
      handlers.onToken(payload.text);
    } else if (event === 'done') {
      finish(handlers.onDone);
      xhr.abort();
    } else if (event === 'error') {
      const message =
        typeof payload.message === 'string' ? payload.message : 'AI 오류';
      finish(() => handlers.onError(message));
      xhr.abort();
    }
  };

  const drain = () => {
    if (xhr.status !== 200) {
      return; // 오류 본문(JSON)은 SSE 가 아니다
    }
    const text = xhr.responseText ?? '';
    if (text.length > consumed) {
      const chunk = text.slice(consumed);
      consumed = text.length;
      for (const e of parser.push(chunk)) {
        if (finished) {
          break;
        }
        dispatch(e.event, e.data);
      }
    }
  };

  xhr.open('POST', `${apiClient.defaults.baseURL}/api/v1/ai/search/rag/stream`);
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.setRequestHeader('Accept', 'text/event-stream');
  // /api/v1/ai/* 는 로그인이 필요하다. Axios 와 같은 토큰을 보낸다.
  const token = getAuthToken();
  if (token) {
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
  }
  xhr.timeout = STREAM_TIMEOUT_MS;

  // onprogress 를 지정해야 RN 이 증분 이벤트를 켠다.
  xhr.onprogress = drain;
  xhr.onload = () => {
    if (xhr.status === 200) {
      drain();
      // done 이벤트 없이 정상 종료됐다면 서버가 중간에 끊은 것이다.
      finish(() => handlers.onError('응답이 완료되지 않은 채 종료되었습니다.'));
    } else {
      let message = `서버 오류(${xhr.status})`;
      try {
        const body = JSON.parse(xhr.responseText) as {message?: string};
        if (body.message) {
          message = body.message;
        }
      } catch {
        // JSON 이 아니면 기본 메시지를 쓴다
      }
      const status = xhr.status;
      finish(() => handlers.onError(message, status));
    }
  };
  xhr.onerror = () => finish(() => handlers.onError('네트워크 오류'));
  xhr.ontimeout = () => finish(() => handlers.onError('응답 시간이 초과되었습니다.'));

  xhr.send(JSON.stringify({question}));

  return {
    abort: () => {
      finished = true; // 이후 콜백을 막는다 (사용자 취소·언마운트)
      xhr.abort();
    },
  };
}
