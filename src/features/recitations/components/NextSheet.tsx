import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { colors } from '@/theme';

import { ALL_QUARTERS, juzChoices, withFirstPage, sinceText, type Draft, type FormFor } from '../form';
import type { NextPortion } from '../wording';
import { AyahSheet } from './AyahSheet';
import { DaySheet } from './DaySheet';
import { JuzPicker } from './JuzPicker';
import { Pages } from './Pages';
import { Quarters } from './Quarters';

type Props = {
  form: FormFor;
  draft: Draft;
  /** What is next as it stands, to start from. */
  next: NextPortion | null;
  onChoose: (next: NextPortion) => void;
  onClose: () => void;
};

/** Changes what comes next, with the same controls as the form itself. */
export function NextSheet({ form, draft, next, onChoose, onClose }: Props) {
  switch (form.part.kind) {
    case 'sabaq':
      return (
        <AyahSheet
          title="Where does the next sabaq start?"
          value={next?.start_surah != null && next.start_ayah != null ? { surah: next.start_surah, ayah: next.start_ayah } : draft.end}
          onChoose={({ surah, ayah }) =>
            onChoose({ kind: 'sabaq', start_surah: surah, start_ayah: ayah, end_surah: null, end_ayah: null, is_repeat: false })
          }
          onClose={onClose}
        />
      );
    case 'sabaq_para':
      return <NextPages next={next} onChoose={onChoose} onClose={onClose} />;
    case 'dhor':
      return <NextQuarters form={form} next={next} onChoose={onChoose} onClose={onClose} />;
    case 'juz_test':
      return <TestSheet form={form} juz={next?.juz ?? draft.juz} dueOn={next?.due_on ?? null} onChoose={onChoose} onClose={onClose} />;
  }
}

type PartProps = Pick<Props, 'next' | 'onChoose' | 'onClose'>;

function NextPages({ next, onChoose, onClose }: PartProps) {
  const [pages, setPages] = useState({ juz: next?.juz ?? null, page_from: next?.page_from ?? null, page_to: next?.page_to ?? null });
  const { juz, page_from, page_to } = pages;
  const ready = juz !== null && page_from !== null && (page_to === null || page_to >= page_from);
  return (
    <Sheet
      title="Next sabaq para"
      onClose={onClose}
      footer={<Button label="Done" disabled={!ready} onPress={() => onChoose({ kind: 'sabaq_para', ...pages, is_repeat: false })} />}>
      <Pages
        juz={juz}
        from={page_from}
        to={page_to}
        emptyLast="Latest sabaq"
        onJuz={(chosen) => setPages({ ...pages, juz: chosen })}
        onFrom={(page) => setPages({ ...pages, ...withFirstPage(pages, page) })}
        onTo={(page) => setPages({ ...pages, page_to: page })}
      />
      {page_to !== null && <Button kind="plain" label="Up to the latest sabaq" onPress={() => setPages({ ...pages, page_to: null })} />}
    </Sheet>
  );
}

function NextQuarters({ form, next, onChoose, onClose }: PartProps & { form: FormFor }) {
  const [portion, setPortion] = useState({ juz: next?.juz ?? null, quarters: next?.quarters ?? [] });
  const { juz, quarters } = portion;
  return (
    <Sheet
      title="Next dhor"
      onClose={onClose}
      footer={
        <Button label="Done" disabled={juz === null || quarters.length === 0} onPress={() => onChoose({ kind: 'dhor', juz, quarters, is_repeat: false })} />
      }>
      <Quarters {...portion} choices={juzChoices(form)} onChange={setPortion} />
    </Sheet>
  );
}

type TestProps = {
  form: FormFor;
  juz: number | null;
  dueOn: string | null;
  /** A repeat after a Fail, which may be left without a date for now. */
  again?: boolean;
  onChoose: (test: NextPortion) => void;
  onClose: () => void;
};

/** Books a juz test: which juz, always the full juz, and which day. */
export function TestSheet({ form, juz: asked, dueOn, again = false, onChoose, onClose }: TestProps) {
  const [juz, setJuz] = useState(asked);
  const book = (due_on: string | null) => juz !== null && onChoose({ kind: 'juz_test', juz, quarters: ALL_QUARTERS, is_repeat: again, due_on });
  if (juz === null) {
    return (
      <Sheet title="Book a test on which juz?" onClose={onClose}>
        <JuzPicker choices={juzChoices(form).map((choice) => ({ juz: choice.juz, caption: sinceText(choice) }))} chosen={null} onChoose={setJuz} />
      </Sheet>
    );
  }
  return (
    <DaySheet
      title={again ? `When is Juz ${juz} tested again?` : `When is the test on Juz ${juz}?`}
      today={form.today}
      direction="later"
      chosen={dueOn}
      onChoose={book}
      onClose={onClose}>
      {again ? (
        <Button kind="plain" label="No date yet" onPress={() => book(null)} />
      ) : (
        <Button kind="plain" label="Another juz" onPress={() => setJuz(null)} />
      )}
      <AppText variant="label" color={colors.quiet}>
        Tap a day
      </AppText>
    </DaySheet>
  );
}
