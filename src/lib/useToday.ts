import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { now, onClockChange } from './clock';
import { schoolToday, type Day } from './dates';

/** Today at the school, also when the app stays open past midnight. */
export function useToday(timeZone: string): Day {
  const [today, setToday] = useState(() => schoolToday(timeZone, now()));
  useEffect(() => {
    const check = () => setToday(schoolToday(timeZone, now()));
    const timer = setInterval(check, 60_000);
    const listener = AppState.addEventListener('change', check);
    const stop = onClockChange(check);
    return () => {
      clearInterval(timer);
      listener.remove();
      stop();
    };
  }, [timeZone]);
  return today;
}
