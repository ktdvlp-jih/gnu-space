/**
 * 센서 훅 — 화면마다 묻는 주기를 다르게 하고(지도 0.2초, AR 0.05초), 값이 그대로면 화면을 다시 그리지 않는다.
 * 지도 화면이 0.05초마다 다시 그려져 마커 탭·건물 시트 반응이 느려졌던 문제(2026-12-29)의 회귀 방지.
 */
import React from 'react';
import {NativeModules} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

const reading = {azimuth: 10, pitch: 0, roll: 0, valid: true, heading: 10};
const getSensorData = jest.fn(() => Promise.resolve({...reading}));
NativeModules.GSCARModule = {getSensorData, isARSupported: () => Promise.resolve(false)};
// 네이티브 모듈은 불러올 때 한 번 잡으므로 위에서 바꾼 뒤에 불러온다
const {useSensors, SENSOR_POLL_MS, MAP_SENSOR_POLL_MS} = require('../src/hooks/useSensors') as typeof import('../src/hooks/useSensors');

let renders = 0;
function Probe({pollMs}: {pollMs?: number}) {
  useSensors(true, undefined, pollMs);
  renders += 1;
  return null;
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    // 주기 콜백 안의 await(네이티브 응답) 뒤 setData 까지 마이크로태스크를 넉넉히 비운다
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
    }
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  renders = 0;
  getSensorData.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('useSensors', () => {
  it('지도용 주기(0.2초)는 AR 기본(0.05초)보다 4배 덜 묻는다', async () => {
    expect(SENSOR_POLL_MS).toBe(50);
    expect(MAP_SENSOR_POLL_MS).toBe(200);
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<Probe pollMs={MAP_SENSOR_POLL_MS} />);
    });
    await advance(1000);
    expect(getSensorData).toHaveBeenCalledTimes(5);
    act(() => r.unmount());

    getSensorData.mockClear();
    await act(async () => {
      r = ReactTestRenderer.create(<Probe />);
    });
    await advance(1000);
    expect(getSensorData).toHaveBeenCalledTimes(20);
    act(() => r.unmount());
  });

  it('값이 그대로면 다시 그리지 않고, 바뀌면 다시 그린다', async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<Probe pollMs={100} />);
    });
    await advance(300); // 첫 값·지원 여부 응답까지 받아 둔다
    const settled = renders;
    await advance(500); // 같은 값 5번 → 다시 그리지 않는다(예전에는 5번 다시 그렸다)
    expect(renders).toBe(settled);
    getSensorData.mockImplementation(() => Promise.resolve({...reading, azimuth: 11}));
    await advance(100);
    expect(renders).toBe(settled + 1);
    act(() => r.unmount());
  });

  it('껐다 켜면 새 값이 올 때까지 valid=false — 값은 남겨 둔다(지도 heading 은 그대로)', async () => {
    getSensorData.mockImplementation(() => Promise.resolve({...reading}));
    let latest: ReturnType<typeof useSensors>['sensor'] | null = null;
    function Probe2({enabled}: {enabled: boolean}) {
      latest = useSensors(enabled, undefined, 100).sensor;
      return null;
    }
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<Probe2 enabled />);
    });
    await advance(100);
    expect(latest).toMatchObject({valid: true, azimuth: 10, heading: 10});
    await act(async () => r.update(<Probe2 enabled={false} />));
    expect(latest).toMatchObject({valid: false, azimuth: 10, heading: 10});
    await act(async () => r.update(<Probe2 enabled />));
    expect(latest!.valid).toBe(false); // 다시 켠 직후: 아직 새 값 없음
    await advance(100);
    expect(latest!.valid).toBe(true); // 같은 값이라도 valid 가 바뀌었으니 반영
    act(() => r.unmount());
  });
});

