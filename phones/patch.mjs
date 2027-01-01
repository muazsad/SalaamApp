// Scratch only: puts the helper into the app before it is built.
import { readFileSync, writeFileSync } from 'node:fs';
const change = (file, ...pairs) => {
  let text = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error(`${file}: not found: ${from}`);
    text = text.replace(from, () => to);
  }
  writeFileSync(file, text);
};
change('package.json', ['"main": "expo-router/entry"', '"main": "phones/entry.js"']);
const appText = readFileSync('src/components/AppText.tsx', 'utf8');
writeFileSync('src/components/AppText.tsx', `${appText.replace('<Text', '<ProbedText')}
function ProbedText({ onTextLayout, ...rest }: TextProps) {
  const [probe] = (require('react') as typeof import('react')).useState<{ lines?: unknown }>(() => ({}));
  return (
    <Text
      {...rest}
      {...({ probe } as object)}
      onTextLayout={(event) => {
        probe.lines = event.nativeEvent.lines.map(({ text, width, x, height }) => ({ text, width, x, height }));
        onTextLayout?.(event);
      }}
    />
  );
}
`);
// A view of our own, from which the helper finds the whole tree.
change('src/app/_layout.tsx', ['<StatusBar style="dark" />', `<StatusBar style="dark" />\n      <View collapsable={false} ref={(view) => { (globalThis as { __ours?: unknown }).__ours = view; }} />`], ["import { useEffect } from 'react';", "import { useEffect } from 'react';\nimport { View } from 'react-native';"]);

// A narrower phone than any simulator has: the app is drawn in a part of the screen, and told that this is all there is.
const [width, height] = (process.env.EXPO_PUBLIC_FRAME ?? '').split('x').map(Number);
if (height) {
  change('phones/entry.js', ["require('./probe').start();", `const RN = require('react-native');
const size = RN.useWindowDimensions;
Object.defineProperty(RN, 'useWindowDimensions', { configurable: true, get: () => () => ({ ...size(), width: ${width}, height: ${height} }) });
require('./probe').start();`]);
  const frame = `{ flex: 0, width: ${width}, height: ${height} }`;
  change('src/app/_layout.tsx', ['<AppStack />', `<View style={${frame}}><AppStack /></View>`]);
  change('src/components/Sheet.tsx', ['<SafeAreaProvider>', `<SafeAreaProvider style={${frame}}>`]);
  const question = readFileSync('src/components/Question.tsx', 'utf8');
  writeFileSync('src/components/Question.tsx', question.replace('<Modal transparent', '<Modal transparent').replace(/<View style=\{(\[?styles\.shade[^\n]*?)\}>/, (_all, style) => `<View style={[${style}, ${frame}]}>`));
}
