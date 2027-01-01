// What the app asks of the phone when its owner's account is gone. The package itself only works on a real phone.
import { forgetWith, phoneFor } from './phone';

const done = jest.fn<Promise<void>, unknown[]>();
const made_up = {
  dismissAllNotificationsAsync: () => done('shown'),
  setAutoServerRegistrationEnabledAsync: (on: boolean) => done('registration', on),
  unregisterForNotificationsAsync: () => done('address'),
};

test.each([0, 1, 2])('each part is done, also when number %s fails', async (fails) => {
  let n = 0;
  done.mockReset().mockImplementation(async () => {
    if (n++ === fails) throw new Error('made up');
  });
  await forgetWith(made_up);
  expect(done.mock.calls).toEqual([['shown'], ['registration', false], ['address']]);
});

test('the stand-in forgets its made-up address', async () => {
  const standIn = phoneFor({ canGetPush: false, projectId: undefined, isLocalDatabase: true });
  await standIn?.ask();
  expect(await standIn?.address()).toMatch(/^ExponentPushToken\[stand-in-/);
  await standIn?.forget();
  expect([await standIn?.permission(), await standIn?.address()]).toEqual(['not_asked', '']);
});
