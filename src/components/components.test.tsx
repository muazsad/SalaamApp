import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Platform, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from './AboveKeyboard';
import { AppText } from './AppText';
import { Beads } from './Beads';
import { Button } from './Button';
import { ErrorState } from './ErrorState';
import { Grid } from './Grid';
import { MonthSheet } from './MonthSheet';
import { Question } from './Question';
import { ResultPicker } from './ResultPicker';
import { Stepper } from './Stepper';
import { Sheet } from './Sheet';
import { mostInBar } from './TabbedView';
import { TextLink } from './TextLink';
import { Bead, OnThread } from './Thread';
import { TickTabs } from './TickTabs';
import { Tile } from './Tile';
import { useHeadingScrolls } from './useStacked';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => {
  const { default: mock } = jest.requireActual('react-native-safe-area-context/jest/mock');
  return { ...mock, useSafeAreaInsets: jest.fn(mock.useSafeAreaInsets) };
});

function setPhone(width: number, fontScale: number, height = 844) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height, scale: 3, fontScale });
}

beforeEach(() => setPhone(390, 1));

test('text follows the phone text size, with no upper limit', async () => {
  await render(<AppText>Hello</AppText>);
  const { allowFontScaling, maxFontSizeMultiplier } = screen.getByText('Hello').props;
  expect(allowFontScaling).not.toBe(false);
  expect(maxFontSizeMultiplier).toBeUndefined();
});

describe('a word that is too long for its line', () => {
  const size = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).fontSize;
  const broken = { nativeEvent: { lines: [{ text: 'Announcem', width: 270 }, { text: 'ents', width: 90 }] } };

  test('makes the text smaller until it fits, and no smaller than our smallest text', async () => {
    setPhone(320, 3);
    await render(<AppText variant="control">Announcements</AppText>);
    const before = size('Announcements');
    await fireEvent(screen.getByText('Announcements'), 'textLayout', broken);
    expect(size('Announcements') / before).toBeCloseTo((270 / 360) * 0.98);
    for (let n = 0; n < 5; n += 1) await fireEvent(screen.getByText('Announcements'), 'textLayout', broken);
    expect(size('Announcements') * 3).toBeCloseTo(13);
  });

  test('says nothing about the next words in the same place', async () => {
    setPhone(320, 3);
    const { rerender } = await render(<AppText>Announcements</AppText>);
    await fireEvent(screen.getByText('Announcements'), 'textLayout', broken);
    await rerender(<AppText>Congratulations</AppText>);
    expect(size('Congratulations')).toBe(16);
  });
});

test('a button can be pressed, unless it is disabled', async () => {
  const onPress = jest.fn();
  await render(
    <>
      <Button label="Save" onPress={onPress} />
      <Button label="Send" onPress={onPress} disabled />
    </>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
});

test('every result has a word, says which one is chosen, and is at least 72 points high', async () => {
  const onChange = jest.fn();
  await render(<ResultPicker value="mistakes" onChange={onChange} />);
  for (const name of ['Good', 'Mistakes', 'Fail']) {
    const button = screen.getByRole('radio', { name });
    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(72);
  }
  expect(screen.getByRole('radio', { name: 'Mistakes' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Good' })).not.toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: 'Fail' }));
  expect(onChange).toHaveBeenCalledWith('fail');
});

test.each([
  ['side by side at normal text size', 390, 1, 'row'],
  ['side by side on a small phone', 375, 1, 'row'],
  ['stacked at the largest text size', 390, 3.12, 'column'],
])('results are %s', async (_name, width, fontScale, direction) => {
  setPhone(width, fontScale);
  await render(<ResultPicker value={null} onChange={jest.fn()} />);
  const group = screen.getByLabelText('Result');
  expect(StyleSheet.flatten(group.props.style).flexDirection).toBe(direction);
});

test('a stepper says its value and shows "Not counted" instead of zero', async () => {
  const onChange = jest.fn();
  await render(
    <Stepper label="Mistakes" value={null} onChange={onChange} min={0} max={999} emptyText="Not counted" />,
  );
  expect(screen.getByLabelText('Mistakes, Not counted')).toBeOnTheScreen();
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByRole('button', { name: 'Mistakes, one less' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Mistakes, one more' }));
  expect(onChange).toHaveBeenCalledWith(1);
});

test('a tile says its full label and whether it is selected', async () => {
  await render(
    <Tile label="76" caption="6 lines" accessibilityLabel="Ayah 76, 6 lines" selected onPress={jest.fn()} />,
  );
  expect(screen.getByRole('button', { name: 'Ayah 76, 6 lines' })).toBeSelected();
});

test('an error can be retried', async () => {
  const onRetry = jest.fn();
  await render(<ErrorState message="Could not load." onRetry={onRetry} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test.each([360, 375, 390, 430])('tiles fill the width of the screen and are wide enough to tap, at %i', async (width) => {
  setPhone(width, 1);
  await render(
    <Grid cell={48} most={6} even>
      {[9, 13, 14, 15, 16, 17].map((lines) => (
        <Tile key={lines} label={String(lines)} accessibilityLabel={`${lines} lines`} selected={false} onPress={jest.fn()} />
      ))}
    </Grid>,
  );
  const share = StyleSheet.flatten(screen.getByRole('button', { name: '9 lines' }).parent?.props.style).width;
  const count = Math.round(100 / parseFloat(share));
  expect([3, 6]).toContain(count);
  expect((width - 20 * 2 + 8) / count - 8).toBeGreaterThanOrEqual(48);
});

test.each([
  [320, 3.571],
  [320, 2],
  [375, 3.571],
  [390, 3.12],
])('the bar at the bottom takes two lines at most, at %i wide and text %f times as large', (width, fontScale) => {
  const bead = Math.round(14 * (1 + (fontScale - 1) * 0.4)); // as in useShapeSize
  const most = Math.min(fontScale, mostInBar(width, bead));
  const tab = (word: number) => 8 + bead + 8 + word * most + 8;
  // How wide the words are in our font, at normal size.
  const [record, students, summary, manage, daily, progress, grades] = [53.2, 65.9, 71.4, 57.8, 91.7, 65.9, 52.4].map(tab);
  expect(Math.max(record + students, summary + manage)).toBeLessThanOrEqual(width);
  expect(Math.max(daily, progress + grades)).toBeLessThanOrEqual(width);
  expect(most).toBeGreaterThanOrEqual(1.4);
});

test.each([
  ['stay in view around it at normal text size', 1, false],
  ['scroll along with large text, which would leave no room for it', 3, true],
])('the title and the button of a sheet %s', async (_name, fontScale, scrolls) => {
  setPhone(390, fontScale);
  await render(
    <Sheet title="When did Abdurrahman arrive?" onClose={jest.fn()} footer={<Button label="Done" onPress={jest.fn()} />}>
      <AppText>What is asked</AppText>
    </Sheet>,
  );
  type Element = { type: string; parent: Element | null };
  const inScroller = (element: unknown): boolean => {
    const { type, parent } = element as Element;
    return /ScrollView/.test(type) || (parent !== null && inScroller(parent));
  };
  expect(inScroller(screen.getByText('What is asked'))).toBe(true);
  expect(inScroller(screen.getByRole('header'))).toBe(scrolls);
  expect(inScroller(screen.getByRole('button', { name: 'Done' }))).toBe(scrolls);
  expect(inScroller(screen.getByRole('button', { name: 'Close' }))).toBe(false);
});

describe('beads on a thread', () => {
  const ayahs = (chosen: number) =>
    Array.from({ length: 15 }, (_, n) => ({
      key: n,
      label: String(98 + n),
      below: `${n + 2} lines`,
      accessibilityLabel: `An-Nisa ${98 + n}, ${n + 2} lines`,
      selected: n < chosen,
      onPress: jest.fn(),
    }));

  test('say their full label and whether they are selected', async () => {
    const beads = ayahs(3);
    await render(<Beads beads={beads} run />);
    expect(screen.getByRole('button', { name: 'An-Nisa 100, 4 lines' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'An-Nisa 101, 5 lines' }));
    expect(beads[3].onPress).toHaveBeenCalledTimes(1);
  });

  test.each([
    [360, 1, 5],
    [390, 1, 5],
    [390, 2, 3],
    [390, 3.571, 2],
  ])('at %i wide and text %f times as large, %i fit on a line', async (width, fontScale, count) => {
    setPhone(width, fontScale);
    await render(<Beads beads={ayahs(3)} cell={46} />);
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'An-Nisa 98, 2 lines' }).props.style).width).toBe(`${Math.floor(10000 / count) / 100}%`);
  });
});

// Jest lays nothing out, and a browser does it in another way than a phone, so this looks for what went wrong there.
test('the thread down a list takes no room, or a phone makes every line as tall as the page', async () => {
  type Node = { props: { style?: object }; children: (Node | string)[] | null };
  const style = (node: Node) => StyleSheet.flatten(node.props.style) as Record<string, unknown>;
  const under = (node: Node): Node[] => [node, ...(node.children ?? []).filter((one) => typeof one !== 'string').flatMap(under)];
  for (const [first, last] of [[true, false], [false, false], [false, true], [true, true]]) {
    const { toJSON, unmount } = await render(
      <OnThread bead={<Bead size={32} />} first={first} last={last}>
        <Text>Juz 5</Text>
      </OnThread>,
    );
    const side = under((toJSON() as unknown as Node).children?.[0] as Node);
    expect(side.filter((node) => 'flexGrow' in style(node) || 'flex' in style(node))).toEqual([]);
    expect(side.filter((node) => style(node).position === 'absolute')).toHaveLength(first && last ? 0 : 1);
    await unmount();
  }
});

test('a title grows with the phone text size by as many points as the text does', async () => {
  const size = async (fontScale: number) => {
    setPhone(390, fontScale);
    await render(<AppText variant="title">Hello</AppText>);
    return StyleSheet.flatten(screen.getByText('Hello').props.style).fontSize * fontScale; // as the phone draws it
  };
  expect(await size(1)).toBe(42);
  expect(await size(3)).toBeCloseTo(42 + 16 * 2);
});

test('a short word to tap is still wide enough for a finger', async () => {
  await render(<TextLink label="More" onPress={jest.fn()} />);
  expect(StyleSheet.flatten(screen.getByRole('button', { name: 'More' }).props.style).minWidth).toBeGreaterThanOrEqual(48);
});

describe('the keyboard', () => {
  const { OS } = Platform;
  afterEach(() => {
    Platform.OS = OS;
  });

  /** A form that fills a phone 640 high, above the phone's own buttons, and a keyboard that starts at 380. */
  async function type() {
    const { toJSON } = await render(
      <AboveKeyboard>
        <Text>Name</Text>
      </AboveKeyboard>,
    );
    const padding = () => StyleSheet.flatten((toJSON() as unknown as { props: { style: { paddingBottom: number } } }).props.style)?.paddingBottom;
    await fireEvent(screen.getByText('Name').parent!, 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 24, width: 360, height: 568 } } });
    await act(async () => void DeviceEventEmitter.emit('keyboardDidShow', { endCoordinates: { screenX: 0, screenY: 380, width: 360, height: 212 } }));
    return padding;
  }

  test('does not cover a form on Android, where it is drawn over the app', async () => {
    Platform.OS = 'android';
    const padding = await type();
    expect(padding()).toBe(24 + 568 - 380);
    await act(async () => void DeviceEventEmitter.emit('keyboardDidHide', {}));
    expect(padding()).toBe(0);
  });
});

test("a question stays clear of the clock and the phone's own buttons", async () => {
  jest.mocked(useSafeAreaInsets).mockReturnValueOnce({ top: 24, bottom: 48, left: 0, right: 0 });
  const { toJSON } = await render(<Question title="Delete this?" yes="Delete" no="Keep it" onYes={() => {}} onNo={() => {}} />);
  expect(JSON.stringify(toJSON())).toContain('"paddingTop":56,"paddingBottom":80');
});

test.each([
  ['English', true],
  ['Geography', true], // a little smaller
  ['Communication', false],
])('school classes stand beside each other while their names fit: %s', async (name, beside) => {
  setPhone(360, 1);
  const { toJSON } = await render(<TickTabs tabs={['Math', 'Science', 'Art', name].map((one) => ({ key: one, name: one, done: false, selected: false, onPress: () => {} }))} />);
  expect(toJSON()).toMatchObject({ props: { style: beside ? { flexDirection: 'row' } : false } });
});

test.each([
  [844, false],
  [667, false],
  [640, true],
])("the record form's heading scrolls along on a phone %i high: %s", async (height, scrolls) => {
  setPhone(360, 1, height);
  jest.mocked(useSafeAreaInsets).mockReturnValueOnce({ top: 24, bottom: height === 640 ? 48 : 0, left: 0, right: 0 });
  const { result } = await renderHook(() => useHeadingScrolls());
  expect(result.current).toBe(scrolls);
});

test.each([
  [320, true],
  [360, true],
  [375, true],
  [390, false],
])('a calendar uses the whole width where its days would be too narrow for a finger, at %i', async (width, whole) => {
  setPhone(width, 1);
  const { toJSON } = await render(<MonthSheet title="Which day?" chosen={null} opensOn="2027-01-01" onChoose={() => {}} onClose={() => {}} />);
  expect(JSON.stringify(toJSON()).includes('"marginHorizontal":-20')).toBe(whole);
});

test('a sheet waits a moment before it opens the keyboard on Android, which would not come otherwise', async () => {
  const { OS } = Platform;
  Platform.OS = 'android';
  jest.useFakeTimers();
  const onShow = jest.fn();
  const { root } = await render(<Sheet title="Lines" onClose={() => {}} onShow={onShow}><Text>1</Text></Sheet>);
  await fireEvent(root!, 'show');
  expect(onShow).not.toHaveBeenCalled();
  jest.runAllTimers();
  expect(onShow).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
  Platform.OS = OS;
});
