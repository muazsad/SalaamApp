// Scratch only. Runs the real app, with a helper beside it that the test computer talks to.
const roots = new Set();
globalThis.__roots = roots;
globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  isDisabled: false, supportsFiber: true, supportsFlight: false, renderers: new Map(),
  inject: () => 1, checkDCE() {}, setStrictMode() {},
  onCommitFiberRoot: (_id, root) => roots.add(root),
  onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {},
};
require('./probe').start();
require('expo-router/entry');
