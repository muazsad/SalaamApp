import { reloadAppAsync } from 'expo';
import { router } from 'expo-router';
import { Keyboard, StyleSheet, TextInput } from 'react-native';

import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

const BASE = process.env.EXPO_PUBLIC_SUPABASE_URL;
const ui = () => globalThis.nativeFabricUIManager;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function children(fiber) {
  const all = [];
  for (let one = fiber.child; one; one = one.sibling) all.push(one);
  return all;
}
const isHost = (fiber) => fiber.tag === 5 || fiber.tag === 26 || fiber.tag === 27;
const styleOf = (fiber) => StyleSheet.flatten(fiber.memoizedProps?.style) ?? {};

/** What is on top now: not the screens under it, nor hidden tabs. */
function visible(fiber, out = [], path = { scroll: null, press: null }) {
  if (fiber.tag === 22 && fiber.memoizedState !== null) return out;
  let next = path;
  if (isHost(fiber)) {
    const type = String(fiber.type);
    if (styleOf(fiber).display === 'none' || fiber.memoizedProps.activityState === 0) return out;
    const press = pressOf(fiber);
    const one = { fiber, type, ...path, isPress: press !== null };
    out.push(one);
    next = { scroll: /ScrollView$/.test(type) ? one : path.scroll, press: press ? one : path.press };
    if (/ScreenStack$/.test(type)) {
      // Only the last screen of a stack shows.
      const screens = [];
      const find = (f) => (isHost(f) && /Screen/.test(String(f.type)) ? screens.push(f) : children(f).forEach(find));
      children(fiber).forEach(find);
      if (screens.length > 0) visible(screens.at(-1), out, next);
      return out;
    }
  }
  for (const child of children(fiber)) visible(child, out, next);
  return out;
}
function top() {
  const ours = globalThis.__ours;
  let root = ours && (ours.__internalInstanceHandle ?? ours._internalInstanceHandle);
  if (!root) return [];
  while (root.return) root = root.return;
  const all = visible(root.stateNode.current);
  const modals = all.filter(({ type }) => /ModalHostView/.test(type));
  if (modals.length === 0) return all;
  return visible(modals.at(-1).fiber);
}
/** The Pressable that drew this host view, if it is the outermost one of it. */
function pressOf(fiber) {
  if (!fiber.memoizedProps.accessible && !fiber.memoizedProps.onClick) return null;
  for (let up = fiber.return, n = 0; up && n < 6; up = up.return, n += 1) {
    if (isHost(up)) return null;
    if (typeof up.memoizedProps?.onPress === 'function' && up.memoizedProps.accessibilityRole !== undefined) return up;
  }
  return null;
}
const textOf = (node) => (typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : node?.props ? textOf(node.props.children) : '');
function wordsIn(fiber) {
  if (isHost(fiber) && /Text$|Paragraph/.test(String(fiber.type))) return [textOf(fiber.memoizedProps.children)];
  return children(fiber).flatMap(wordsIn);
}
function frame(fiber) {
  let at = null;
  ui().measureInWindow(fiber.stateNode.node, (x, y, w, h) => (at = { x, y, w, h }));
  return at;
}
const labelOf = (fiber) => fiber.memoizedProps.accessibilityLabel ?? fiber.memoizedProps['aria-label'] ?? wordsIn(fiber).join(' ');

let reported = [];
const elementOf = (fiber) => fiber.stateNode.canonical.publicInstance;
function report() {
  const all = top();
  reported = all;
  const index = new Map(all.map((one, n) => [one, n]));
  const texts = [];
  const presses = [];
  const scrolls = [];
  const fields = [];
  const wide = [];
  for (const one of all) {
    const { fiber, type } = one;
    const at = frame(fiber);
    if (!at) continue;
    const common = { ...at, in: one.scroll ? index.get(one.scroll) : null, press: one.press ? index.get(one.press) : null };
    if (/(^|\.)RCTText$|^Paragraph$|RCTSelectableText/.test(type)) {
      const { numberOfLines, adjustsFontSizeToFit } = fiber.memoizedProps;
      let box = null;
      for (let up = fiber, n = 0; up && n < 6 && !box; up = up.return, n += 1) box = up.memoizedProps?.probe ?? null;
      texts.push({ text: textOf(fiber.memoizedProps.children), size: styleOf(fiber).fontSize, lines: box?.lines ?? null, numberOfLines, fits: adjustsFontSizeToFit, ...common });
    } else if (/TextInput/.test(type)) {
      fields.push({ focused: TextInput.State.currentlyFocusedInput() === elementOf(fiber), label: labelOf(fiber), value: fiber.memoizedProps.text ?? fiber.memoizedProps.value, multiline: fiber.memoizedProps.multiline, ...common });
    } else if (/ScrollView$/.test(type)) {
      const content = children(fiber).flatMap(function find(f) { return isHost(f) ? [f] : children(f).flatMap(find); }).map(frame);
      scrolls.push({ id: index.get(one), ...common, content: Math.max(0, ...content.filter(Boolean).map(({ h }) => h)) });
    }
    if (one.isPress) presses.push({ id: index.get(one), label: labelOf(fiber), disabled: Boolean(fiber.memoizedProps.accessibilityState?.disabled), ...common });
    wide.push({ type, ...common });
  }
  return { types: [...new Set(all.map(({ type }) => type))], keyboard: Keyboard.metrics() ?? null, texts, presses, scrolls, fields, right: Math.max(...wide.map(({ x, w }) => x + w)) };
}

function findPress(label) {
  const all = top().filter(({ isPress }) => isPress);
  const names = all.map(({ fiber }) => [fiber, labelOf(fiber), wordsIn(fiber).join(' ')]);
  const found = names.find(([, a, b]) => a === label || b === label) ?? names.find(([, a, b]) => a.startsWith(label) || b.startsWith(label)) ?? names.find(([, a, b]) => a.includes(label) || b.includes(label));
  if (!found) throw new Error(`No button "${label}". There are: ${names.map(([, a]) => a).join(' | ')}`);
  return found[0];
}
function findField(label) {
  const all = top().filter(({ type }) => /TextInput/.test(type));
  const found = all.find(({ fiber }) => labelOf(fiber) === label) ?? (label === undefined ? all[0] : undefined);
  if (!found) throw new Error(`No field "${label}". There are: ${all.map(({ fiber }) => labelOf(fiber)).join(' | ')}`);
  return found.fiber;
}
const up = (fiber, name) => {
  for (let one = fiber; one; one = one.return) if (typeof one.memoizedProps?.[name] === 'function') return one.memoizedProps[name];
  throw new Error(`No ${name}`);
};

const OPS = {
  signIn: async ({ email }) => {
    await supabase.auth.signOut({ scope: 'local' });
    const { error } = await supabase.auth.signInWithPassword({ email, password: 'made-up-for-tests' });
    if (error) throw error;
    localStorage.setItem('stand-in-phone', 'ExponentPushToken[stand-in-00000000]');
  },
  signOut: () => supabase.auth.signOut({ scope: 'local' }),
  store: ({ key, value }) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)),
  reload: () => void setTimeout(() => reloadAppAsync(), 50),
  clear: () => queryClient.clear(),
  reset: () => void queryClient.resetQueries(),
  refetch: () => void queryClient.refetchQueries(),
  go: ({ to }) => router.push(to),
  tab: ({ to }) => router.navigate(to),
  press: async ({ label }) => void (await pressOf(findPress(label)).memoizedProps.onPress({})),
  type: ({ label, text }) => void up(findField(label), 'onChangeText')(text),
  focus: ({ label }) => elementOf(findField(label)).focus(),
  blur: ({ label }) => elementOf(findField(label)).blur(),
  scroll: ({ which, y }) => {
    for (let one = reported[which].fiber; one; one = one.return) {
      if (typeof one.stateNode?.scrollTo === 'function') return void one.stateNode.scrollTo({ x: 0, y, animated: false });
    }
    throw new Error('Nothing to scroll.');
  },
  report,
  texts: () => top().filter(({ type }) => /(^|\.)RCTText$|^Paragraph$/.test(type)).map(({ fiber }) => textOf(fiber.memoizedProps.children)),
};

export async function start() {
  const errors = [];
  const before = globalThis.ErrorUtils?.getGlobalHandler?.();
  globalThis.ErrorUtils?.setGlobalHandler?.((error, fatal) => { errors.push(String(error?.stack ?? error)); before?.(error, fatal); });
  let first = true;
  for (;;) {
    try {
      const answer = await fetch(`${BASE}/__probe/next${first ? '?first=1' : ''}`);
      first = false;
      const { id, op, ...args } = await answer.json();
      if (!op) continue;
      let result;
      try {
        result = { ok: true, value: await OPS[op](args) };
      } catch (error) {
        result = { ok: false, error: String(error?.stack ?? error) };
      }
      await fetch(`${BASE}/__probe/done`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, ...result, errors: errors.splice(0) }) });
    } catch {
      await wait(300);
    }
  }
}
