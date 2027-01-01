// What an admin is told about the day. The names are the database's own.

/** What is still to be entered for one class today. */
export type ClassProgress = {
  class_id: string;
  class: string;
  /** As parents see them. */
  teachers: string[];
  /** How many students have no attendance. */
  no_attendance: number;
  /** The names of those who are here, as far as we know, and have nothing recorded. */
  no_lesson: string[];
};

export type Today = {
  /** Empty on a day without school. */
  classes: ClassProgress[];
  /** The name of the school break that today is in. */
  school_break: string | null;
};
