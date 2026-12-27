import React from 'react';
import {StyleSheet, TouchableOpacity} from 'react-native';
import {PinIcon} from './icons';
import {colors} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';

interface Props {
  on: boolean;
  onChange: (on: boolean) => void;
  top: number;
}

/** 개발 빌드 전용: AR 현장 위치를 캠퍼스 중심으로 고정/해제(config/ar.ts AR_TEST_LOCATION_ENABLED) */
export function ArTestLocationToggle({on, onChange, top}: Props) {
  return (
    <Glass radius={999} style={[styles.box, {top}]}>
      <TouchableOpacity
        onPress={() => onChange(!on)}
        accessibilityRole="switch"
        accessibilityLabel="테스트 위치(캠퍼스 중심) 사용"
        accessibilityState={{checked: on}}
        style={[styles.button, on && styles.on]}>
        <PinIcon size={14} color={on ? '#fff' : colors.primary} />
        <AppText weight="bold" size={12} color={on ? '#fff' : colors.text}>
          {on ? '테스트 위치 켜짐' : '테스트 위치'}
        </AppText>
      </TouchableOpacity>
    </Glass>
  );
}

const styles = StyleSheet.create({
  box: {position: 'absolute', right: 16, padding: 4},
  button: {height: 36, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6},
  on: {backgroundColor: colors.primary},
});
