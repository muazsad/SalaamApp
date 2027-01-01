import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { AppText } from './AppText';
import { Beads } from './Beads';
import { Button } from './Button';
import { ErrorState } from './ErrorState';
import { Grid } from './Grid';
import { ResultPicker } from './ResultPicker';
import { Stepper } from './Stepper';
import { Sheet } from './Sheet';
import { mostInBar } from './TabbedView';
import { TextLink } from './TextLink';
import { Tile } from './Tile';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

function setPhone(width: number, fontScale: number) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 3, fontScale });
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

  test('makes the text smaller until it fits, and no smaller than at the normal setting', async () => {
    setPhone(320, 3);
    await render(<AppText variant="control">Announcements</AppText>);
    const before = size('Announcements');
    await fireEvent(screen.getByText('Announcements'), 'textLayout', broken);
    expect(size('Announcements') / before).toBeCloseTo((270 / 360) * 0.98);
    for (let n = 0; n < 5; n += 1) await fireEvent(screen.getByText('Announcements'), 'textLayout', broken);
    expect(size('Announcements') * 3).toBeCloseTo(17);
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
