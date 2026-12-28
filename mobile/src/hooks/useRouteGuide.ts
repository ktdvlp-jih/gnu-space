import {useEffect, useMemo, useState} from 'react';
import {useAppStore} from '../store/useAppStore';
import {guide, REROUTE_METERS, type Pt} from '../lib/routeGuide';
import {useRoute} from './useRoute';

/**
 * AR 길안내 상태. 안내를 시작한 위치에서 경로를 한 번 받아 두고, 이동은 경로 위 진행으로 계산한다
 * (걸을 때마다 서버에 다시 묻지 않는다). 경로에서 REROUTE_METERS 이상 벗어나면 그 위치에서 다시 찾는다.
 */
export function useRouteGuide(here: Pt | null, azimuth: number | null) {
  const targetId = useAppStore(s => s.routeTargetId);
  const [origin, setOrigin] = useState<Pt | null>(null);

  // 목적지가 바뀌거나 처음 위치를 알게 되면 그 자리를 출발점으로 삼는다
  useEffect(() => {
    setOrigin(targetId !== null && here ? {latitude: here.latitude, longitude: here.longitude} : null);
    // here 는 일부러 넣지 않는다: 출발점은 목적지가 바뀔 때만 다시 정한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, here === null]);

  const query = useRoute(origin ?? {latitude: 0, longitude: 0}, origin ? targetId : null);
  const route = targetId !== null ? query.data ?? null : null;
  // 방위를 아직 모르면(센서 첫 값 전) 화살표 방향을 정할 수 없다
  const state = useMemo(
    () => (route && here && azimuth !== null ? guide(route.points, here, azimuth) : null),
    [route, here, azimuth],
  );

  useEffect(() => {
    if (here && state && state.instruction !== 'arrived' && state.offRouteMeters > REROUTE_METERS) {
      setOrigin({latitude: here.latitude, longitude: here.longitude});
    }
  }, [here, state]);

  return {targetId, route, state, error: query.error, retry: () => query.refetch()};
}
