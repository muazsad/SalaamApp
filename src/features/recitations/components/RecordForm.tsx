import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Question } from '@/components/Question';
import { ResultPicker } from '@/components/ResultPicker';
import { SheetWatcher } from '@/components/Sheet';
import { TextLink } from '@/components/TextLink';
import { useHeadingScrolls, useOneScroll } from '@/components/useStacked';
import { dayText } from '@/lib/dates';
import { colors, spacing } from '@/theme';

import {
  asksForDate,
  edit,
  isChanged,
  juzChoices,
  mayBeFinished,
  missing,
  recited,
  saveInput,
  startDraft,
  whatNext,
  withFirstPage,
  type Draft,
  type FormFor,
  type Press,
  pressOf,
} from '../form';
import type { LessonChange } from '../hooks';
import { recordOf } from '../lesson';
import { changesNext, nextAfterDelete } from '../next';
import type { Part } from '../types';
import { RESULT_WORDS } from '../wording';
import { DetailsPanel, DetailsRow } from './Details';
import { NextSheet, TestSheet } from './NextSheet';
import { Pages } from './Pages';
import { PartTabs } from './PartTabs';
import { Quarters } from './Quarters';
import { SabaqPortion } from './SabaqPortion';

type Props = {
  form: FormFor;
  /** The tabs. Empty for a juz test, which is not part of the daily lesson. */
  parts: readonly Part[];
  /** What was just saved, when there is no room for it at the top of the screen. */
  notice: string | null;
  /** Sends a change. Answers false when it did not get through. */
  send: (change: LessonChange) => Promise<boolean>;
  sending: boolean;
  /** The change that did not get through, until another one does, and why. */
  failed: LessonChange['do'] | null;
  problem: string | null;
  onEdited: (edited: boolean) => void;
  onPart: (part: Part) => void;
  onAddSecondDhor: (() => void) | null;
  onRemoveSecondDhor: (() => void) | null;
  onSaved: (outcome: { finished: number | null }) => void;
  onDeleted: () => void;
};

/** One part of one student's lesson. The lower half is the same for every kind, in the same place. */
export function RecordForm({ form, parts, notice, send, sending, failed, problem, onEdited, onPart, onAddSecondDhor, onRemoveSecondDhor, onSaved, onDeleted }: Props) {
  const { student, part, day, today } = form;
  const [opened, setOpened] = useState(() => startDraft(form));
  const [draft, setDraft] = useState(opened);
  const [tried, setTried] = useState<readonly Draft[]>([]); // what was sent without an answer, and may have arrived
  const [details, setDetails] = useState(false);
  const [sheet, setSheet] = useState<'next' | 'date' | 'delete' | 'book' | null>(null);
  const [sheetsOpen, setSheetsOpen] = useState(0); // also those of the note, the keypad and the pickers
  const watchSheets = useCallback((isOpen: boolean) => setSheetsOpen((open) => open + (isOpen ? 1 : -1)), []);
  const press = useRef<Press | null>(null); // the save that did not get through, for Retry
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const oneScroll = useOneScroll();
  const headingScrolls = useHeadingScrolls();

  const record = recordOf(student, part);
  // Someone else may delete this record and save another one meanwhile. Only the one that was opened
  // here can be deleted here.
  const [openedRecord, setOpenedRecord] = useState(record?.id ?? null);
  const differs = (from: Draft) => [opened, ...tried].some((one) => isChanged(one, from));
  const edited = differs(draft);
  // The list this was opened from may be old: someone else can have recorded this part since. As long as
  // nothing is entered here, the form shows what is saved now. What was entered always stays, and so does
  // everything while something is open over the form, because that may hold what is being entered.
  const saved = startDraft(form);
  if (!edited && !sending && sheet === null && sheetsOpen === 0 && (isChanged(opened, saved) || openedRecord !== (record?.id ?? null))) {
    setOpened(saved);
    setDraft(saved);
    setOpenedRecord(record?.id ?? null);
  }
  const next = whatNext(form, draft);
  const lacks = missing(part, draft);

  const change = (changed: Draft) => {
    setDraft(changed);
    onEdited(differs(changed));
  };

  const save = async (final: Draft) => {
    const input = saveInput(form, final);
    if (input === null) return;
    press.current = pressOf(input, press.current);
    setTried([...tried, final]);
    if (!(await send({ do: 'save', ...press.current }))) return;
    press.current = null;
    onSaved({ finished: mayBeFinished(form, final) ? final.juz : null });
  };

  const pressSave = () => {
    if (next.state === 'ask') setSheet('next');
    else if (asksForDate(next) && draft.ownNext === null) setSheet('date');
    else void save(draft);
  };

  const remove = async () => {
    setSheet(null);
    if (openedRecord === null) return;
    const deleted = recited(part, opened);
    const putBack = deleted !== null && changesNext(day, today) ? nextAfterDelete(deleted) : null;
    if (await send({ do: 'delete', studentId: student.id, recitationId: openedRecord, putBack })) onDeleted();
  };

  const heading = (
    <View style={styles.heading}>
      {notice !== null && (
        <AppText variant="label" color={colors.quiet} accessibilityLiveRegion="polite">
          {notice}
        </AppText>
      )}
      <AppText variant="title" accessibilityRole="header" style={styles.middle}>
        {student.full_name}
      </AppText>
      {day !== today && (
        <AppText variant="label" weight="medium" color={colors.thread} style={styles.middle}>
          {`Earlier day: ${dayText(day)}`}
        </AppText>
      )}
      {part.kind === 'juz_test' ? (
        <AppText variant="heading" color={colors.thread} style={styles.middle}>
          Juz test
        </AppText>
      ) : (
        <PartTabs student={student} parts={parts} current={part} onChoose={onPart} />
      )}
    </View>
  );

  const booked = part.kind === 'juz_test' ? student.next.find(({ kind }) => kind === 'juz_test') : undefined;
  const upper = (
    <>
      {record !== null && (
        <AppText variant="label" color={colors.quiet} style={styles.middle}>
          {`Already recorded: ${RESULT_WORDS[record.result].teachers}. Change it here, or delete it below.`}
        </AppText>
      )}
      {booked?.due_on && record === null && (
        <AppText variant="label" color={colors.quiet} style={styles.middle}>
          {`Booked: Juz ${booked.juz}, ${dayText(booked.due_on)}`}
        </AppText>
      )}
      {part.kind === 'sabaq' && <SabaqPortion student={student} draft={draft} onChange={change} />}
      {part.kind === 'sabaq_para' && (
        <Pages
          juz={draft.juz}
          from={draft.page_from}
          to={draft.page_to}
          emptyLast="Enter"
          onJuz={(juz) => change(edit(draft, { juz }))}
          onFrom={(page) => change(edit(draft, withFirstPage(draft, page)))}
          onTo={(page_to) => change(edit(draft, { page_to }))}
        />
      )}
      {(part.kind === 'dhor' || part.kind === 'juz_test') && (
        <Quarters juz={draft.juz} quarters={draft.quarters} choices={juzChoices(form)} onChange={(portion) => change(edit(draft, portion))} />
      )}
      {onAddSecondDhor && <TextLink middle label="Add a second dhor" onPress={onAddSecondDhor} />}
      {onRemoveSecondDhor && <TextLink middle label="Stop the second dhor" onPress={onRemoveSecondDhor} />}
      {part.kind === 'juz_test' && day === today && record === null && draft.result === null && (
        <Button kind="plain" label={booked ? 'Change the booking' : 'Book a test for another day'} onPress={() => setSheet('book')} />
      )}
      {record !== null && record.id === openedRecord && <Button kind="plain" label="Delete this record" onPress={() => setSheet('delete')} />}
      {details && <DetailsPanel next={next} draft={draft} onChange={change} onChangeNext={() => setSheet('next')} />}
    </>
  );

  const label = sending ? 'Saving' : (lacks ?? (next.state === 'ask' ? 'Choose what is next' : failed === 'save' ? 'Retry' : record && !edited ? 'Saved' : 'Save'));
  const lower = (
    <View style={styles.lower}>
      <DetailsRow next={next} draft={draft} open={details} onPress={() => setDetails(!details)} />
      <ResultPicker value={draft.result} onChange={(result) => change(edit(draft, { result }))} />
      {/* A deletion that failed has arrived after all when the record is gone. */}
      {problem !== null && !(failed === 'delete' && record === null) && (
        <AppText accessibilityRole="alert" weight="medium">
          {problem}
        </AppText>
      )}
      <Button label={label} disabled={sending || lacks !== null || (record !== null && !edited)} onPress={pressSave} />
    </View>
  );

  return (
    <SheetWatcher value={watchSheets}>
      <View style={styles.form} pointerEvents={sending ? 'none' : 'auto'}>
        {!headingScrolls && <View style={styles.fixed}>{heading}</View>}
        <ScrollView
          ref={scroller}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          // Opening the details brings them into view, just above their row.
          onContentSizeChange={() => details && !oneScroll && scroller.current?.scrollToEnd({ animated: true })}>
          {headingScrolls && heading}
          {upper}
          {oneScroll && lower}
        </ScrollView>
        {!oneScroll && <View style={styles.fixedLower}>{lower}</View>}

        {sheet === 'next' && (
          <NextSheet
            form={form}
            draft={draft}
            next={next.state === 'set' ? next.next : null}
            onChoose={(ownNext) => {
              change(edit(draft, { ownNext }));
              setSheet(null);
            }}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet === 'date' && (
          <TestSheet
            form={form}
            juz={draft.juz}
            dueOn={null}
            again
            onChoose={(ownNext) => {
              const dated = edit(draft, { ownNext });
              change(dated);
              setSheet(null);
              void save(dated);
            }}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet === 'book' && (
          <TestSheet
            form={form}
            juz={draft.juz}
            dueOn={booked?.due_on ?? null}
            onChoose={async (test) => {
              setSheet(null);
              if (await send({ do: 'book', studentId: student.id, test })) onSaved({ finished: null });
            }}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet === 'delete' && (
          <Question
            title="Delete this record?"
            message={changesNext(day, today) ? 'The same portion will be next again.' : 'What is next does not change.'}
            yes="Delete"
            no="Keep it"
            onYes={() => void remove()}
            onNo={() => setSheet(null)}
          />
        )}
      </View>
    </SheetWatcher>
  );
}

const styles = StyleSheet.create({
  form: { flex: 1 },
  fixed: { paddingHorizontal: spacing.l },
  heading: { gap: spacing.s },
  middle: { textAlign: 'center' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.l, paddingBottom: spacing.s, gap: spacing.l },
  fixedLower: { paddingHorizontal: spacing.l, paddingTop: spacing.xs, paddingBottom: spacing.m, borderTopWidth: 1, borderColor: colors.wash },
  lower: { gap: spacing.s },
});
