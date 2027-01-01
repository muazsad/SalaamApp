import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Below this width, measured in normal-size text, side by side controls no longer fit. */
const ROW_NEEDS = 340;

/** True when text is so large for the phone's width that controls should go under each other. */
export function useStacked(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale < ROW_NEEDS;
}

/** In normal-size text: room for the lower half of the record form and a few rows above it. */
const FIXED_PART_NEEDS = 600;

/** With large text or a very short screen everything scrolls together, so that nothing is squeezed. */
export function useOneScroll(): boolean {
  const { height, fontScale } = useWindowDimensions();
  const stacked = useStacked();
  return stacked || height / fontScale < FIXED_PART_NEEDS;
}

/** In normal-size text, without the phone's own bars: room for the heading of the record form as well. */
const HEADING_NEEDS = 620;

/** On a short screen the heading scrolls along, so that there is room to choose. The results and Save stay in view. */
export function useHeadingScrolls(): boolean {
  const { height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const oneScroll = useOneScroll();
  return oneScroll || (height - top - bottom) / fontScale < HEADING_NEEDS;
}
