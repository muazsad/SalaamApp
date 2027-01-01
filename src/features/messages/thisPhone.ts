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
/** From the moment someone begins to leave until they are signed out. No new look at the phone begins in between. */
let isLeaving = false;
let leavings = 0; // tells one time of leaving from the next
/** The latest request that puts this phone on the list. It can still be on its way when someone leaves. */
let putting: Promise<unknown> = Promise.resolve();

const MOST_MS = 3000; // nobody should wait long to sign out

/** Everything that puts this phone on the server's list goes through here. */
function putOnList(address: string): Promise<void> {
  const request = api.savePhone(address);
  putting = request;
  return request;
}

/** Waits for that request, but not for long. Says whether it is over. */
function isPut(): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), MOST_MS);
    void putting.catch(() => {}).then(() => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

export type MessagesState = { permission: Permission | 'impossible'; isStandIn: boolean };

/**
 * Looks at what the phone allows now, and gives the server its address. That is done each time the app
 * is opened, because the address can change, and because someone else may have used the phone since.
 */
export async function syncThisPhone(): Promise<MessagesState> {
  const phone = api.getPhone();
  if (!phone || isLeaving) return { permission: 'impossible', isStandIn: false };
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
    await putOnList(address);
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
  const before = left;
  await putOnList(address);
  await api.deletePhone(address);
  // Who left meanwhile has seen to it, and by now it can be the next person's.
  if (before === left) localStorage.removeItem(SAVED);
}

/** For someone who gets no messages here. */
export async function clearThisPhone(): Promise<MessagesState> {
  const address = localStorage.getItem(SAVED);
  if (address !== null && !isLeaving) await takeOff(address);
  return { permission: 'impossible', isStandIn: false };
}

/** Signs out, while nothing else looks at the phone. Or a look that begins now would put it back on the list. */
export async function whileLeaving(signOut: () => Promise<void>): Promise<void> {
  const mine = ++leavings;
  isLeaving = true;
  try {
    await signOut();
  } finally {
    if (mine === leavings) isLeaving = false; // not while another one is still at it
  }
}

/** For when somebody else is signed in, or nobody. What was still under way for the person before is over. */
export function hasLeft(): void {
  left++;
  isLeaving = false;
}

/** No more messages for this person on this phone. Never fails: signing out has to work without a connection. */
export async function removeThisPhone(): Promise<void> {
  void api.getPhone()?.clearShown().catch(() => {}); // what was already shown is not for the next person
  const mine = ++left;
  // A request that arrives after ours would put the phone back. When it is not over in time, the address stays written
  // down, so that the next person who signs in takes the phone off.
  const isOver = await isPut();
  const address = localStorage.getItem(SAVED);
  if (address === null || mine !== left) return; // by now it can be the next person's
  try {
    await api.deletePhone(address);
    if (isOver && mine === left) localStorage.removeItem(SAVED);
  } catch {
    // The server could not be reached. The phone stays on the list until the next person signs in on it.
  }
}

/**
 * For someone whose account is gone. The server took the phone off the list together with the account, so there is
 * nothing to ask it. What is left is on the phone itself. Never fails, and keeps nobody waiting.
 */
export function forgetThisPhone(userId: string): void {
  left++; // also when nothing is written down yet: the phone may just be asking for its first address
  localStorage.removeItem(askedKey(userId));
  if (localStorage.getItem(SAVED) === null) return;
  localStorage.removeItem(SAVED);
  void api.getPhone()?.forget().catch(() => {});
}
