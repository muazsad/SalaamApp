const { execFileSync, spawn } = require('node:child_process');

// Under Jest, Expo swaps fetch for a stand-in that never reaches a server. This keeps the real one.
const ExpoEnvironment = require('jest-expo/jest-preset').testEnvironment;

module.exports = class extends require(ExpoEnvironment) {
  async setup() {
    await super.setup();
    this.global.realFetch = fetch;
    // For the checks that need another program: one that is run to its end, and one that keeps running.
    this.global.runProgram = (name, args, input = '') => execFileSync(name, args, { input, encoding: 'utf8' }).trim();
    this.global.startScript = (path) => {
      const program = spawn(process.execPath, [path], { stdio: ['ignore', 'ignore', 'inherit'] });
      return () => program.kill();
    };
  }
};
