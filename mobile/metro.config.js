const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {};

// Uniwind(무료 기능만 사용)는 반드시 가장 바깥 래퍼여야 한다.
// cssEntryFile 은 프로젝트 루트 기준 상대 경로여야 한다(절대 경로는 Metro 크래시 원인).
module.exports = withUniwindConfig(mergeConfig(getDefaultConfig(__dirname), config), {
  cssEntryFile: './global.css',
  dtsFile: './uniwind-types.d.ts',
});
