// The daily summary of section 16 of the spec. The database works it out, and answers only an admin.
import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

import type { Today } from './types';

export async function getToday(today: Day): Promise<Today> {
  const [classes, breaks] = await Promise.all([
    supabase.rpc('class_progress'),
    supabase.from('school_breaks').select('name').lte('starts_on', today).gte('ends_on', today).order('starts_on').limit(1),
  ]);
  return { classes: rows(classes), school_break: rows(breaks)[0]?.name ?? null };
}
