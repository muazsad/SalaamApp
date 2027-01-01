// Asking for messages, the account screen, signing out, and opening the right day, in the real routes
// with the server and the phone made up.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import '../../../jest.app';
import { Linking } from 'react-native';

import * as reports from '@/features/absences/api';
import * as announcements from '@/features/announcements/api';
import * as auth from '@/features/auth/api';
import { type Me, SessionEnded } from '@/features/auth/rules';
import * as children from '@/features/children/api';
import * as lessons from '@/features/recitations/api';
import * as students from '@/features/students/api';
import * as summary from '@/features/summary/api';
import { queryClient } from '@/lib/query';
import { Refused } from '@/lib/supabase';

import * as api from './api';
import type { Permission, Phone } from './phone';

jest.mock('@/features/absences/api');
jest.mock('@/features/announcements/api');
jest.mock('@/features/auth/api');
jest.mock('@/features/children/api');
jest.mock('@/features/grades/api');
jest.mock('@/features/recitations/api');
jest.mock('@/features/students/api');
jest.mock('@/features/summary/api');
jest.mock('@/features/warnings/api');
jest.mock('./api');

const YUSUF = '00000000-0000-4000-8000-000000000301';
const SAFIYA = '00000000-0000-4000-8000-000000000312';
const ADDRESS = 'ExponentPushToken[test]';
const PARENT: Me = { fullName: 'Amina Example', email: 'parent01@example.com', staffName: null, isAdmin: false, isParent: true };
const ADMIN: Me = { fullName: 'Salma Example', email: 'admin@example.com', staffName: 'Ustadha Salma', isAdmin: true, isParent: false };
const TEACHER: Me = { ...ADMIN, isAdmin: false };

let permission: Permission;
let afterAsking: Permission;
let onServer: string[];
let tap: (data: unknown) => void;
let addressChanged: () => void;
let tellApp: (userId: string | null) => void;
const phone: Phone = {
  isStandIn: false,
  permission: jest.fn(async () => permission),
  ask: jest.fn(async () => (permission = afterAsking)),
  address: jest.fn(async () => ADDRESS),
  clearShown: jest.fn(async () => {}),
  forget: jest.fn(async () => {}),
  follow: jest.fn((on) => {
    tap = on.tapped;
    addressChanged = on.addressChanged;
    return () => {};
  }),
};

const press = async (name: string) => fireEvent.press(await waitFor(() => screen.getAllByRole('button', { name }).at(-1)!));
const sees = async (text: string | RegExp) => expect(await screen.findByText(text)).toBeOnTheScreen();
const lands = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const QUESTION = 'Get messages from the school?';
/** An answer that comes when the test says so. */
function later() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve: () => resolve() };
}

async function open(me: Me, address = '/') {
  jest.mocked(auth.getMe).mockResolvedValue(me);
  await renderRouter('./src/app', { initialUrl: address });
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-01-07T18:00:00Z'), advanceTimers: true });
  jest.clearAllMocks();
  queryClient.clear();
  for (const key of ['phone-saved', 'asked-about-messages-user-1', 'last-view']) localStorage.removeItem(key);
  permission = 'not_asked';
  afterAsking = 'on';
  onServer = [];
  jest.mocked(api.getPhone).mockReturnValue(phone);
  jest.mocked(api.savePhone).mockImplementation(async (address) => void (onServer = [address]));
  jest.mocked(api.deletePhone).mockImplementation(async () => void (onServer = []));
  jest.mocked(auth.isConnectedToDatabase).mockReturnValue(true);
  tellApp = () => {};
  jest.mocked(auth.onUserChange).mockImplementation((callback) => {
    tellApp = callback;
    return () => {};
  });
  jest.mocked(auth.signOut).mockImplementation(async () => tellApp(null));
  jest.mocked(auth.getUserId).mockResolvedValue('user-1');
  jest.mocked(students.getSchool).mockResolvedValue({ time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], study_days_per_year: 200, classes: [{ id: 'class-1', name: 'Class 1' }] });
  jest.mocked(students.getStudents).mockResolvedValue([]);
  jest.mocked(lessons.getClassDay).mockResolvedValue([]);
  const child = { left_on: null, latest: '2027-01-07' };
  jest.mocked(children.getParentHome).mockResolvedValue({
    time_zone: 'America/New_York',
    school_days: [1, 2, 3, 4, 6],
    children: [{ ...child, id: SAFIYA, full_name: 'Safiya Example' }, { ...child, id: YUSUF, full_name: 'Yusuf Example' }],
  });
  jest.mocked(children.getWeek).mockResolvedValue({ lessons: [], attendance: [] });
  jest.mocked(children.getNext).mockResolvedValue([]);
  jest.mocked(announcements.getAnnouncements).mockResolvedValue([]);
});
afterEach(() => jest.useRealTimers());

test('a parent is asked once after signing in, and saying yes puts the phone on the list', async () => {
  await open(PARENT);
  await sees(QUESTION);
  await sees("The app can tell you when your child is absent, what the school decides about an absence you report and when there is an announcement, and send you each day's record.");
  expect(phone.ask).not.toHaveBeenCalled(); // the phone's own question comes after ours
  await press('Turn on messages');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  expect(screen.queryByText(QUESTION)).toBeNull();
  await press('Account');
  await sees('Messages are on for this phone.');
  jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await press("Open the phone's settings");
  expect(Linking.openSettings).toHaveBeenCalled();
});

test('saying "not now" is remembered, the app works, and the account screen offers it again', async () => {
  await open(PARENT);
  await press('Not now');
  expect(phone.ask).not.toHaveBeenCalled();
  await screen.unmount();
  await open(PARENT);
  await sees('Safiya Example');
  expect(screen.queryByText(QUESTION)).toBeNull();
  await press('Account');
  await sees('Messages are off.');
  await press('Turn on messages');
  await sees('Messages are on for this phone.');
  expect(onServer).toEqual([ADDRESS]);
});

test('when the phone’s own question is refused, the account screen leads to the settings, and coming back turns it on', async () => {
  afterAsking = 'refused';
  await open(PARENT, '/account');
  await press('Turn on messages');
  await sees("Messages are off. You can turn them on in the phone's settings.");
  expect(onServer).toEqual([]);
  permission = 'on';
  await act(() => queryClient.refetchQueries()); // what opening the app again does
  await sees('Messages are on for this phone.');
});

test('messages that are turned off in the settings take the phone off the list', async () => {
  permission = 'on';
  await open(PARENT, '/account');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  permission = 'refused';
  await act(() => queryClient.refetchQueries());
  await waitFor(() => expect(onServer).toEqual([]));
});

test('an admin is asked in their own words, and a teacher is not asked at all', async () => {
  await open(ADMIN);
  await sees(/tell you when a parent reports an absence, and when a student is marked absent/);
  await screen.unmount();
  queryClient.clear();
  await open(TEACHER, '/account');
  await sees('Messages go to parents and admins, so you do not get any.');
  expect(screen.queryByText(QUESTION)).toBeNull();
  expect(phone.permission).toHaveBeenCalledTimes(1);
});

test('an app that cannot get messages says so, and asks nothing', async () => {
  jest.mocked(api.getPhone).mockReturnValue(null);
  await open(PARENT, '/account');
  await sees('Messages are off. This version of the app cannot get them.');
  expect(screen.queryByText(QUESTION)).toBeNull();
});

test('without a connection the account screen says that it could not check, and tries again', async () => {
  permission = 'on';
  jest.mocked(api.savePhone).mockRejectedValueOnce(new Error('no connection')).mockRejectedValueOnce(new Error('no connection'));
  await open(PARENT, '/account');
  expect(await screen.findByText(/Could not check whether messages are on/, undefined, { timeout: 4000 })).toBeOnTheScreen();
  await press('Try again');
  await sees('Messages are on for this phone.');
});

test('signing out takes the phone off the list first, and works without a connection too', async () => {
  permission = 'on';
  await open(PARENT, '/account');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  await press('Sign out');
  await lands('/sign-in');
  expect(onServer).toEqual([]);
  expect(jest.mocked(api.deletePhone).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(auth.signOut).mock.invocationCallOrder[0]);
  await screen.unmount();

  queryClient.clear();
  await open(PARENT, '/account');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  jest.mocked(api.deletePhone).mockRejectedValueOnce(new Error('no connection'));
  await press('Sign out');
  await lands('/sign-in');
});

describe('a phone that the last person signed out on without a connection', () => {
  // As on the real server: a phone moves to whoever saves it, and only its owner can take it off the list.
  const PARENT_ID = 'user-1';
  const NEXT_ID = 'user-2';
  let owner: string | null;

  beforeEach(async () => {
    let signedIn = PARENT_ID;
    owner = null;
    jest.mocked(auth.getUserId).mockImplementation(async () => signedIn);
    jest.mocked(api.savePhone).mockImplementation(async () => void (owner = signedIn));
    jest.mocked(api.deletePhone).mockImplementation(async () => void (owner = owner === signedIn ? null : owner));
    permission = 'on';
    await open(PARENT, '/account');
    await waitFor(() => expect(owner).toBe(PARENT_ID));
    jest.mocked(api.deletePhone).mockRejectedValueOnce(new Error('no connection'));
    await press('Sign out');
    await lands('/sign-in');
    await screen.unmount();
    expect(owner).toBe(PARENT_ID);
    queryClient.clear();
    signedIn = NEXT_ID;
  });

  test.each([
    ['a teacher, who gets no messages', TEACHER],
    ['someone without a view', { ...TEACHER, staffName: null }],
  ])('is nobody’s once %s signs in', async (_who, me) => {
    await open(me);
    await waitFor(() => expect(owner).toBeNull());
    expect(localStorage.getItem('phone-saved')).toBeNull();
  });

  test('is nobody’s once another parent signs in with messages off', async () => {
    permission = 'refused';
    await open(PARENT);
    await waitFor(() => expect(owner).toBeNull());
  });

  test('goes to another parent who signs in with messages on', async () => {
    await open(PARENT);
    await waitFor(() => expect(owner).toBe(NEXT_ID));
  });
});

describe('nothing stays on the phone', () => {
  const left = () => ['phone-saved', 'asked-about-messages-user-1'].map((key) => localStorage.getItem(key));
  const sure = async () => {
    await press('Delete my account');
    await press('Delete my account'); // and once more in the question
  };
  beforeEach(async () => {
    await open(PARENT, '/account');
    await press('Turn on messages');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    expect(left()).toEqual([ADDRESS, 'yes']);
    jest.mocked(api.deletePhone).mockClear();
  });

  test('of someone who deletes their account', async () => {
    await sure();
    await lands('/sign-in');
    expect(left()).toEqual([null, null]);
    expect(phone.forget).toHaveBeenCalledTimes(1);
    expect(api.deletePhone).not.toHaveBeenCalled(); // the server did that, and there is no account left to ask with
  });

  test('also when the phone itself cannot do its part', async () => {
    jest.mocked(phone.forget).mockRejectedValueOnce(new Error('no connection'));
    await sure();
    await lands('/sign-in');
    expect(left()).toEqual([null, null]);
  });

  test('but all of it while the account is still there', async () => {
    jest.mocked(auth.deleteMyAccount).mockRejectedValueOnce(new Refused('last_admin'));
    await sure();
    await sees(/You are the only admin/);
    expect(left()).toEqual([ADDRESS, 'yes']);
    expect(phone.forget).not.toHaveBeenCalled();
  });

  test.each([
    ['whose answer got lost when they deleted their account', async () => {
      jest.mocked(auth.deleteMyAccount).mockRejectedValueOnce(new Error('no connection'));
      await sure();
      await waitFor(() => expect(auth.deleteMyAccount).toHaveBeenCalled());
    }],
    ['whom an admin removed', async () => {}],
  ])('of someone %s, once the app finds out', async (_, goes) => {
    await goes();
    jest.mocked(auth.getMe).mockResolvedValue(null);
    await act(() => queryClient.refetchQueries({ queryKey: ['me'] }));
    await sees('There is nothing here for you yet');
    expect(left()).toEqual([null, null]);
    expect(phone.forget).toHaveBeenCalledTimes(1);
  });

  test('of someone whose session the server has ended, who then has to sign in', async () => {
    jest.mocked(auth.getMe).mockRejectedValue(new SessionEnded());
    await act(() => queryClient.refetchQueries({ queryKey: ['me'] }));
    await lands('/sign-in');
    expect(left()).toEqual([null, null]);
    expect(phone.forget).toHaveBeenCalledTimes(1);
  });

  test('and whoever signs in next gets their messages, also while the server still answers the sign-out', async () => {
    const signOut = jest.mocked(auth.signOut).getMockImplementation()!;
    const { promise, resolve } = later();
    jest.mocked(auth.signOut).mockImplementationOnce(async () => (await signOut(), await promise)); // the phone forgets first
    jest.mocked(auth.getMe).mockRejectedValue(new SessionEnded());
    await act(async () => void queryClient.refetchQueries({ queryKey: ['me'] }));
    await lands('/sign-in');
    await screen.unmount();
    queryClient.clear();
    jest.mocked(api.savePhone).mockClear();
    await open(PARENT, '/account');
    await waitFor(() => expect(api.savePhone).toHaveBeenCalledWith(ADDRESS));
    await act(async () => resolve());
  });

  test('not even when the app was just looking at the phone', async () => {
    let answer: (address: string) => void = () => {};
    jest.mocked(phone.address).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    jest.mocked(api.savePhone).mockClear();
    await act(async () => addressChanged());
    await sure();
    await lands('/sign-in');
    await act(async () => answer(ADDRESS));
    expect(left()).toEqual([null, null]);
    expect(api.savePhone).not.toHaveBeenCalled();
  });

  test('nor when the phone had just got a new address, and the old one was on its way off the list', async () => {
    let answer: () => void = () => {};
    jest.mocked(api.deletePhone).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    jest.mocked(phone.address).mockResolvedValueOnce('ExponentPushToken[new]');
    jest.mocked(api.savePhone).mockClear();
    await act(async () => addressChanged());
    await waitFor(() => expect(api.deletePhone).toHaveBeenCalledWith(ADDRESS));
    await sure();
    await lands('/sign-in');
    await act(async () => answer());
    expect(left()).toEqual([null, null]);
    expect(api.savePhone).not.toHaveBeenCalledWith('ExponentPushToken[new]');
  });

  test('nor when the app looks at the phone again before they are signed out', async () => {
    const signOut = jest.mocked(auth.signOut).getMockImplementation()!;
    const { promise, resolve } = later();
    jest.mocked(auth.signOut).mockImplementationOnce(async () => (await promise, signOut()));
    jest.mocked(api.savePhone).mockClear();
    await sure();
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    await act(async () => addressChanged());
    await act(async () => resolve());
    await lands('/sign-in');
    expect(left()).toEqual([null, null]);
    expect(api.savePhone).not.toHaveBeenCalled();
  });
});

test('someone who deletes their account while the phone asks for its first address leaves nothing on it', async () => {
  let answer: (address: string) => void = () => {};
  jest.mocked(phone.address).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  permission = 'on';
  await open(PARENT, '/account');
  await waitFor(() => expect(phone.address).toHaveBeenCalled());
  await press('Delete my account');
  await press('Delete my account');
  await lands('/sign-in');
  await act(async () => answer(ADDRESS));
  expect(localStorage.getItem('phone-saved')).toBeNull();
  expect(api.savePhone).not.toHaveBeenCalled();
});

describe('signing out while a request about the phone is on its way', () => {
  beforeEach(() => void (permission = 'on'));

  test('waits until the phone is on the list, and then takes it off', async () => {
    const { promise, resolve } = later();
    jest.mocked(api.savePhone).mockImplementationOnce(async (address) => (await promise, void (onServer = [address])));
    await open(PARENT, '/account');
    await waitFor(() => expect(api.savePhone).toHaveBeenCalled());
    await press('Sign out');
    expect(api.deletePhone).not.toHaveBeenCalled();
    await act(async () => resolve());
    await lands('/sign-in');
    expect(onServer).toEqual([]);
    expect(localStorage.getItem('phone-saved')).toBeNull();
  });

  test('does not wait for long, and then leaves the phone for the next person to take off', async () => {
    const { promise, resolve } = later();
    jest.mocked(api.savePhone).mockImplementationOnce(() => promise);
    await open(PARENT, '/account');
    await waitFor(() => expect(api.savePhone).toHaveBeenCalled());
    await press('Sign out');
    await act(() => jest.advanceTimersByTimeAsync(3100));
    await lands('/sign-in');
    expect(api.deletePhone).toHaveBeenCalledWith(ADDRESS);
    expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
    await act(async () => resolve());
  });

  test('a look at the phone that begins meanwhile does not put it back', async () => {
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    jest.mocked(api.savePhone).mockClear();
    const { promise, resolve } = later();
    jest.mocked(api.deletePhone).mockImplementationOnce(async () => (await promise, void (onServer = [])));
    await press('Sign out');
    await waitFor(() => expect(api.deletePhone).toHaveBeenCalled());
    await act(async () => addressChanged());
    await act(async () => resolve());
    await lands('/sign-in');
    expect(api.savePhone).not.toHaveBeenCalled();
    expect(onServer).toEqual([]);
  });

  test('is over when the session ends by itself, and the next person keeps their phone and stays signed in', async () => {
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    const { promise, resolve } = later();
    jest.mocked(api.savePhone).mockImplementationOnce(() => promise);
    await act(async () => addressChanged());
    await press('Sign out');
    await act(async () => tellApp(null));
    await lands('/sign-in');
    onServer = [];
    await act(async () => tellApp('user-2'));
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    await act(async () => resolve());
    await act(() => jest.advanceTimersByTimeAsync(3100));
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(onServer).toEqual([ADDRESS]);
    expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
  });

  test('a deleted account that is still signing out does not sign out the next person', async () => {
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    const { promise, resolve } = later();
    jest.mocked(auth.deleteMyAccount).mockImplementationOnce(() => promise);
    await press('Delete my account');
    await press('Delete my account');
    await press('Sign out'); // while it works
    await lands('/sign-in');
    await act(async () => tellApp('user-2'));
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    await act(async () => resolve());
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
  });

  test('hearing late that the session had ended does not sign out the next person', async () => {
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    const { promise, resolve } = later();
    jest.mocked(auth.getMe).mockImplementationOnce(async () => (await promise, Promise.reject(new SessionEnded())));
    await act(async () => void queryClient.refetchQueries({ queryKey: ['me'] }));
    await press('Sign out');
    await lands('/sign-in');
    await act(async () => tellApp('user-2'));
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    await act(async () => resolve());
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
  });

  test('an answer that comes when the next person is there leaves their phone alone', async () => {
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    const { promise, resolve } = later();
    jest.mocked(api.deletePhone).mockImplementationOnce(() => promise); // messages were turned off in the settings
    permission = 'refused';
    await act(async () => addressChanged());
    await waitFor(() => expect(api.deletePhone).toHaveBeenCalledTimes(1));
    await press('Sign out');
    await lands('/sign-in');
    await screen.unmount();
    queryClient.clear();
    permission = 'on';
    await open(PARENT, '/account');
    await waitFor(() => expect(onServer).toEqual([ADDRESS]));
    await act(async () => resolve());
    expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
  });
});

test('signing out takes the messages that were shown off the phone, also without a connection', async () => {
  permission = 'on';
  await open(PARENT, '/account');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  jest.mocked(api.deletePhone).mockRejectedValueOnce(new Error('no connection'));
  await press('Sign out');
  await lands('/sign-in');
  expect(phone.clearShown).toHaveBeenCalledTimes(1);
  expect(phone.forget).not.toHaveBeenCalled(); // the next person on this phone needs it
});

test('a phone is taken off the list when signing out, also when the answer to putting it there got lost', async () => {
  permission = 'on';
  jest.mocked(api.savePhone).mockImplementation(async (address) => {
    onServer = [address];
    throw new Error('no connection');
  });
  await open(PARENT, '/account');
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  await press('Sign out');
  await lands('/sign-in');
  expect(onServer).toEqual([]);
});

test('a new address from the phone goes to the server, and the old one leaves it', async () => {
  permission = 'on';
  await open(PARENT);
  await waitFor(() => expect(onServer).toEqual([ADDRESS]));
  jest.mocked(phone.address).mockResolvedValue('ExponentPushToken[new]');
  // As on the real server, which can have more than one phone of a person.
  jest.mocked(api.savePhone).mockImplementation(async (address) => void (onServer = [...onServer.filter((one) => one !== address), address]));
  jest.mocked(api.deletePhone).mockImplementation(async (address) => void (onServer = onServer.filter((one) => one !== address)));
  await act(async () => addressChanged());
  await waitFor(() => expect(onServer).toEqual(['ExponentPushToken[new]']));
  jest.mocked(phone.address).mockResolvedValue(ADDRESS);
});

describe('tapping a message', () => {
  beforeEach(() => void (permission = 'on'));

  test('opens that child on that day, again for the next message, and the parent can move on', async () => {
    await open(PARENT);
    await sees('Safiya Example');
    await act(async () => tap({ open: 'day', message: 1, child: YUSUF, day: '2026-12-29' }));
    await sees('Yusuf Example');
    await sees('Tuesday 29 December 2026');
    expect(jest.mocked(children.getWeek)).toHaveBeenLastCalledWith(YUSUF, '2026-12-28', '2027-01-03');

    await press('Back to the latest day');
    await sees('Thursday 7 January');
    await act(async () => tap({ open: 'day', message: 2, child: YUSUF, day: '2026-12-29' }));
    await sees('Tuesday 29 December 2026');

    await press('Yusuf Example, choose another child');
    await press('Safiya Example');
    await sees('Thursday 7 January');
  });

  test('opens it when the message starts the app, and from another screen', async () => {
    jest.mocked(phone.follow).mockImplementationOnce((on) => {
      on.tapped({ open: 'day', message: 3, child: YUSUF, day: '2026-12-29' }); // before any screen is there
      tap = on.tapped;
      return () => {};
    });
    await open(PARENT);
    await sees('Tuesday 29 December 2026');
    await press('Account');
    await act(async () => tap({ open: 'day', message: 4, child: SAFIYA, day: '2026-12-30' }));
    await lands('/parent/record');
    await sees('Safiya Example');
    await sees('Wednesday 30 December 2026');
  });

  test('opens the parent view for a teacher who is a parent, and their staff view is still there', async () => {
    await open({ ...TEACHER, isParent: true });
    await sees("Today's class");
    await act(async () => tap({ open: 'day', message: 1, child: YUSUF, day: '2026-12-29' }));
    await sees('Tuesday 29 December 2026');
    await press('Account');
    await press('Switch view');
    await sees("Today's class");
  });

  test('opens from its address too, as on the test page', async () => {
    await open(PARENT, `/parent/record?child=${YUSUF}&day=2026-12-29&message=3`);
    await sees('Tuesday 29 December 2026');
  });

  test('about a child who is not this parent’s shows an ordinary daily record', async () => {
    await open(PARENT, '/parent/record?child=00000000-0000-4000-8000-000000000399&day=2026-12-29&message=3');
    await sees('Safiya Example');
    await sees('Thursday 7 January');
    expect(jest.mocked(children.getWeek).mock.calls.map(([child]) => child)).not.toContain('00000000-0000-4000-8000-000000000399');
  });

  test('about absences brings an admin to the students, where attendance is corrected', async () => {
    jest.mocked(students.getStudents).mockResolvedValue([
      { id: 'a', full_name: 'Aisha Example', class_id: 'class-1', current_juz: 5, attendance: 'absent', alert: { state: 'waiting', at: '9:05' } },
      { id: 'b', full_name: 'Bilal Example', class_id: 'class-1', current_juz: 5, attendance: 'absent', alert: { state: 'not_reached' } },
      { id: 'c', full_name: 'Musa Example', class_id: 'class-1', current_juz: 5, attendance: 'excused', alert: null },
      { id: 'd', full_name: 'Yusuf Example', class_id: 'class-1', current_juz: 5, attendance: 'present', alert: null },
    ]);
    await open(ADMIN);
    await sees("Today's class");
    await act(async () => tap({ open: 'attendance', message: 1 }));
    await lands('/staff/students');
    await sees('Not here today');
    await sees('Absent. Parents will be told at 9:05');
    await sees('Absent. Not reached, please call');
    await sees('Excused');
    expect(await screen.findByRole('button', { name: 'Correct attendance' })).toBeOnTheScreen();
  });

  test('about a reported absence brings an admin to the summary, where it is answered', async () => {
    jest.mocked(summary.getToday).mockResolvedValue({ classes: [], school_break: null });
    jest.mocked(students.getStudents).mockResolvedValue([{ id: 'd', full_name: 'Yusuf Example', class_id: 'class-1', current_juz: 5, attendance: null, alert: null }]);
    jest.mocked(reports.getSchoolReports).mockResolvedValue([
      { id: 'fever', student_id: 'd', first_day: '2027-01-11', last_day: '2027-01-11', reason: 'Fever', status: 'waiting', reported_by: 'Amina Example' },
    ]);
    await open(ADMIN);
    await sees("Today's class");
    await act(async () => tap({ open: 'reports', message: 1 }));
    await lands('/staff/summary');
    await sees('Reported by parents');
    await sees(/Fever\. Waiting for your answer/);
  });

  test('about an announcement brings a parent to the daily record, where it is on top', async () => {
    jest.mocked(announcements.getAnnouncements).mockResolvedValue([{ id: 'trip', text: 'The library on Thursday', classes: null, posted_on: '2027-01-07', is_new: true }]);
    await open({ ...TEACHER, isParent: true });
    await sees("Today's class");
    await act(async () => tap({ open: 'announcements', message: 1 }));
    await lands('/parent/record');
    await sees('The library on Thursday');
  });

  test('about an announcement that was deleted since shows an ordinary daily record', async () => {
    await open(PARENT);
    await press('Account');
    await act(async () => tap({ open: 'announcements', message: 1 }));
    await lands('/parent/record');
    await sees('Safiya Example');
    expect(screen.queryByText(/^From the school/)).toBeNull();
  });

  test('that makes no sense opens nothing', async () => {
    await open(PARENT);
    await sees('Safiya Example');
    await act(async () => tap({ open: 'staff', url: '/staff/manage' }));
    await lands('/parent/record');
  });
});
