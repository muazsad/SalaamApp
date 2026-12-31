// The test site's own parts. They are never in a build for a phone: see metro.config.js, and
// scripts/check-real-build.mjs, which looks for them in real builds.
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useSignInWithPassword } from '@/features/auth/hooks';
import { notSignedIn } from '@/features/auth/wording';
import { colors, spacing } from '@/theme';

import type { TestSite } from './index';
import { LOGINS, PASSWORD } from './logins';

function Banner() {
  return (
    <View style={styles.banner}>
      <AppText variant="label" weight="medium" color={colors.card} style={styles.centered}>
        Test site: made-up data, do not enter real names
      </AppText>
    </View>
  );
}

function TryAs() {
  const signIn = useSignInWithPassword();
  return (
    <>
      <View style={styles.top}>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          Try ControlPad
        </AppText>
        <AppText color={colors.quiet}>Look around and change anything you like. Everyone shares this made-up school, and it starts again every night.</AppText>
      </View>
      {signIn.error && (
        <AppText accessibilityRole="alert" weight="medium">
          {notSignedIn(signIn.error, 'This did not work. The test site may be starting again. Try once more in a minute.')}
        </AppText>
      )}
      <View style={styles.buttons}>
        {LOGINS.map(({ label, email }) => (
          <Button key={email} label={label} disabled={signIn.isPending} onPress={() => signIn.mutate({ email, password: PASSWORD })} />
        ))}
      </View>
    </>
  );
}

const SharedLogin = () => (
  <Card title="Delete account">
    <AppText>In the real app, people can delete their account here. On the test site everyone shares this login, so it stays.</AppText>
  </Card>
);

const MadeUpOnly = () => (
  <AppText variant="label" color={colors.quiet}>
    The test site only takes emails that end in example.com, and phone numbers like (413) 555-0123.
  </AppText>
);

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.ink, paddingHorizontal: spacing.l, paddingVertical: spacing.xs },
  centered: { textAlign: 'center' },
  top: { gap: spacing.xs, paddingTop: spacing.xl },
  buttons: { gap: spacing.m },
});

export const testSite: TestSite = { Banner, TryAs, SharedLogin, MadeUpOnly };
