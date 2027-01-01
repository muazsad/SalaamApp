import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Header } from '@/components/Header';
import { spacing } from '@/theme';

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
        <Header title="Sign in" line="Use the email address the school has for you." />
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

const styles = StyleSheet.create({ top: { paddingTop: spacing.xl } });
