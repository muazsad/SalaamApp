import { type Href, useRouter } from 'expo-router';

import { IconButton } from '@/components/IconButton';

type Props = { to: Href };

/** Goes in the header of a screen that opened over the list named in `to`. */
export function BackButton({ to }: Props) {
  return <IconButton name="back" label="Back" onPress={useGoBack(to)} />;
}

/** Closes what is open over a screen, also when the app was opened on something else. */
export function useGoBack(to: Href): () => void {
  const router = useRouter();
  return () => (router.canDismiss() ? router.dismissTo(to) : router.replace(to));
}
