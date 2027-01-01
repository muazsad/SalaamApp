// The made-up school with extra.sql on top. Every day is a school day, in a time zone where it is not late.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { schoolClock } from '../supabase/functions/_shared/dates.ts';
const SETTINGS = "insert into public.school_settings (school_name, time_zone) values ('Made-up Quran School', 'America/New_York');";
const zone = ['America/New_York', 'Asia/Tokyo', 'Europe/London'].find((one) => schoolClock(one) < '22:00' && schoolClock(one) > '09:00');
const seed = readFileSync('supabase/seed.sql', 'utf8');
if (!seed.includes(SETTINGS)) throw new Error('settings');
const sql = seed.replace(SETTINGS, () => `insert into public.school_settings (school_name, time_zone, school_days, starts_at) values ('Made-up Quran School', '${zone}', '{1,2,3,4,5,6,7}', '00:00');`) + readFileSync('phones/extra.sql', 'utf8');
execFileSync('npx', ['supabase', 'db', 'reset', '--no-seed'], { stdio: 'inherit' });
execFileSync('docker', ['exec', '-i', 'supabase_db_controlpad', 'psql', '-U', 'postgres', '-q', '-1', '-v', 'ON_ERROR_STOP=1'], { input: sql, stdio: ['pipe', 'inherit', 'inherit'] });
console.log("seeded", zone); import("../supabase/functions/_shared/dates.ts").then(({ schoolToday }) => import("node:fs").then(({ writeFileSync }) => writeFileSync("phones/today.txt", schoolToday(zone))));
