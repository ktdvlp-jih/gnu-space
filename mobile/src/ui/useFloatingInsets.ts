import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {TAB_BAR_HEIGHT} from '../theme/tokens';

/** 떠 있는 탭바·상태바를 피하는 여백. bottom 은 탭바 위 공간까지(탭바 + 아래 여백 + 8). */
export function useFloatingInsets() {
  const insets = useSafeAreaInsets();
  const tabBottom = Math.max(insets.bottom, 12);
  return {
    top: insets.top,
    tabBottom,
    aboveTabBar: tabBottom + TAB_BAR_HEIGHT + 12,
  };
}
