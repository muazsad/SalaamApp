import { useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';
import { MessagesCard } from '@/features/messages/components/MessagesCard';
import { testSite } from '@/features/test-site';
import { colors } from '@/theme';

import { HOMES } from '../homes';
import { useMe, useSignOut } from '../hooks';
import { lastView } from '../lastView';
import { homeView, otherView, type View as ViewName, viewsFor } from '../rules';
import { DeleteAccount } from './DeleteAccount';

export function AccountDetails() {
  const router = useRouter();
  const { signOut, isPending } = useSignOut();
  const me = useMe().data;
  if (!me) return null; // the root layout does not open this screen without a person

  const views = viewsFor(me);
  const other = otherView(views, homeView(views, lastView.read()));
  const switchTo = (view: ViewName) => {
    // Leave nothing of the old view behind, so the back button cannot return to it.
    if (router.canDismiss()) router.dismissAll();
    router.replace(HOMES[view]);
  };

  return (
    <>
      <Section>
        <View>
          <AppText variant="name" style={styles.middle}>
            {me.fullName}
          </AppText>
          {me.email !== null && (
            <AppText color={colors.quiet} style={styles.middle}>
              {me.email}
            </AppText>
          )}
        </View>
        {other !== null && <Button label="Switch view" onPress={() => switchTo(other)} />}
        <Button kind="plain" label={isPending ? 'Signing out' : 'Sign out'} disabled={isPending} onPress={signOut} />
      </Section>
      <MessagesCard />
      {testSite ? <testSite.SharedLogin /> : <DeleteAccount />}
      <Section title="Privacy policy">
        <AppText>The school has not published it yet. Please ask the school for it.</AppText>
      </Section>
      <Section title="Credits">
        <AppText>
          {"Surah names and ayah counts come from quran-json (CC BY-SA 4.0) and The Noble Qur'an Encyclopedia."}
        </AppText>
        <TextLink role="link" label="quran-json" onPress={() => void Linking.openURL('https://github.com/risan/quran-json')} />
        <TextLink role="link" label="The Noble Qur'an Encyclopedia" onPress={() => void Linking.openURL('https://quranenc.com')} />
      </Section>
    </>
  );
}

const styles = StyleSheet.create({ middle: { textAlign: 'center' } });
