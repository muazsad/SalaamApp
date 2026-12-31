// Goes through the screens the way a teacher does, and counts the taps.

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';
import { getNetworkStateAsync } from 'expo-network';

import * as auth from '@/features/auth/api';
import { queryClient } from '@/lib/query';

jest.mock('@/features/auth/api');
jest.mock('expo-network', () => ({ getNetworkStateAsync: jest.fn() }));

const online = (isConnected: boolean) => jest.mocked(getNetworkStateAsync).mockResolvedValue({ isConnected });
let taps = 0;

// The made-up class lives as long as this file, so every test records a different student.

/** What a teacher can see and touch: the screen in front, not the list behind it. */
const find = (name: string | RegExp, role = 'button') => waitFor(() => screen.getAllByRole(role, { name }).at(-1)!);
async function tap(name: string | RegExp, role = 'button') {
  const target = await find(name, role);
  await fireEvent.press(target);
  taps += 1;
}
const heading = (name: string) => find(name, 'header');

beforeEach(async () => {
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  jest.mocked(auth.onUserChange).mockReturnValue(() => {});
  jest.mocked(auth.getUserId).mockResolvedValue('teacher');
  jest.mocked(auth.getMe).mockResolvedValue({ fullName: 'Maryam Example', email: null, staffName: 'Ustadha Maryam', isAdmin: false, isParent: false });
  online(true);
  queryClient.clear();
  await renderRouter('./src/app', { initialUrl: '/' });
  await heading('Practice class');
  taps = 0;
});

test('a normal sabaq takes four taps, and a whole student eight', async () => {
  await tap(/^Yusuf Ahmed/);
  await tap(/^An-Nisa 49, \d+ lines$/);
  await tap('Good', 'radio');
  await tap('Save');
  await find('Sabaq, recorded', 'tab');
  expect(taps).toBe(4);

  await tap('Good', 'radio');
  await tap('Save');
  await find('Para, recorded', 'tab');
  expect(taps).toBe(6);

  await tap('Mistakes', 'radio');
  await tap('Save');
  await heading('Zaynab Saeed'); // the next student who still needs a lesson
  expect(taps).toBe(8);
});

test('a save that fails keeps everything, and Retry sends it', async () => {
  await tap(/^Aisha Rahman/);
  await tap(/^An-Nisa 41, \d+ lines$/);
  await tap(/^Details/);
  await tap('Mistakes (parents never see this), one more');
  await tap('Mistakes', 'radio');
  online(false);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  expect(screen.getByText('An-Nisa 39 to 41')).toBeOnTheScreen();
  expect(screen.getByText('Details: 1 counted')).toBeOnTheScreen();
  online(true);
  await tap('Retry');
  await find('Sabaq, recorded', 'tab');
});

test('"Not saved" does not follow the teacher to another part', async () => {
  await tap(/^Fatima Noor/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  online(false);
  await tap('Save');
  await waitFor(() => screen.getByText('Not saved. Check the connection and try again.'));
  online(true);
  await tap('Dhor 1', 'tab');
  await tap('Leave');
  await find('1st quarter');
  expect(screen.queryByText('Not saved. Check the connection and try again.')).toBeNull();
});

test('leaving with something unsaved asks first', async () => {
  await tap(/^Hafsa Ali/);
  await tap('Good', 'radio');
  await tap('Para', 'tab');
  await tap('Keep editing');
  expect(await find('Good', 'radio')).toBeChecked();
  await tap('Back to the practice class');
  await tap('Leave');
  await heading('Practice class');
});

test('an absent student cannot be opened', async () => {
  expect(await waitFor(() => screen.getByLabelText('Ibrahim Saleh, Absent. Parents told'))).toBeDisabled();
});

test('a deleted record is not recorded any more, and its portion is next again', async () => {
  await tap(/^Musa Farooq/);
  await tap('Para', 'tab');
  await tap('Good', 'radio');
  await tap('Save');
  await tap('Para, recorded', 'tab');
  await tap('Delete this record');
  await tap('Delete');
  await waitFor(() => screen.getByText('Deleted: Musa Farooq, Para'));
  await find('Para', 'tab');
  await find('Choose a result');
});
