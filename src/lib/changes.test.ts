import { act, renderHook } from '@testing-library/react-native';

import { changesIn, hasSome, linksIn } from './changes';
import { toSend, useDraft } from './useDraft';

const OPENED = { name: 'A', ids: ['1', '2'], on: false };

test('only what differs from how the form was opened is a change', () => {
  expect(changesIn(OPENED, { ...OPENED, ids: ['2', '1'] })).toEqual({});
  expect(changesIn(OPENED, { ...OPENED, ids: ['1'], on: true })).toEqual({ ids: ['1'], on: true });
  expect([hasSome({}), hasSome({ on: undefined })]).toEqual([false, true]);
});

test('only what was added or taken away is sent', () => {
  expect(linksIn(['a', 'b'], ['b', 'c'])).toEqual({ add: ['c'], remove: ['a'] });
});

test('what a try sent counts as changed, also when the old value is chosen again', () => {
  expect(changesIn(OPENED, OPENED, [{ on: true }])).toEqual({ on: false });
  expect(changesIn(OPENED, OPENED, [{ name: 'B' }, { on: true }])).toEqual({ name: 'A', on: false });
  // What the try did not send was not touched here, and someone else may have changed it.
  expect(changesIn(OPENED, { ...OPENED, name: 'C' }, [{ name: 'B' }])).toEqual({ name: 'C' });
});

test('what a try added is taken away again, and what it took away comes back', () => {
  const { changes, links } = toSend(OPENED, OPENED, [{ ids: ['1', '3'] }, { name: 'B' }]);
  expect(links('ids')).toEqual({ add: ['2'], remove: ['3'] });
  expect(changes).toEqual({ ids: ['1', '2'], name: 'A' });
});

test('of something new, only what an earlier try sent otherwise is corrected', () => {
  const now = { ...OPENED, name: 'C' };
  expect(toSend({ ...OPENED, name: '' }, now).corrected).toEqual({});
  expect(toSend({ ...OPENED, name: '' }, now, [OPENED]).corrected).toEqual({ name: 'C' });
});

describe('a form that stays open while someone else saves', () => {
  const draftOf = async () => (await renderHook(() => useDraft(() => ({ grade: '72', missing: '' })))).result;

  test('forgets a failed try once the page shows that it arrived', async () => {
    const form = await draftOf();
    await act(() => form.current.change({ grade: '65' }));
    await act(() => void form.current.send()); // no answer
    await act(() => form.current.follow({ grade: '65', missing: '' }));
    expect(form.current.edited).toBe(false);
    await act(() => form.current.follow({ grade: '80', missing: '' })); // a colleague
    expect([form.current.draft.grade, form.current.edited]).toEqual(['80', false]);
  });

  test('keeps a later try that has not arrived yet, and one that the page does not show', async () => {
    const form = await draftOf();
    await act(() => form.current.change({ grade: '65' }));
    await act(() => void form.current.send());
    await act(() => form.current.change({ grade: '60' }));
    await act(() => void form.current.send());
    await act(() => form.current.follow({ grade: '65', missing: '' }));
    await act(() => form.current.change({ grade: '65' }));
    expect(form.current.send().changes).toEqual({ grade: '65' }); // the 60 may still arrive
    await act(() => form.current.follow({ grade: '72', missing: '3' }));
    expect([form.current.draft, form.current.edited]).toEqual([{ grade: '65', missing: '3' }, true]);
  });
});
