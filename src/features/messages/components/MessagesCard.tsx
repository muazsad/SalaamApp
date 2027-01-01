import { Linking } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';
import { useMe } from '@/features/auth/hooks';
import { colors } from '@/theme';

import { useMessages, useTurnOnMessages } from '../hooks';
import { getsMessages } from '../rules';

/** On the account screen: whether messages are on for this phone, and how to change that. */
export function MessagesCard() {
  const me = useMe().data;
  if (!me) return null;
  return <Section title="Messages">{getsMessages(me) ? <ThisPhone /> : <AppText>Messages go to parents and admins, so you do not get any.</AppText>}</Section>;
}

function ThisPhone() {
  const messages = useMessages();
  const turnOn = useTurnOnMessages();
  if (messages.data === undefined || messages.isError) {
    if (!messages.isError) return <AppText color={colors.quiet}>Checking whether messages are on.</AppText>;
    return (
      <>
        <AppText accessibilityRole="alert">Could not check whether messages are on. Check the connection and try again.</AppText>
        <Button kind="plain" label="Try again" disabled={messages.isFetching} onPress={() => void messages.refetch()} />
      </>
    );
  }
  const { permission, isStandIn } = messages.data;
  switch (permission) {
    case 'on':
      return (
        <>
          <AppText>Messages are on for this phone.</AppText>
          {isStandIn ? (
            <AppText color={colors.quiet}>This is a practice version, so they arrive on the test page on the computer, not on this phone.</AppText>
          ) : (
            <SettingsLink />
          )}
        </>
      );
    case 'not_asked':
      return (
        <>
          <AppText>Messages are off.</AppText>
          <Button label="Turn on messages" disabled={turnOn.isPending} onPress={() => turnOn.mutate()} />
        </>
      );
    case 'refused':
      return (
        <>
          <AppText>{"Messages are off. You can turn them on in the phone's settings."}</AppText>
          <SettingsLink />
        </>
      );
    case 'impossible':
      return <AppText>Messages are off. This version of the app cannot get them.</AppText>;
  }
}

const SettingsLink = () => <TextLink label="Open the phone's settings" onPress={() => void Linking.openSettings()} />;
