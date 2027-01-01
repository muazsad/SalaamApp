import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useShapeSize } from '@/components/Thread';

/** Our own icons, drawn with the same round line as the thread, on 24 by 24 points. */
const PATHS = {
  tick: ['M4.5 13 L10 18.5 L20 6'],
  exclamation: ['M12 4 L12 14', 'M12 17.6 L12 20.6'],
  repeat: ['M7.2 6.6 A8 8 0 1 1 4 13', 'M7.8 2.2 L6.8 7.4 L12 8'],
  plus: ['M12 4.5 L12 19.5', 'M4.5 12 L19.5 12'],
  minus: ['M4.5 12 L19.5 12'],
  back: ['M15 4.5 L7.5 12 L15 19.5'],
  forward: ['M9 4.5 L16.5 12 L9 19.5'],
  close: ['M5.5 5.5 L18.5 18.5', 'M18.5 5.5 L5.5 18.5'],
  up: ['M5 15 L12 8 L19 15'],
  down: ['M5 9 L12 16 L19 9'],
} as const;

export type IconName = keyof typeof PATHS;
type Props = {
  name: IconName;
  color: string;
  /** In normal-size text. With large text it grows, like a bead. */
  size?: number;
  thickness?: number;
};

/** It is hidden from screen readers, so whatever holds it must carry the label. */
export function Icon({ name, color, size = 22, thickness = 2.6 }: Props) {
  const box = useShapeSize(size);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={box} height={box} viewBox="0 0 24 24">
        {PATHS[name].map((d) => (
          <Path key={d} d={d} stroke={color} strokeWidth={thickness} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}
