import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FovControl} from '../src/components/FovControl';
import {FOV_ADJUST_MAX, FOV_ADJUST_STEP} from '../src/config/ar';

function render(adjust: number, onChange: (v: number) => void) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<FovControl fovDeg={60 + adjust} adjust={adjust} onChange={onChange} />);
  });
  const button = (label: string | RegExp) =>
    r.root.find(n => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' &&
      (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(n.props.accessibilityLabel)));
  return {r, button};
}

describe('FovControl', () => {
  it('자동일 때 현재 시야각과 "자동"을 보여 주고, +/− 는 한 단계씩 바꾼다', () => {
    const onChange = jest.fn();
    const {r, button} = render(0, onChange);
    const t = JSON.stringify(r.toJSON());
    expect(t).toContain('60°');
    expect(t).toContain('자동');
    act(() => button('시야 넓히기').props.onPress());
    act(() => button('시야 좁히기').props.onPress());
    expect(onChange.mock.calls).toEqual([[FOV_ADJUST_STEP], [-FOV_ADJUST_STEP]]);
  });

  it('보정 중이면 값을 보여 주고, 가운데를 누르면 자동(0)으로 돌아간다', () => {
    const onChange = jest.fn();
    const {r, button} = render(10, onChange);
    expect(JSON.stringify(r.toJSON())).toContain('+10°');
    act(() => button(/^시야각 70도/).props.onPress());
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('보정 한계에서는 그 방향 버튼이 비활성화된다', () => {
    const {button} = render(FOV_ADJUST_MAX, jest.fn());
    expect(button('시야 넓히기').props.disabled).toBe(true);
    expect(button('시야 좁히기').props.disabled).toBe(false);
  });
});
