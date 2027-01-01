import { changesIn, hasSome, linksIn } from './changes';
import { toSend } from './useDraft';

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
