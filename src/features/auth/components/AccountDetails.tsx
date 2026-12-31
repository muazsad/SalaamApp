import { useRouter } from 'expo-router';
import { Linking } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { TextLink } from '@/components/TextLink';
import { colors } from '@/theme';

import { HOMES } from '../homes';
import { useMe, useSignOut } from '../hooks';
import { lastView } from '../lastView';
import { homeView, otherView, type View, viewsFor } from '../rules';

const SWITCH_LABELS: Record<View, string> = {
  staff: 'Switch to the staff view',
  parent: 'Switch to the parent view',
};

export function AccountDetails() {
  const router = useRouter();
  const signOut = useSignOut();
  const me = useMe().data;
  if (!me) return null; // the root layout does not open this screen without a person

  const views = viewsFor(me);
  const other = otherView(views, homeView(views, lastView.read()));
  const switchTo = (view: View) => {
    // Leave nothing of the old view behind, so the back button cannot return to it.
    if (router.canDismiss()) router.dismissAll();
    router.replace(HOMES[view]);
  };

  return (
    <>
      <Card>
        <AppText variant="heading" weight="semibold">
          {me.fullName}
        </AppText>
        {me.email !== null && <AppText color={colors.quiet}>{me.email}</AppText>}
        {other !== null && <Button label={SWITCH_LABELS[other]} onPress={() => switchTo(other)} />}
        <Button kind="plain" label="Sign out" onPress={() => signOut.mutate()} />
      </Card>
      <Card title="Messages">
        <AppText>Messages are off. This version of the app cannot get them yet.</AppText>
      </Card>
      <Card title="Delete account">
        <AppText>To delete your account, please ask the school.</AppText>
      </Card>
      <Card title="Privacy policy">
        <AppText>The school has not published it yet. Please ask the school for it.</AppText>
      </Card>
      <Card title="Credits">
        <AppText>
          {"Surah names and ayah counts come from quran-json (CC BY-SA 4.0) and The Noble Qur'an Encyclopedia."}
        </AppText>
        <TextLink role="link" label="quran-json" onPress={() => void Linking.openURL('https://github.com/risan/quran-json')} />
        <TextLink role="link" label="The Noble Qur'an Encyclopedia" onPress={() => void Linking.openURL('https://quranenc.com')} />
      </Card>
    </>
  );
}
