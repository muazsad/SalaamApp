-- The school's time zone is always one that phones know too (migration 0005).
begin;
\ir helpers.psql
select plan(13);

select pg_temp.sign_in('admin');
select throws_ok(format('update public.school_settings set time_zone = %L', zone), '22023', null, format('refused: "%s"', zone))
from unnest(array['Mars/Olympus_Mons', 'Eastern', '', 'america/new_york', 'Factory', 'posix/America/New_York', '+05:00']) as zone;
select lives_ok(format('update public.school_settings set time_zone = %L', zone), format('taken: %s', zone))
from unnest(array['America/Chicago', 'Pacific/Honolulu', 'Europe/London', 'America/New_York']) as zone;

select pg_temp.be_owner();
select throws_ok($$ update public.school_settings set time_zone = 'Mars/Olympus_Mons' $$, '22023', null, 'refused for the server too');
select ok(not has_function_privilege('authenticated', 'private.known_time_zone()', 'execute'), 'the rule cannot be called by itself');

select * from finish();
rollback;
