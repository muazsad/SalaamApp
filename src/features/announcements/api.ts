// What the school told a parent. The database decides which ones are for them (migration 0016).

import type { Day } from '@/lib/dates';
import { rows, supabase } from '@/lib/supabase';

export type MyAnnouncement = {
  id: string;
  text: string;
  /** Null for everyone. Otherwise only the classes of their own children. */
  classes: string[] | null;
  posted_on: Day;
  /** Not read yet, and not older than two weeks. */
  is_new: boolean;
};

/** The latest first. */
export async function getAnnouncements(): Promise<MyAnnouncement[]> {
  return rows(await supabase.rpc('my_announcements'));
}

/** Sent again after its answer got lost, it does nothing. */
export async function markRead(id: string): Promise<void> {
  const { error } = await supabase.rpc('read_announcement', { p_id: id });
  if (error) throw error;
}
