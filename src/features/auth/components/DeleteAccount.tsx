import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { Question } from '@/components/Question';

import { useDeleteMyAccount } from '../hooks';
import { notDeleted } from '../wording';

/** Both app stores ask for this. What happens to whose data is in section 7 of docs/SPEC.md. */
export function DeleteAccount() {
  const [asking, setAsking] = useState(false);
  const remove = useDeleteMyAccount();
  return (
    <Section title="Delete account">
      <AppText>This deletes your login, name, email and phone number. The students&apos; lessons and attendance stay with the school.</AppText>
      {remove.error && (
        <AppText accessibilityRole="alert" weight="medium">
          {notDeleted(remove.error)}
        </AppText>
      )}
      <Button kind="plain" label={remove.isPending ? 'Deleting' : 'Delete my account'} disabled={remove.isPending} onPress={() => setAsking(true)} />
      {asking && (
        <Question
          title="Delete your account?"
          message="You will be signed out and get no more messages. Only the school can add you again."
          yes="Delete my account"
          no="Keep my account"
          onYes={() => {
            setAsking(false);
            remove.mutate();
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </Section>
  );
}
