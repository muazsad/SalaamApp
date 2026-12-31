import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { schoolToday, type Day } from './dates';

/** Today at the school, also when the app stays open past midnight. */
export function useToday(timeZone: string): Day {
  const [today, setToday] = useState(() => schoolToday(timeZone));
  useEffect(() => {
    const check = () => setToday(schoolToday(timeZone));
    const timer = setInterval(check, 60_000);
    const listener = AppState.addEventListener('change', check);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [timeZone]);
  return today;
}
