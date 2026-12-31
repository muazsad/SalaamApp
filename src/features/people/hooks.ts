import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import * as api from './api';
import { isChanged } from './form';

const EVERYONE = ['everyone'] as const;

export const useEveryone = () => useQuery({ queryKey: EVERYONE, queryFn: api.getEveryone });

/**
 * Saves something about the school. Nearly every screen shows a name, a class or a setting, so all of
 * them load again. It waits for the open ones, so that no screen shows what was there before.
 */
export function useSave<Input extends unknown[], Output>(save: (...input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => save(...input),
    onSuccess: () => client.invalidateQueries(),
    onError: () => void client.invalidateQueries(), // part of it may have been saved
  });
}

export function useRefreshEveryone() {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await client.refetchQueries({ queryKey: EVERYONE });
    setRefreshing(false);
  };
  return { refreshing, onRefresh: () => void refresh() };
}

/** For something that is taken away. It does not wait: the screen about it has to close first. */
export function useRemove<Input extends unknown[], Output>(remove: (...input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => remove(...input),
    onSettled: () => void client.invalidateQueries(),
  });
}

/** What was entered in a form, next to how the form was opened. */
export function useDraft<Draft extends object>(start: () => Draft, onEdited?: (edited: boolean) => void) {
  const [opened, setOpened] = useState(start);
  const [draft, setDraft] = useState(opened);
  return {
    opened,
    draft,
    edited: isChanged(opened, draft),
    change: (changes: Partial<Draft>) => {
      const changed = { ...draft, ...changes };
      setDraft(changed);
      onEdited?.(isChanged(opened, changed));
    },
    /** After a save, for a form that stays open: what it holds now is what was saved. */
    saved: (now: Draft) => {
      setOpened(now);
      setDraft(now);
    },
  };
}
