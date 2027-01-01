import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';

import { useSignInWithPassword } from '../hooks';
import { emailInput } from '../rules';
import { NOT_AN_EMAIL, notSignedIn, WRONG_PASSWORD } from '../wording';
import { EmailField } from './EmailField';
import { Field } from '@/components/Field';

/** For the app stores' reviewers. Everyone else signs in with a code. */
export function PasswordStep({ onUseCode }: { onUseCode: () => void }) {
  const signIn = useSignInWithPassword();
  const [text, setText] = useState('');
  const [password, setPassword] = useState('');
  const [emailProblem, setEmailProblem] = useState<string | null>(null);

  const submit = () => {
    const email = emailInput.safeParse(text);
    setEmailProblem(email.success ? null : NOT_AN_EMAIL);
    if (email.success) signIn.mutate({ email: email.data, password });
  };

  return (
    <View>
      <Section>
        <EmailField value={text} onChangeText={setText} problem={emailProblem} />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
          problem={signIn.error && notSignedIn(signIn.error, WRONG_PASSWORD)}
          autoCapitalize="none"
          autoComplete="current-password"
          autoCorrect={false}
          secureTextEntry
        />
        <Button
          label={signIn.isPending ? 'Signing in' : 'Sign in'}
          disabled={signIn.isPending || password === ''}
          onPress={submit}
        />
      </Section>
      <TextLink middle label="Use a code instead" onPress={onUseCode} />
    </View>
  );
}
