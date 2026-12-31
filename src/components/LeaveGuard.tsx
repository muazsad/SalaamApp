import { usePreventRemove } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { Question } from '@/components/Question';

type Guard = {
  /** Goes on at once when nothing would be lost, and asks first when something would. */
  askFirst: (go: () => void) => void;
  /** Lets the screen close without asking, just after a save. */
  stop: () => void;
  /** The question, to be put at the end of the screen. */
  question: ReactNode;
};

type Props = {
  /** Whether something was entered that is not saved. */
  edited: boolean;
  /** While something is being saved, leaving waits for the answer. */
  saving: boolean;
  /** Such as "What you entered for Yusuf will be lost." */
  message: string;
  onLeave: () => void;
};

/** Asks before something that was entered is lost, however the person leaves. */
export function useLeaveGuard({ edited, saving, message, onLeave }: Props): Guard {
  const [leave, setLeave] = useState<(() => void) | null>(null); // what waits for an answer
  const stop = usePreventRemove(edited || saving, ({ repeat }) => !saving && setLeave(() => repeat));
  return {
    askFirst: (go) => (edited ? setLeave(() => go) : go()),
    stop,
    question: leave !== null && (
      <Question
        title="Leave without saving?"
        message={message}
        yes="Leave"
        no="Keep editing"
        onYes={() => {
          setLeave(null);
          onLeave();
          leave();
        }}
        onNo={() => setLeave(null)}
      />
    ),
  };
}
