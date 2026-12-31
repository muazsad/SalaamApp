import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';

type Props = {
  label: string;
  /** What is still missing, shown on the button instead of the label. */
  lacks?: string | null;
  edited: boolean;
  saving: boolean;
  /** Why the last try was not saved. */
  problem: string | null;
  onSave: () => void;
  onCancel?: () => void;
};

/** The end of every Manage form. */
export function SaveArea({ label, lacks = null, edited, saving, problem, onSave, onCancel }: Props) {
  return (
    <>
      {problem !== null && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button label={saving ? 'Saving' : (lacks ?? label)} disabled={saving || !edited || lacks !== null} onPress={onSave} />
      {onCancel && <Button kind="plain" label="Cancel" disabled={saving} onPress={onCancel} />}
    </>
  );
}
