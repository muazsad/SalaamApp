// This phone, as far as messages go: whether it may show them, its address for Expo's push service,
// and what someone taps. Expo Go and a browser cannot get push messages. There, with the local database
// only, a stand-in plays the part of the phone, so that everything else can still be tried out: its
// messages arrive on the page of scripts/fake-push.mjs.
import 'expo-sqlite/localStorage/install';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { newId } from '@/lib/newId';

/** "refused" means that only the phone's own settings can change it. */
export type Permission = 'on' | 'not_asked' | 'refused';

export type Phone = {
  isStandIn: boolean;
  permission: () => Promise<Permission>;
  /** Shows the phone's own question, if it still may. */
  ask: () => Promise<Permission>;
  /** Fails without a connection. */
  address: () => Promise<string>;
  /** Takes the messages that were already shown off the lock screen. They can name a child. */
  clearShown: () => Promise<void>;
  /** Also makes its address useless, so that nothing that is still on its way arrives. */
  forget: () => Promise<void>;
  /** Calls back for a message that is tapped, also the one that opened the app. Returns a way to stop. */
  follow: (on: { tapped: (data: unknown) => void; addressChanged: () => void }) => () => void;
};

type Surroundings = { canGetPush: boolean; projectId: string | undefined; isLocalDatabase: boolean };

/** Which of the two this is, or null when this app cannot get messages at all. */
export function phoneFor({ canGetPush, projectId, isLocalDatabase }: Surroundings): Phone | null {
  if (canGetPush && projectId !== undefined) return realPhone(projectId);
  // A made-up address must never get into a hosted project, where it would be sent to Expo.
  return isLocalDatabase ? standIn : null;
}

const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
export const surroundings = {
  canGetPush: Platform.OS !== 'web' && !isRunningInExpoGo(),
  projectId: extra?.eas?.projectId, // written by EAS when the school's Expo project is connected
};

// The real one ----------------------------------------------------------------------

// Loaded only here: in Expo Go on Android this package cannot be used, and says so when it is loaded.
const notifications = () => import('expo-notifications');

const CHANNEL = 'default'; // also in app.json and in supabase/functions/send-messages/push.ts

/** Android asks nothing, and shows nothing, before there is a channel. */
async function makeChannel() {
  if (Platform.OS !== 'android') return;
  const { AndroidImportance, setNotificationChannelAsync } = await notifications();
  await setNotificationChannelAsync(CHANNEL, { name: 'Messages from the school', importance: AndroidImportance.HIGH });
}

const inOurWords = ({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }): Permission =>
  granted ? 'on' : canAskAgain ? 'not_asked' : 'refused';

type Forgetting = Pick<Awaited<ReturnType<typeof notifications>>, 'dismissAllNotificationsAsync' | 'setAutoServerRegistrationEnabledAsync' | 'unregisterForNotificationsAsync'>;

/** Each of them on its own: one that fails must not keep the others from being done. */
export async function forgetWith({ dismissAllNotificationsAsync, setAutoServerRegistrationEnabledAsync, unregisterForNotificationsAsync }: Forgetting): Promise<void> {
  await Promise.allSettled([
    dismissAllNotificationsAsync(),
    setAutoServerRegistrationEnabledAsync(false), // or the package would tell Expo about the phone's next address
    unregisterForNotificationsAsync(),
  ]);
}

const realPhone = (projectId: string): Phone => ({
  isStandIn: false,
  permission: async () => inOurWords(await (await notifications()).getPermissionsAsync()),
  ask: async () => {
    await makeChannel();
    return inOurWords(await (await notifications()).requestPermissionsAsync());
  },
  address: async () => {
    await makeChannel();
    return (await (await notifications()).getExpoPushTokenAsync({ projectId })).data;
  },
  clearShown: async () => (await notifications()).dismissAllNotificationsAsync(),
  forget: async () => forgetWith(await notifications()),
  follow: ({ tapped, addressChanged }) => {
    let stop = () => {};
    let stopped = false;
    void notifications().then((package_) => {
      if (stopped) return;
      package_.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      });
      const seen = new Set<string>();
      const open = (response: Awaited<ReturnType<typeof package_.getLastNotificationResponseAsync>>) => {
        const request = response?.notification.request;
        if (!request || seen.has(request.identifier)) return;
        seen.add(request.identifier);
        package_.clearLastNotificationResponse(); // or the app would open there again next time
        tapped(request.content.data);
      };
      const listeners = [package_.addNotificationResponseReceivedListener(open), package_.addPushTokenListener(addressChanged)];
      stop = () => listeners.forEach((listener) => listener.remove());
      open(package_.getLastNotificationResponse());
    });
    return () => {
      stopped = true;
      stop();
    };
  },
});

// The stand-in -----------------------------------------------------------------------

const KEY = 'stand-in-phone';

const standIn: Phone = {
  isStandIn: true,
  permission: async () => (localStorage.getItem(KEY) === null ? 'not_asked' : 'on'),
  ask: async () => {
    localStorage.setItem(KEY, `ExponentPushToken[stand-in-${newId().slice(0, 8)}]`);
    return 'on';
  },
  address: async () => localStorage.getItem(KEY) ?? '',
  clearShown: async () => {},
  forget: async () => localStorage.removeItem(KEY),
  follow: () => () => {}, // its messages are opened from the page they arrive on
};
