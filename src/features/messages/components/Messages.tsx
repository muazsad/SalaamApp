import { type Href, usePathname, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { Question } from '@/components/Question';
import { useMe, useUserId } from '@/features/auth/hooks';

import { getPhone } from '../api';
import { useAddressChanged, useForgetWhoIsGone, useMessages, useTurnOnMessages } from '../hooks';
import { placeFor, whyMessages } from '../rules';
import { asked } from '../thisPhone';

/**
 * Stands beside every screen while someone is signed in. It keeps this phone on the server's list, asks
 * once whether messages may be shown, and opens the right screen when one is tapped.
 */
export function Messages() {
  useOpenTapped();
  useForgetWhoIsGone();
  const userId = useUserId().data ?? null;
  const me = useMe().data;
  const messages = useMessages();
  const turnOn = useTurnOnMessages();
  const [closed, setClosed] = useState(false);

  if (!userId || !me || closed || messages.data?.permission !== 'not_asked' || asked.read(userId)) return null;
  return (
    <Question
      isOffer
      title="Get messages from the school?"
      message={whyMessages(me)}
      yes="Turn on messages"
      no="Not now"
      onYes={() => {
        setClosed(true);
        turnOn.mutate();
      }}
      onNo={() => {
        asked.save(userId);
        setClosed(true);
      }}
    />
  );
}

function useOpenTapped() {
  const router = useRouter();
  const waiting = useRef<Href | null>(null);
  // A message can start the app. Then it has to wait until the app has gone to the person's own view,
  // or that would take its place.
  const isInView = !['/', '/sign-in'].includes(usePathname());
  const open = useEffectEvent(() => {
    if (!isInView || waiting.current === null) return;
    router.navigate(waiting.current);
    waiting.current = null;
  });
  useEffect(() => open(), [isInView]);

  const tapped = useEffectEvent((data: unknown) => {
    waiting.current = placeFor(data);
    open();
  });
  const addressChanged = useEffectEvent(useAddressChanged());
  useEffect(() => getPhone()?.follow({ tapped: (data) => tapped(data), addressChanged: () => addressChanged() }), []);
}
