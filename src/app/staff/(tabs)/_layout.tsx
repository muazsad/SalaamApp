import { TabbedView } from '@/components/TabbedView';

// The view opens on the class, and the back button of an Android phone returns to it.
export const unstable_settings = { anchor: 'record/index' };

/** The screens with the bar at the bottom. Forms and a student's own page open over them. */
export default function StaffTabs() {
  return (
    <TabbedView
      tabs={[
        { name: 'record', href: '/staff/record', label: 'Record' },
        { name: 'students', href: '/staff/students', label: 'Students' },
      ]}
    />
  );
}
