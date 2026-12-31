import {
  codeInput,
  digitsOfCode,
  emailInput,
  homeView,
  type Me,
  otherView,
  sendCodeProblem,
  signInProblem,
  viewsFor,
} from './rules';

const person = (staffName: string | null, isParent: boolean): Me => ({
  fullName: 'Made Up',
  email: 'made.up@example.com',
  staffName,
  isAdmin: false,
  isParent,
});

test.each([
  ['a teacher or an admin', person('Ustadh Kareem', false), ['staff'], 'staff'],
  ['a parent', person(null, true), ['parent'], 'parent'],
  ['a teacher who is also a parent', person('Ustadh Kareem', true), ['staff', 'parent'], 'staff'],
  ['someone who is neither', person(null, false), [], null],
])('%s gets the right views', (_who, me, views, home) => {
  expect(viewsFor(me)).toEqual(views);
  expect(homeView(viewsFor(me), null)).toBe(home);
});

test('the app opens in the view used last, but only if the person may still open it', () => {
  expect(homeView(['staff', 'parent'], 'parent')).toBe('parent');
  expect(homeView(['parent'], 'staff')).toBe('parent');
  expect(homeView(['staff'], 'nonsense')).toBe('staff');
  expect(homeView([], 'staff')).toBeNull();
});

test('only someone with two views can switch', () => {
  expect(otherView(['staff', 'parent'], 'staff')).toBe('parent');
  expect(otherView(['staff', 'parent'], 'parent')).toBe('staff');
  expect(otherView(['staff'], 'staff')).toBeNull();
});

test('an email is tidied before it is sent, and something else is not accepted', () => {
  expect(emailInput.parse('  Parent01@Example.com ')).toBe('parent01@example.com');
  for (const wrong of ['', 'parent01', 'parent01@', 'a b@example.com']) {
    expect(emailInput.safeParse(wrong).success).toBe(false);
  }
});

test('a code is six digits, however it was pasted', () => {
  expect(digitsOfCode('123 456')).toBe('123456');
  expect(digitsOfCode('12345678')).toBe('123456');
  expect(codeInput.safeParse('123456').success).toBe(true);
  expect(codeInput.safeParse('12345').success).toBe(false);
});

// What the local server answered on 30 December 2026. An unknown email is refused. For a known one
// it may say that an email was sent a moment ago, or that it could not be sent.
test.each([
  ['an unknown email', { status: 422, code: 'otp_disabled' }],
  ['a second code within a minute', { status: 429, code: 'over_email_send_rate_limit' }],
  ['an email that could not be sent', { status: 500, code: 'unexpected_failure' }],
  ['an email service that is too slow', { status: 504, code: 'request_timeout' }],
])('asking for a code gives the usual answer for %s', (_case, error) => {
  expect(sendCodeProblem(error)).toBeNull();
});

test('asking for a code says so when it never reached the server, or came too often', () => {
  expect(sendCodeProblem({ status: 0 })).toBe('unreachable');
  expect(sendCodeProblem({ status: 429, code: 'over_request_rate_limit' })).toBe('too_many_tries');
});

test('a wrong code is told apart from a bad connection', () => {
  expect(signInProblem({ status: 403, code: 'otp_expired' })).toBe('refused');
  expect(signInProblem({ status: 400, code: 'invalid_credentials' })).toBe('refused');
  expect(signInProblem({ status: 429, code: 'over_request_rate_limit' })).toBe('too_many_tries');
  expect(signInProblem({ status: 0 })).toBe('unreachable');
  expect(signInProblem({ status: 429 })).toBe('too_many_tries');
  expect(signInProblem({ status: 500 })).toBe('unreachable');
  expect(signInProblem({ status: 503 })).toBe('unreachable');
  expect(signInProblem({})).toBe('unreachable');
});
