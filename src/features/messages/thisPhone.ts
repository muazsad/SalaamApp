// Keeps the server's list of phones in step with this one.
import 'expo-sqlite/localStorage/install';

import * as api from './api';
import type { Permission } from './phone';

const SAVED = 'phone-saved'; // the address that the server has for this phone
const askedKey = (userId: string) => `asked-about-messages-${userId}`;

/** Whether this person has had the question on this phone. It is asked once. */
export const asked = {
  read: (userId: string) => localStorage.getItem(askedKey(userId)) !== null,
  save: (userId: string) => localStorage.setItem(askedKey(userId), 'yes'),
};

export type MessagesState = { permission: Permission | 'impossible'; isStandIn: boolean };

/**
 * Looks at what the phone allows now, and gives the server its address. That is done each time the app
 * is opened, because the address can change, and because someone else may have used the phone since.
 */
export async function syncThisPhone(): Promise<MessagesState> {
  const phone = api.getPhone();
  if (!phone) return { permission: 'impossible', isStandIn: false };
  const { isStandIn } = phone;
  const permission = await phone.permission();
  if (permission === 'on') {
    const address = await phone.address();
    await api.savePhone(address);
    localStorage.setItem(SAVED, address);
  } else {
    await clearThisPhone(); // turned off in the phone's settings
  }
  return { permission, isStandIn };
}

/**
 * For someone who gets no messages here. When the last person signed out without a connection, the server
 * still has this phone as theirs, and nobody can take someone else's phone off the list. So it becomes
 * this person's first.
 */
export async function clearThisPhone(): Promise<MessagesState> {
  const address = localStorage.getItem(SAVED);
  if (address !== null) {
    await api.savePhone(address);
    await api.deletePhone(address);
    localStorage.removeItem(SAVED);
  }
  return { permission: 'impossible', isStandIn: false };
}

/** No more messages for this person on this phone. Never fails: signing out has to work without a connection. */
export async function removeThisPhone(): Promise<void> {
  const address = localStorage.getItem(SAVED);
  if (address === null) return;
  try {
    await api.deletePhone(address);
    localStorage.removeItem(SAVED);
  } catch {
    // The server could not be reached. The phone stays on the list until the next person signs in on it.
  }
}
