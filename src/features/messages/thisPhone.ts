// Keeps the server's list of phones in step with this one.
import 'expo-sqlite/localStorage/install';

import * as api from './api';
import type { Permission } from './phone';

const SAVED = 'phone-saved'; // the address that the server has for this phone, or may have
const askedKey = (userId: string) => `asked-about-messages-${userId}`;

/** Whether this person has had the question on this phone. It is asked once. */
export const asked = {
  read: (userId: string) => localStorage.getItem(askedKey(userId)) !== null,
  save: (userId: string) => localStorage.setItem(askedKey(userId), 'yes'),
};

/** Counts up each time someone leaves this phone, so that a look at it that was still under way does not put it back. */
let left = 0;

export type MessagesState = { permission: Permission | 'impossible'; isStandIn: boolean };

/**
 * Looks at what the phone allows now, and gives the server its address. That is done each time the app
 * is opened, because the address can change, and because someone else may have used the phone since.
 */
export async function syncThisPhone(): Promise<MessagesState> {
  const phone = api.getPhone();
  if (!phone) return { permission: 'impossible', isStandIn: false };
  const { isStandIn } = phone;
  const before = left;
  const permission = await phone.permission();
  if (permission === 'on') {
    const address = await phone.address();
    const last = localStorage.getItem(SAVED);
    if (before === left && last !== null && last !== address) await takeOff(last);
    if (before !== left) return { permission: 'impossible', isStandIn }; // they left during one of the two waits
    // Written down first. When the answer gets lost the server may have it, and signing out has to know.
    localStorage.setItem(SAVED, address);
    await api.savePhone(address);
  } else {
    await clearThisPhone(); // turned off in the phone's settings
  }
  return { permission, isStandIn };
}

/**
 * When the last person signed out without a connection, the server still has this phone as theirs, and nobody
 * can take someone else's phone off the list. So it becomes this person's first.
 */
async function takeOff(address: string): Promise<void> {
  await api.savePhone(address);
  await api.deletePhone(address);
  localStorage.removeItem(SAVED);
}

/** For someone who gets no messages here. */
export async function clearThisPhone(): Promise<MessagesState> {
  const address = localStorage.getItem(SAVED);
  if (address !== null) await takeOff(address);
  return { permission: 'impossible', isStandIn: false };
}

/** No more messages for this person on this phone. Never fails: signing out has to work without a connection. */
export async function removeThisPhone(): Promise<void> {
  void api.getPhone()?.clearShown().catch(() => {}); // what was already shown is not for the next person
  left++;
  const address = localStorage.getItem(SAVED);
  if (address === null) return;
  try {
    await api.deletePhone(address);
    localStorage.removeItem(SAVED);
  } catch {
    // The server could not be reached. The phone stays on the list until the next person signs in on it.
  }
}

/**
 * For someone whose account is gone. The server took the phone off the list together with the account, so there is
 * nothing to ask it. What is left is on the phone itself. Never fails, and keeps nobody waiting.
 */
export function forgetThisPhone(userId: string): void {
  localStorage.removeItem(askedKey(userId));
  if (localStorage.getItem(SAVED) === null) return;
  left++;
  localStorage.removeItem(SAVED);
  void api.getPhone()?.forget().catch(() => {});
}
