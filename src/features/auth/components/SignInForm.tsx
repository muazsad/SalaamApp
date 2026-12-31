import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

import { useSendCode } from '../hooks';
import { CodeStep } from './CodeStep';
import { EmailStep } from './EmailStep';
import { PasswordStep } from './PasswordStep';

/** An email, then the 6-digit code sent to it. */
export function SignInForm() {
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const sendCode = useSendCode();

  return (
    <>
      <View style={styles.top}>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          ControlPad
        </AppText>
        <AppText color={colors.quiet}>Sign in with the email address the school has for you.</AppText>
      </View>
      {step === 'email' && (
        <EmailStep
          startWith={email}
          onSend={(typed) => {
            setEmail(typed);
            // Move on without waiting. The server takes longer over an email it knows, and a wait
            // on screen would give that away.
            sendCode.mutate(typed);
            setStep('code');
          }}
          onUsePassword={() => setStep('password')}
        />
      )}
      {step === 'code' && (
        <CodeStep
          email={email}
          sendProblem={sendCode.error}
          onSendAgain={() => sendCode.mutate(email)}
          onChangeEmail={() => setStep('email')}
        />
      )}
      {step === 'password' && <PasswordStep onUseCode={() => setStep('email')} />}
    </>
  );
}

const styles = StyleSheet.create({ top: { gap: spacing.xs, paddingTop: spacing.xl } });
