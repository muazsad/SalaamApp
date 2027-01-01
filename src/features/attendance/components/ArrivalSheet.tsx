import { useState } from 'react';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { clockText } from '@/lib/times';

type Props = {
  name: string;
  /** What the sheet starts at, such as "08:25:00". */
  time: string;
  /** What the school's clock says now. Null for an earlier day, of which every time has come. */
  latest: string | null;
  onChoose: (time: string | null) => void;
  onClose: () => void;
};

const two = (n: number) => String(n).padStart(2, '0');

/** Corrects the time that a late student arrived, or takes it out when nobody knows it. */
export function ArrivalSheet({ name, time: asked, latest, onChoose, onClose }: Props) {
  const time = latest !== null && asked > latest ? latest : asked;
  const [hour, setHour] = useState(Number(time.slice(0, 2)));
  const [minute, setMinute] = useState(Number(time.slice(3, 5)));
  const chosen = `${two(hour)}:${two(minute)}:00`;
  const isToCome = latest !== null && chosen > latest;
  const choose = (arrived_at: string | null) => {
    onChoose(arrived_at);
    onClose();
  };
  return (
    <Sheet title={`When did ${name} arrive?`} onClose={onClose} footer={<Button label={isToCome ? 'That time has not come yet' : `Arrived at ${clockText(chosen)}`} disabled={isToCome} onPress={() => choose(chosen)} />}>
      <Stepper label="Hour" value={hour} say={(value) => clockText(`${value}:00`).replace(':00', '')} min={0} max={23} onChange={(value) => value !== null && setHour(value)} />
      <Stepper label="Minutes" value={minute} say={two} min={0} max={59} keypad onChange={(value) => value !== null && setMinute(value)} />
      <Button kind="plain" label="The time is not known" onPress={() => choose(null)} />
    </Sheet>
  );
}
