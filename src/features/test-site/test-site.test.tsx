// The app with and without the test site's own parts. That they are not in a real build at all is
// proved by scripts/check-real-build.mjs.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignIn from '@/app/sign-in';
import { Sheet } from '@/components/Sheet';
import * as api from '@/features/auth/api';
import { SignInError } from '@/features/auth/rules';

import * as site from './index';
import { testSite as on } from './on';

jest.mock('@/features/auth/api');
jest.mock('./index', () => ({ __esModule: true, testSite: null }));

const BANNER = 'Test site: made-up data, do not enter real names';
const BUTTONS = ['Try as teacher', 'Try as parent', 'Try as admin'];
const open = (isTestSite: boolean, children = <SignIn />) => {
  Object.assign(site, { testSite: isTestSite ? on : null });
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } }); // no timer left behind
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
};

beforeEach(() => jest.resetAllMocks());

test('the app itself has nothing of the test site', () => {
  const { testSite } = jest.requireActual<typeof site>('./index');
  expect(testSite).toBeNull();
});

test('without the test site, people sign in with their email', async () => {
  await open(false);
  expect(screen.getByRole('button', { name: 'Send me a code' })).toBeOnTheScreen();
  for (const name of BUTTONS) expect(screen.queryByRole('button', { name })).toBeNull();
});

test.each([
  ['Try as teacher', 'kareem@example.com'],
  ['Try as parent', 'parent01@example.com'],
  ['Try as admin', 'admin@example.com'],
])('on the test site, "%s" signs in with one tap', async (name, email) => {
  await open(true);
  // No code would ever arrive, so nobody is asked for an email.
  expect(screen.queryByRole('button', { name: 'Send me a code' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name }));
  await waitFor(() => expect(api.signInWithPassword).toHaveBeenCalledTimes(1));
  expect(jest.mocked(api.signInWithPassword).mock.calls[0][0]).toMatchObject({ email });
});

test('a button that does not work says what to do', async () => {
  jest.mocked(api.signInWithPassword).mockRejectedValue(new SignInError('refused'));
  await open(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Try as parent' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Try once more in a minute/);
});

test('a page that covers the screen says that it is the test site too', async () => {
  const sheet = (
    <Sheet title="Pick a day" onClose={() => {}}>
      {null}
    </Sheet>
  );
  await open(false, sheet);
  expect(screen.queryByText(BANNER)).toBeNull();
  await open(true, sheet);
  expect(screen.getByText(BANNER)).toBeOnTheScreen();
});
