import type {FloorPlan, PlanConfidence, PlanRoom, PlanRoomType} from '../types/building';

/** 호실 번호의 층: 408 → 4, 1203 → 12. 3자리 미만이면 null(층을 알 수 없음) */
export function floorOfRoom(roomNumber: number): number | null {
  if (!Number.isInteger(roomNumber) || roomNumber < 100) {
    return null;
  }
  return Math.floor(roomNumber / 100);
}

/** 호실 번호가 도식 어느 층의 어느 방인지. 방 id 가 호실 번호 문자열인 경우를 찾는다 */
export function findRoom(
  plans: FloorPlan[],
  roomNumber: number,
): {floor: number; room: PlanRoom} | null {
  const wanted = String(roomNumber);
  for (const p of plans) {
    const room = p.layout.rooms.find(r => r.id === wanted);
    if (room) {
      return {floor: p.floor, room};
    }
  }
  return null;
}

/** 처음 열 층: 호실이 있으면 그 호실의 층, 없으면 호실 번호로 추정한 층, 없으면 가장 낮은 층 */
export function initialFloor(plans: FloorPlan[], roomNumber?: number): number | null {
  if (plans.length === 0) {
    return null;
  }
  if (roomNumber != null) {
    const hit = findRoom(plans, roomNumber);
    if (hit) {
      return hit.floor;
    }
    const guess = floorOfRoom(roomNumber);
    if (guess != null && plans.some(p => p.floor === guess)) {
      return guess;
    }
  }
  return plans[0].floor;
}

export const ROOM_COLORS: Record<PlanRoomType, string> = {
  classroom: '#cfe3ff',
  lab: '#d6f2d9',
  office: '#ffe9b8',
  study: '#e6dcff',
  service: '#ffd9d9',
  stairs: '#e0e0e0',
};

export const ROOM_TYPE_LABELS: Record<PlanRoomType, string> = {
  classroom: '강의실/실습실',
  lab: '연구실',
  office: '사무·교수실',
  study: '열람실',
  service: '시설·서비스',
  stairs: '계단·승강기',
};

export function roomColor(type: string): string {
  return ROOM_COLORS[type as PlanRoomType] ?? '#eeeeee';
}

export const CONFIDENCE_LABELS: Record<PlanConfidence, string> = {
  high: '확실(현재 자료로 확인)',
  medium: '보통(자료 일치·시점 불명)',
  low: '낮음(오래된 자료, 확인 필요)',
};

/** 신뢰도가 낮은 방은 점선으로 구분한다 */
export function isUncertain(room: PlanRoom): boolean {
  return room.confidence === 'low';
}
