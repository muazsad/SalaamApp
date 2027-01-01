import { TabbedView } from '@/components/TabbedView';
import { useRememberView } from '@/features/auth/hooks';
import { ChosenChild } from '@/features/children/components/ChosenChild';

// The view opens on the daily record, and the back button of an Android phone returns to it.
export const unstable_settings = { anchor: 'record/index' };

/** Every screen in this folder is for parents only. The guard is in AppStack. */
export default function ParentLayout() {
  useRememberView('parent');
  return (
    <ChosenChild>
      <TabbedView
        tabs={[
          { name: 'record', href: '/parent/record', label: 'Daily record' },
          { name: 'progress', href: '/parent/progress', label: 'Progress' },
          { name: 'grades', href: '/parent/grades', label: 'Grades' },
        ]}
      />
    </ChosenChild>
  );
}
