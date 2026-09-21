// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // False positive against react-native-reanimated's documented
      // `sharedValue.value = x` mutation pattern — the rule can't tell a
      // SharedValue's intentionally-mutable `.value` apart from real render
      // state. No fix upstream yet:
      // https://github.com/expo/expo/discussions/41724
      'react-hooks/immutability': 'off',
    },
  },
]);
