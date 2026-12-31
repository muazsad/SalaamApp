// Under Jest, Expo swaps fetch for a stand-in that never reaches a server. This keeps the real one.
const ExpoEnvironment = require('jest-expo/jest-preset').testEnvironment;

module.exports = class extends require(ExpoEnvironment) {
  async setup() {
    await super.setup();
    this.global.realFetch = fetch;
  }
};
