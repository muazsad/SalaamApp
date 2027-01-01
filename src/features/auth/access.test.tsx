// Who can open what, in the real routes, with the server made up.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DefaultTheme } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { StyleSheet, type ViewStyle } from 'react-native';

import NotFound from '@/app/+not-found';
import Account from '@/app/account';
import Index from '@/app/index';
import * as ParentLayout from '@/app/parent/_layout';
import ParentGrades from '@/app/parent/grades';
import ParentProgress from '@/app/parent/progress';
import ParentHome from '@/app/parent/record/index';
import SignIn from '@/app/sign-in';
import StaffLayout from '@/app/staff/_layout';
import * as StaffTabs from '@/app/staff/(tabs)/_layout';
import StaffHome from '@/app/staff/(tabs)/record/index';
import StaffManage from '@/app/staff/(tabs)/manage/index';
import StaffSummary from '@/app/staff/(tabs)/summary/index';
import StaffStudents from '@/app/staff/(tabs)/students/index';
import StaffAttendance from '@/app/staff/attendance';
import ManageLayout from '@/app/staff/manage/_layout';
import ManagePeople from '@/app/staff/manage/people/index';
import StaffGrades from '@/app/staff/grades/[studentId]';
import StaffStudent from '@/app/staff/students/[studentId]';
import * as children from '@/features/children/api';
import * as people from '@/features/people/api';
import * as students from '@/features/students/api';
import * as summary from '@/features/summary/api';

import { Refused } from '@/lib/supabase';
import { colors } from '@/theme';

import * as api from './api';
import { AppStack } from './components/AppStack';
import { lastView } from './lastView';
import { type Me, SignInError } from './rules';

jest.mock('./api');
jest.mock('@/features/children/api');
jest.mock('@/features/people/api');
jest.mock('@/features/students/api');
jest.mock('@/features/summary/api');

const server = jest.mocked(api);
const TEACHER: Me = { fullName: 'Maryam Example', email: 'maryam@example.com', staffName: 'Ustadha Maryam', isAdmin: false, isParent: false };
const ADMIN: Me = { ...TEACHER, isAdmin: true };
const PARENT: Me = { fullName: 'Amina Example', email: 'parent01@example.com', staffName: null, isAdmin: false, isParent: true };
const BOTH: Me = { fullName: 'Kareem Example', email: 'kareem@example.com', staffName: 'Ustadh Kareem', isAdmin: false, isParent: true };
const NEITHER: Me = { ...TEACHER, staffName: null };

let tellApp: (userId: string | null) => void;
let client: QueryClient;

beforeEach(() => {
  jest.resetAllMocks();
  lastView.forget();
  // What the screens show is not tested here.
  jest.mocked(children.getParentHome).mockReturnValue(new Promise(() => {}));
  jest.mocked(people.getEveryone).mockReturnValue(new Promise(() => {}));
  jest.mocked(students.getSchool).mockReturnValue(new Promise(() => {}));
  server.isConnectedToDatabase.mockReturnValue(true);
  server.onUserChange.mockImplementation((callback) => {
    tellApp = callback;
    return () => {};
  });
  server.signOut.mockImplementation(async () => tellApp(null));
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});
afterEach(() => client.clear());

const Root = () => (
  <QueryClientProvider client={client}>
    <AppStack />
  </QueryClientProvider>
);
const ROUTES = {
  _layout: Root,
  '+not-found': NotFound,
  index: Index,
  'sign-in': SignIn,
  account: Account,
  'staff/_layout': StaffLayout,
  'staff/(tabs)/_layout': StaffTabs,
  'staff/(tabs)/record/index': StaffHome,
  'staff/(tabs)/students/index': StaffStudents,
  'staff/(tabs)/summary/index': StaffSummary,
  'staff/(tabs)/manage/index': StaffManage,
  'staff/manage/_layout': ManageLayout,
  'staff/manage/people/index': ManagePeople,
  'staff/students/[studentId]': StaffStudent,
  'staff/grades/[studentId]': StaffGrades,
  'staff/attendance': StaffAttendance,
  'parent/_layout': ParentLayout,
  'parent/record/index': ParentHome,
  'parent/progress': ParentProgress,
  'parent/grades': ParentGrades,
};

async function open(address: string, me: Me | null | 'signed out') {
  server.getUserId.mockResolvedValue(me === 'signed out' ? null : 'user-1');
  server.getMe.mockResolvedValue(me === 'signed out' ? null : me);
  await renderRouter(ROUTES, { initialUrl: address });
}
const lands = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

test.each(['/', '/staff/record', '/staff/students', '/staff/summary', '/staff/manage', '/staff/manage/people', '/staff/grades/yusuf?courseId=math', '/staff/attendance?classId=class-1', '/parent/record', '/account', '/nowhere'])(
  'someone signed out who opens %s has to sign in',
  async (address) => {
    await open(address, 'signed out');
    await lands('/sign-in');
    expect(server.getMe).not.toHaveBeenCalled();
    expect(students.getSchool).not.toHaveBeenCalled();
    expect(people.getEveryone).not.toHaveBeenCalled();
  },
);

test.each([
  ['a teacher', TEACHER, '/', '/staff/record'],
  ['a teacher', TEACHER, '/parent/record', '/staff/record'],
  ['a teacher', TEACHER, '/staff/nowhere', '/staff/record'],
  ['a parent', PARENT, '/nowhere', '/parent/record'],
  ['a teacher', TEACHER, '/sign-in', '/staff/record'],
  ['a parent', PARENT, '/', '/parent/record'],
  ['a parent', PARENT, '/staff/record', '/parent/record'],
  ['a parent', PARENT, '/staff/students', '/parent/record'],
  ['a parent', PARENT, '/staff/students/yusuf', '/parent/record'],
  ['a parent', PARENT, '/staff/grades/yusuf?courseId=math', '/parent/record'],
  ['a parent', PARENT, '/staff/attendance?classId=class-1', '/parent/record'],
  ['a teacher', TEACHER, '/staff/students/yusuf', '/staff/students/yusuf'],
  ['a teacher', TEACHER, '/staff/grades/yusuf?courseId=math', '/staff/grades/yusuf'],
  ['a teacher', TEACHER, '/staff/attendance?classId=class-1', '/staff/attendance'],
  ['an admin', ADMIN, '/', '/staff/record'],
  ['an admin', ADMIN, '/staff/summary', '/staff/summary'],
  ['a parent', PARENT, '/staff/summary', '/parent/record'],
  ['an admin', ADMIN, '/staff/manage', '/staff/manage'],
  ['an admin', ADMIN, '/staff/manage/people', '/staff/manage/people'],
  ['a parent', PARENT, '/staff/manage', '/parent/record'],
  ['a parent', PARENT, '/staff/manage/people', '/parent/record'],
  ['a parent', PARENT, '/parent/progress', '/parent/progress'],
  ['a parent', PARENT, '/parent/grades', '/parent/grades'],
  ['a teacher', TEACHER, '/parent/progress', '/staff/record'],
  ['a teacher', TEACHER, '/parent/grades', '/staff/record'],
  ['a teacher who is a parent', BOTH, '/', '/staff/record'],
  ['a teacher who is a parent', BOTH, '/parent/record', '/parent/record'],
])('%s %# who opens the app lands in the right view', async (_who, me, address, path) => {
  await open(address, me);
  await lands(path);
});

test.each([
  ['a login with no view', NEITHER],
  ['a login the school has removed', null],
])('%s opens nothing, and can sign out', async (_who, me) => {
  await open('/staff/record', me);
  expect(await screen.findByText('There is nothing here for you yet')).toBeOnTheScreen();
  await press('Sign out');
  await lands('/sign-in');
});

test('a screen that is opening is white, not the gray of the router', async () => {
  await open('/parent/record', PARENT);
  await lands('/parent/record');
  await fireEvent.press(await screen.findByRole('tab', { name: 'Progress' }));
  await lands('/parent/progress');
  const backgrounds: unknown[] = [];
  type Drawn = { props: { style?: ViewStyle }; children: Drawn[] | null } | string;
  const look = (drawn: Drawn) => {
    if (typeof drawn === 'string') return;
    backgrounds.push(StyleSheet.flatten(drawn.props.style)?.backgroundColor);
    drawn.children?.forEach(look);
  };
  look(screen.toJSON() as unknown as Drawn);
  expect(backgrounds).toContain(colors.paper);
  expect(backgrounds).not.toContain(DefaultTheme.colors.background);
});

test('someone with no view can still delete their own account', async () => {
  await open('/', NEITHER);
  await press('Delete my account');
  server.deleteMyAccount.mockResolvedValue();
  await fireEvent.press((await screen.findAllByRole('button', { name: 'Delete my account' })).at(-1)!);
  await lands('/sign-in');
  expect(server.deleteMyAccount).toHaveBeenCalledTimes(1);
});

test('a teacher made inactive is moved out of the staff view', async () => {
  await open('/staff/record', TEACHER);
  await lands('/staff/record');
  server.getMe.mockResolvedValue(NEITHER);
  await act(() => client.refetchQueries());
  expect(await screen.findByText('There is nothing here for you yet')).toBeOnTheScreen();
  expect(screen).toHavePathname('/');
});

test.each(['/staff/manage', '/staff/manage/people', '/staff/summary'])('a teacher who opens %s does not get to see or load it', async (address) => {
  await open(address, TEACHER);
  await lands('/staff/record');
  expect(screen.queryByRole('tab', { name: 'Summary' })).toBeNull();
  expect(summary.getToday).not.toHaveBeenCalled();
  expect(screen.queryByRole('tab', { name: 'Manage' })).toBeNull();
  expect(people.getEveryone).not.toHaveBeenCalled();
});

test('an admin who is made an ordinary teacher is moved out of Manage', async () => {
  await open('/staff/manage/people', ADMIN);
  await lands('/staff/manage/people');
  server.getMe.mockResolvedValue(TEACHER);
  await act(() => client.refetchQueries());
  await lands('/staff/record');
  expect(screen.queryByRole('tab', { name: 'Manage' })).toBeNull();
});

test('someone deletes their own account, but not without being asked, and the only admin cannot', async () => {
  await open('/account', PARENT);
  await press('Delete my account');
  await press('Keep my account');
  expect(server.deleteMyAccount).not.toHaveBeenCalled();

  const sure = async () => {
    await press('Delete my account');
    await fireEvent.press((await screen.findAllByRole('button', { name: 'Delete my account' })).at(-1)!);
  };
  server.deleteMyAccount.mockRejectedValueOnce(new Refused('last_admin'));
  await sure();
  expect(await screen.findByText(/You are the only admin/)).toBeOnTheScreen();
  server.deleteMyAccount.mockResolvedValue();
  await sure();
  await lands('/sign-in');
});

test('a teacher who is a parent can switch views, and the app remembers', async () => {
  await open('/', BOTH);
  await press('Account');
  expect(await screen.findByText('kareem@example.com')).toBeOnTheScreen();
  await press('Switch view');
  await lands('/parent/record');
  expect(lastView.read()).toBe('parent');
  await press('Account');
  await press('Switch view');
  await lands('/staff/record');
});

test('someone with one view is not offered another', async () => {
  await open('/account', PARENT);
  expect(await screen.findByText('Amina Example')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Switch/ })).toBeNull();
});

test('signing out forgets everything the person loaded', async () => {
  await open('/account', BOTH);
  client.setQueryData(['students'], ['Yusuf']);
  await press('Sign out');
  await lands('/sign-in');
  expect(client.getQueryData(['students'])).toBeUndefined();
  expect(JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data))).not.toContain('Kareem');
  expect(lastView.read()).toBeNull();
});

describe('while signing out', () => {
  let finish: () => void;
  beforeEach(() => {
    server.signOut.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
  });

  test.each([
    ['the account screen', '/account', PARENT],
    ['the screen of a login with no view', '/', NEITHER],
    ['the screen of an account that did not load', '/', 'not loaded'],
  ] as const)('%s says so, and a second press does nothing', async (_screen, address, me) => {
    if (me === 'not loaded') {
      server.getUserId.mockResolvedValue('user-1');
      server.getMe.mockRejectedValue(new Error('no connection'));
      await renderRouter(ROUTES, { initialUrl: address });
    } else {
      await open(address, me);
    }
    const button = await screen.findByRole('button', { name: 'Sign out' });
    // Two presses so quick that the button could not change in between.
    await act(async () => {
      button.props.onClick?.({ stopPropagation: () => {} });
      button.props.onClick?.({ stopPropagation: () => {} });
    });
    const busy = await screen.findByRole('button', { name: 'Signing out' });
    expect(busy).toBeDisabled();
    await fireEvent.press(busy);
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(server.signOut).toHaveBeenCalledTimes(1);
    await act(async () => (tellApp(null), finish()));
    await lands('/sign-in');
  });
});

test('a bad connection offers to try again, and does not ask to sign in', async () => {
  server.getUserId.mockResolvedValue('user-1');
  server.getMe.mockRejectedValue(new Error('no connection'));
  await renderRouter(ROUTES, { initialUrl: '/' });
  expect(await screen.findByText(/Could not load your account/)).toBeOnTheScreen();
  server.getMe.mockResolvedValue(PARENT);
  await press('Try again');
  await lands('/parent/record');
});

test('the app opens and says so when it was started without a database', async () => {
  server.isConnectedToDatabase.mockReturnValue(false);
  await open('/', 'signed out');
  expect(await screen.findByText(/npm run phone/)).toBeOnTheScreen();
});

describe('signing in', () => {
  const type = async (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

  test('asks for a code, then takes it', async () => {
    await open('/', 'signed out');
    await lands('/sign-in');
    server.sendCode.mockReturnValue(new Promise(() => {})); // the server has not answered yet
    await type('Email', ' Parent01@Example.com');
    await press('Send me a code');
    expect(await screen.findByText('If this email is registered with the school, a code is on its way')).toBeOnTheScreen();
    expect(server.sendCode.mock.calls[0][0]).toBe('parent01@example.com');

    server.getMe.mockResolvedValue(PARENT);
    server.signInWithCode.mockImplementation(async () => tellApp('user-1'));
    await type('6-digit code', '123 456');
    await press('Sign in');
    await lands('/parent/record');
    expect(server.signInWithCode.mock.calls[0][0]).toEqual({ email: 'parent01@example.com', code: '123456' });
  });

  test('says when a code was not sent, or did not work', async () => {
    await open('/', 'signed out');
    await lands('/sign-in');
    await type('Email', 'parent01');
    await press('Send me a code');
    expect(await screen.findByText(/Enter an email address/)).toBeOnTheScreen();
    expect(server.sendCode).not.toHaveBeenCalled();

    server.sendCode.mockRejectedValueOnce(new SignInError('unreachable'));
    await type('Email', 'parent01@example.com');
    await press('Send me a code');
    expect(await screen.findByText(/The code was not sent/)).toBeOnTheScreen();
    await press('Send a new code');
    expect(await screen.findByText(/a code is on its way/)).toBeOnTheScreen();

    server.signInWithCode.mockRejectedValue(new SignInError('refused'));
    await type('6-digit code', '000000');
    await press('Sign in');
    expect(await screen.findByText(/This code did not work/)).toBeOnTheScreen();
  });

  test('takes a password, for the reviewers of the app stores', async () => {
    await open('/', 'signed out');
    await press('Use a password instead');
    server.signInWithPassword.mockRejectedValueOnce(new SignInError('refused'));
    await type('Email', 'reviewer@example.com');
    await type('Password', 'made-up password');
    await press('Sign in');
    expect(await screen.findByText('This email and password do not match.')).toBeOnTheScreen();
    server.getMe.mockResolvedValue(TEACHER);
    server.signInWithPassword.mockImplementation(async () => tellApp('user-1'));
    await press('Sign in');
    await lands('/staff/record');
  });
});
