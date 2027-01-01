import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';
import { colors } from '@/theme';

import { useSignInWithCode } from '../hooks';
import { codeInput, digitsOfCode } from '../rules';
import { CODE_ANSWER, codeNotSent, NOT_A_CODE, notSignedIn, WRONG_CODE } from '../wording';
import { Field } from '@/components/Field';

/** Supabase sends one email a minute to the same address, and ignores the rest. */
const WAIT_BEFORE_NEXT_CODE = 60 * 1000;

type Props = {
  email: string;
  /** Why no code was asked for. Null while waiting, and after the usual answer. */
  sendProblem: Error | null;
  onSendAgain: () => void;
  onChangeEmail: () => void;
};

export function CodeStep({ email, sendProblem, onSendAgain, onChangeEmail }: Props) {
  const signIn = useSignInWithCode();
  const [code, setCode] = useState('');
  const [incomplete, setIncomplete] = useState(false);
  const [timesSent, setTimesSent] = useState(1);
  const [waitedFor, setWaitedFor] = useState(0); // the send whose minute has passed

  useEffect(() => {
    const timer = setTimeout(() => setWaitedFor(timesSent), WAIT_BEFORE_NEXT_CODE);
    return () => clearTimeout(timer);
  }, [timesSent]);

  const submit = () => {
    const input = codeInput.safeParse(code);
    setIncomplete(!input.success);
    if (input.success) signIn.mutate({ email, code: input.data });
  };
  const sendAgain = () => {
    setTimesSent(timesSent + 1);
    onSendAgain();
  };

  const canSendAgain = sendProblem !== null || waitedFor === timesSent;
  const problem = incomplete ? NOT_A_CODE : signIn.error && notSignedIn(signIn.error, WRONG_CODE);
  return (
    <View>
      <Section>
        <AppText accessibilityRole="alert">{sendProblem ? codeNotSent(sendProblem) : CODE_ANSWER}</AppText>
        <AppText color={colors.quiet}>{email}</AppText>
        <Field
          label="6-digit code"
          value={code}
          onChangeText={(text) => setCode(digitsOfCode(text))}
          onSubmitEditing={submit}
          problem={problem}
          autoComplete="one-time-code"
          autoFocus
          inputMode="numeric"
        />
        <Button label={signIn.isPending ? 'Signing in' : 'Sign in'} disabled={signIn.isPending} onPress={submit} />
      </Section>
      <TextLink
        label={canSendAgain ? 'Send a new code' : 'You can send a new code after a minute'}
        disabled={!canSendAgain}
        onPress={sendAgain}
      />
      <TextLink label="Use another email" onPress={onChangeEmail} />
    </View>
  );
}
