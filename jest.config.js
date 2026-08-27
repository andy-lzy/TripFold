/**
 * Unit-test config for pure logic (drop resolution now; the Phase 2 coverage
 * engine next). Deliberately NOT jest-expo: nothing here renders a component,
 * and jest-expo's @react-native/jest-preset peer conflicts with the pinned
 * react-native 0.86.0. jest-expo is a *preset* for this same runner, so it can
 * be layered on for component tests after an SDK update without touching the
 * runner or any existing test file.
 *
 * The babel transform is declared here rather than in a root babel.config.js so
 * it stays test-only and cannot affect the Metro build.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  moduleNameMapper: {
    // Mirrors the "@/*" -> "src/*" path alias in tsconfig.json.
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }],
  },
  // fractional-indexing is ESM-only ("type": "module", no CJS build), so it has
  // to go through the transform rather than being skipped like other deps.
  transformIgnorePatterns: ['node_modules[/\\\\](?!fractional-indexing)'],
};
