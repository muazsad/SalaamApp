import { act, renderHook } from '@testing-library/react-native';

import { setClock } from './clock';
import { useToday } from './useToday';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('the day changes as soon as the server says so, and at midnight', async () => {
  jest.setSystemTime(new Date('2026-12-30T17:00:00Z')); // the phone is a day behind
  const { result } = await renderHook(() => useToday('America/New_York'));
  expect(result.current).toBe('2026-12-30');
  await act(async () => setClock('2027-01-01T04:59:30Z', 0)); // half a minute before midnight
  expect(result.current).toBe('2026-12-31');
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(result.current).toBe('2027-01-01');
});
