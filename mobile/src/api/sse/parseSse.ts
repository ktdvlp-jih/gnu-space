export interface SseEvent {
  event: string;
  data: string;
}

/**
 * 증분 SSE 파서 (https://html.spec.whatwg.org/multipage/server-sent-events.html).
 * 네트워크 청크 경계는 이벤트 경계와 무관하므로, 완성된 이벤트(빈 줄로 종료)만 반환하고
 * 나머지는 내부 버퍼에 보관한다. CR / LF / CRLF 를 모두 줄바꿈으로 인정한다.
 */
export class SseParser {
  private buffer = '';
  private eventName = '';
  private dataLines: string[] = [];

  push(chunk: string): SseEvent[] {
    this.buffer += chunk;
    const events: SseEvent[] = [];

    // 버퍼 끝이 '\r' 이면 다음 청크가 '\n' 일 수 있어 줄 종결을 확정하지 않는다.
    const endsWithCr = this.buffer.endsWith('\r');
    const text = endsWithCr ? this.buffer.slice(0, -1) : this.buffer;
    const lines = text.split(/\r\n|\n|\r/);
    // 마지막 요소는 아직 줄바꿈이 오지 않은 미완성 줄이다.
    const incomplete = lines.pop() ?? '';
    this.buffer = incomplete + (endsWithCr ? '\r' : '');

    for (const line of lines) {
      if (line === '') {
        if (this.dataLines.length > 0) {
          events.push({
            event: this.eventName || 'message',
            data: this.dataLines.join('\n'),
          });
        }
        this.eventName = '';
        this.dataLines = [];
        continue;
      }
      if (line.startsWith(':')) {
        continue; // 주석(keep-alive)
      }
      const colon = line.indexOf(':');
      const field = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) {
        value = value.slice(1);
      }
      if (field === 'event') {
        this.eventName = value;
      } else if (field === 'data') {
        this.dataLines.push(value);
      }
      // id / retry 는 사용하지 않는다(재연결은 호출자가 결정한다).
    }
    return events;
  }
}
