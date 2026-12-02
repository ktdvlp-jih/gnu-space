import {findMentionedBuildings} from '../src/lib/mentions';

const bs = [
  {id: 1, name: '도서관'},
  {id: 2, name: '교육1호관'},
  {id: 3, name: '교육'},
  {id: 4, name: '컴퓨터과학관'},
  {id: 5, name: 'A'},
];

describe('findMentionedBuildings', () => {
  it('나온 순서대로, 긴 이름 우선, 최대 2개', () => {
    expect(findMentionedBuildings('컴퓨터공학과는 컴퓨터과학관에 있고 교육1호관 옆, 도서관 근처', bs).map(b => b.id)).toEqual([4, 2]);
  });
  it('긴 이름 안의 짧은 이름은 따로 세지 않는다', () => {
    expect(findMentionedBuildings('교육1호관입니다', bs, 5).map(b => b.id)).toEqual([2]);
  });
  it('한 글자 이름은 무시하고, 없으면 빈 배열', () => {
    expect(findMentionedBuildings('A 동은 없음', bs)).toEqual([]);
  });
});
