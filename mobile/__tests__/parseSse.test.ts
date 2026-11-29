import {SseParser} from '../src/api/sse/parseSse';

describe('SseParser', () => {
  it('완성된 이벤트만 반환한다', () => {
    const p = new SseParser();
    expect(p.push('event: token\ndata: {"text":"a"}\n\n')).toEqual([
      {event: 'token', data: '{"text":"a"}'},
    ]);
  });

  it('이벤트가 청크 경계에서 쪼개져도 이어 붙인다 (필드 중간·구분자 직전)', () => {
    const p = new SseParser();
    const out = [
      ...p.push('event: tok'),
      ...p.push('en\ndata: {"te'),
      ...p.push('xt":"x"}\n'),
      ...p.push('\n'),
    ];
    expect(out).toEqual([{event: 'token', data: '{"text":"x"}'}]);
  });

  it('한 청크에 여러 이벤트가 있으면 모두 반환한다', () => {
    const p = new SseParser();
    const out = p.push(
      'event: sources\ndata: {"sources":[]}\n\nevent: token\ndata: {"text":"a"}\n\nevent: done\ndata: {}\n\n',
    );
    expect(out.map(e => e.event)).toEqual(['sources', 'token', 'done']);
  });

  it('CRLF 와, CR 과 LF 사이에서 청크가 갈라지는 경우도 처리한다', () => {
    const p = new SseParser();
    const out = [
      ...p.push('event: a\r\ndata: 1\r'),
      ...p.push('\n\r'),
      ...p.push('\n'),
    ];
    expect(out).toEqual([{event: 'a', data: '1'}]);
  });

  it('여러 data 줄은 개행으로 합치고, 주석·미지원 필드는 무시한다', () => {
    const p = new SseParser();
    const out = p.push(': keep-alive\nid: 7\nretry: 100\ndata: a\ndata: b\n\n');
    expect(out).toEqual([{event: 'message', data: 'a\nb'}]);
  });

  it('data 가 없는 블록은 이벤트가 아니다', () => {
    const p = new SseParser();
    expect(p.push('event: x\n\n')).toEqual([]);
  });

  it('종결되지 않은 이벤트는 다음 청크 전까지 반환하지 않는다', () => {
    const p = new SseParser();
    expect(p.push('event: token\ndata: {"text":"a"}\n')).toEqual([]);
  });
});
