import { useWindowDimensions } from 'react-native';

/** Below this width, measured in normal-size text, side by side controls no longer fit. */
const ROW_NEEDS = 340;

/** True when text is so large for the phone's width that controls should go under each other. */
export function useStacked(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale < ROW_NEEDS;
}
