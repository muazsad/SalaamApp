// What still works for the person who left, when the next one is already on this phone.
import * as api from './api';
import { hasLeft, removeThisPhone, syncThisPhone, whileLeaving } from './thisPhone';

jest.mock('./api');

const ADDRESS = 'ExponentPushToken[test]';
const phone = { isStandIn: false, permission: async () => 'on', address: async () => ADDRESS, clearShown: async () => {} };
function later() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve: () => resolve() };
}

beforeEach(async () => {
  jest.resetAllMocks();
  jest.mocked(api.getPhone).mockReturnValue(phone as unknown as ReturnType<typeof api.getPhone>);
  jest.mocked(api.savePhone).mockResolvedValue();
  jest.mocked(api.deletePhone).mockResolvedValue();
  await syncThisPhone();
  jest.mocked(api.savePhone).mockClear();
});

test('an old sign-out that ends does not end the next one', async () => {
  const [old, next] = [later(), later()];
  const first = whileLeaving(() => old.promise);
  hasLeft();
  const second = whileLeaving(() => next.promise);
  old.resolve();
  await first;
  await syncThisPhone();
  expect(api.savePhone).not.toHaveBeenCalled();
  next.resolve();
  await second;
  await syncThisPhone();
  expect(api.savePhone).toHaveBeenCalledWith(ADDRESS);
});

test('an old answer leaves the address of the next person written down', async () => {
  const { promise, resolve } = later();
  jest.mocked(api.deletePhone).mockReturnValueOnce(promise);
  const removing = removeThisPhone();
  await new Promise(setImmediate);
  expect(api.deletePhone).toHaveBeenCalledWith(ADDRESS);
  hasLeft();
  await syncThisPhone();
  resolve();
  await removing;
  expect(localStorage.getItem('phone-saved')).toBe(ADDRESS);
});
