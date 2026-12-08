module.exports = {
  preset: '@react-native/jest-preset',
  // The preset's list plus Redux Toolkit's ES-module dependencies.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@reduxjs|immer|reselect|redux|react-redux)/)',
  ],
};
