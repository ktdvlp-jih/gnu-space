import {streamRag} from '../src/api/ragStream';

let mockToken: string | null = null;
jest.mock('../src/api/client', () => ({
  apiClient: {defaults: {baseURL: 'http://test'}},
  getAuthToken: () => mockToken,
}));

/** RN XHR 증분 수신을 흉내 내는 가짜. responseText 는 누적된다. */
class FakeXhr {
  static last: FakeXhr;
  status = 0;
  responseText = '';
  timeout = 0;
  aborted = false;
  sent: string | null = null;
  url = '';
  onprogress: (() => void) | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(_m: string, url: string) {
    this.url = url;
  }
  headers: Record<string, string> = {};
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send(body: string) {
    this.sent = body;
  }
  abort() {
    this.aborted = true;
  }
  // 테스트 도우미
  receive(text: string) {
    this.status = 200;
    this.responseText += text;
    this.onprogress?.();
  }
}

beforeEach(() => {
  mockToken = null;
  (globalThis as unknown as {XMLHttpRequest: unknown}).XMLHttpRequest = FakeXhr;
});

function handlers() {
  return {
    onSources: jest.fn(),
    onToken: jest.fn(),
    onDone: jest.fn(),
    onError: jest.fn(),
  };
}

describe('streamRag', () => {
  it('요청 URL·본문과 timeout 을 설정한다', () => {
    streamRag('도서관?', handlers());
    expect(FakeXhr.last.url).toBe('http://test/api/v1/ai/search/rag/stream');
    expect(JSON.parse(FakeXhr.last.sent ?? '')).toEqual({question: '도서관?'});
    expect(FakeXhr.last.timeout).toBeGreaterThan(0);
  });

  it('증분 응답에서 sources → token → done 순으로 콜백한다 (이전 조각을 중복 처리하지 않음)', () => {
    const h = handlers();
    streamRag('q', h);
    const x = FakeXhr.last;
    x.receive('event: sources\ndata: {"sources":["a"]}\n\n');
    x.receive('event: token\ndata: {"text":"안"}\n\nevent: tok');
    x.receive('en\ndata: {"text":"녕"}\n\n');
    x.receive('event: done\ndata: {}\n\n');

    expect(h.onSources).toHaveBeenCalledWith(['a']);
    expect(h.onToken.mock.calls.map(c => c[0])).toEqual(['안', '녕']);
    expect(h.onDone).toHaveBeenCalledTimes(1);
    expect(h.onError).not.toHaveBeenCalled();
    expect(x.aborted).toBe(true); // done 이후 연결을 닫는다
  });

  it('서버 error 이벤트는 onError 로 전달하고 done 은 호출하지 않는다', () => {
    const h = handlers();
    streamRag('q', h);
    FakeXhr.last.receive('event: error\ndata: {"message":"모델 오류"}\n\n');
    expect(h.onError).toHaveBeenCalledWith('모델 오류');
    expect(h.onDone).not.toHaveBeenCalled();
  });

  it('done 없이 연결이 정상 종료되면 오류로 처리한다', () => {
    const h = handlers();
    streamRag('q', h);
    FakeXhr.last.receive('event: token\ndata: {"text":"a"}\n\n');
    FakeXhr.last.onload?.();
    expect(h.onError).toHaveBeenCalledTimes(1);
    expect(h.onDone).not.toHaveBeenCalled();
  });

  it('HTTP 오류는 JSON 본문의 message 를 오류로 전달한다', () => {
    const h = handlers();
    streamRag('q', h);
    const x = FakeXhr.last;
    x.status = 502;
    x.responseText = '{"status":502,"message":"AI 서비스에 연결할 수 없습니다."}';
    x.onload?.();
    expect(h.onError).toHaveBeenCalledWith('AI 서비스에 연결할 수 없습니다.', 502);
  });

  it('네트워크 오류·timeout 은 각각 한 번만 오류를 알린다', () => {
    const h = handlers();
    streamRag('q', h);
    FakeXhr.last.onerror?.();
    FakeXhr.last.ontimeout?.();
    expect(h.onError).toHaveBeenCalledTimes(1);
  });

  it('abort 후에는 어떤 콜백도 호출하지 않는다', () => {
    const h = handlers();
    const handle = streamRag('q', h);
    handle.abort();
    FakeXhr.last.receive('event: token\ndata: {"text":"a"}\n\n');
    FakeXhr.last.onerror?.();
    expect(FakeXhr.last.aborted).toBe(true);
    expect(h.onToken).not.toHaveBeenCalled();
    expect(h.onError).not.toHaveBeenCalled();
  });

  it('토큰이 있으면 Authorization 헤더를 보내고, 없으면 보내지 않는다', () => {
    streamRag('q', handlers());
    expect(FakeXhr.last.headers.Authorization).toBeUndefined();
    mockToken = 'tok';
    streamRag('q', handlers());
    expect(FakeXhr.last.headers.Authorization).toBe('Bearer tok');
  });

  it('401 은 상태코드와 함께 전달한다(화면이 로그인으로 돌아가는 근거)', () => {
    const h = handlers();
    streamRag('q', h);
    const x = FakeXhr.last;
    x.status = 401;
    x.responseText = '{"status":401,"message":"유효하지 않은 토큰입니다."}';
    x.onload?.();
    expect(h.onError).toHaveBeenCalledWith('유효하지 않은 토큰입니다.', 401);
  });
});
