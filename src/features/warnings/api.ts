// The early warnings of section 15 of the spec. The database works them out, and answers only an admin.
import { rows, supabase } from '@/lib/supabase';

import type { Warning } from './types';

/** In order of name. */
export const getWarnings = async (): Promise<Warning[]> => rows(await supabase.rpc('early_warnings'));
