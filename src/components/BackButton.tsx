import { type Href, useRouter } from 'expo-router';

import { IconButton } from '@/components/IconButton';

type Props = {
  /** Where to go when the app was opened on this screen, so that there is nothing to go back to. */
  otherwise: Href;
};

/** Goes in the header of a screen that opened over another one. */
export function BackButton({ otherwise }: Props) {
  const goBack = useGoBack(otherwise);
  return <IconButton name="back" label="Back" onPress={goBack} />;
}

export function useGoBack(otherwise: Href): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(otherwise));
}
