import { TabbedView } from '@/components/TabbedView';
import { useIsAdmin } from '@/features/auth/hooks';

// The view opens on the class, and the back button of an Android phone returns to it.
export const unstable_settings = { anchor: 'record/index' };

const TABS = [
  { name: 'record', href: '/staff/record', label: 'Record' },
  { name: 'students', href: '/staff/students', label: 'Students' },
] as const;
const ADMIN_TABS = [
  ...TABS,
  { name: 'summary', href: '/staff/summary', label: 'Summary' },
  { name: 'manage', href: '/staff/manage', label: 'Manage' },
] as const;

/** The screens with the bar at the bottom. Forms and a student's own page open over them. */
export default function StaffTabs() {
  return <TabbedView tabs={useIsAdmin() ? ADMIN_TABS : TABS} />;
}
