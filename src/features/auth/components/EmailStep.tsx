import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';

import { emailInput } from '../rules';
import { NOT_AN_EMAIL } from '../wording';
import { EmailField } from './EmailField';

type Props = { startWith: string; onSend: (email: string) => void; onUsePassword: () => void };

export function EmailStep({ startWith, onSend, onUsePassword }: Props) {
  const [text, setText] = useState(startWith);
  const [problem, setProblem] = useState<string | null>(null);

  const send = () => {
    const email = emailInput.safeParse(text);
    setProblem(email.success ? null : NOT_AN_EMAIL);
    if (email.success) onSend(email.data);
  };

  return (
    <View>
      <Section>
        <EmailField value={text} onChangeText={setText} onSubmitEditing={send} problem={problem} />
        <Button label="Send me a code" onPress={send} />
      </Section>
      <TextLink middle label="Use a password instead" onPress={onUsePassword} />
    </View>
  );
}
