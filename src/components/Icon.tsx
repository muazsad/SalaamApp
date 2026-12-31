import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, useWindowDimensions } from 'react-native';

const NAMES = {
  account: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  tick: { ios: 'checkmark', android: 'check', web: 'check' },
  exclamation: { ios: 'exclamationmark', android: 'priority_high', web: 'priority_high' },
  repeat: { ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  forward: { ios: 'chevron.right', android: 'arrow_forward', web: 'arrow_forward' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  up: { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' },
  down: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
} satisfies Record<string, SymbolViewProps['name']>;

type Props = { name: keyof typeof NAMES; color: string; size?: number };

/**
 * An icon that grows with the phone's text size. It is hidden from screen readers, so whatever
 * holds it must carry the label.
 */
export function Icon({ name, color, size = 24 }: Props) {
  const { fontScale } = useWindowDimensions();
  const box = size * fontScale;
  return (
    <SymbolView
      name={NAMES[name]}
      tintColor={color}
      // On iOS the symbol is a picture, so it is scaled here. Elsewhere it is drawn as text, which
      // the phone scales by itself. Scaling that one here as well would do it twice.
      size={Platform.OS === 'ios' ? box : size}
      style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
