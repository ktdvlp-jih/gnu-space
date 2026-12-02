/**
 * AI 답변에 이름이 나온 건물을 찾는다(답변 아래 건물 카드·길찾기용).
 * 긴 이름부터 맞춰 "교육1호관"이 "교육" 같은 짧은 이름에 먹히지 않게 하고, 찾은 부분은 지워 겹쳐 세지 않는다.
 * 답변에 처음 나온 순서로 최대 limit 개.
 */
export function findMentionedBuildings<T extends {id: number; name: string}>(text: string, buildings: T[], limit = 2): T[] {
  let rest = text;
  const found: {b: T; at: number}[] = [];
  const byLength = [...buildings].filter(b => b.name.length >= 2).sort((a, b) => b.name.length - a.name.length);
  for (const b of byLength) {
    const at = rest.indexOf(b.name);
    if (at >= 0) {
      found.push({b, at});
      rest = rest.split(b.name).join(' '.repeat(b.name.length));
    }
  }
  return found.sort((x, y) => x.at - y.at).slice(0, limit).map(f => f.b);
}
