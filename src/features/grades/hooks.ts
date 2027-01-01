import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from './api';
import type { Course } from './types';

// Under "student", so that whatever loads the student page again loads this as well.
const coursesKey = (studentId: string) => ['student', studentId, 'grades'] as const;

export const useCourses = (studentId: string) => useQuery({ queryKey: coursesKey(studentId), queryFn: () => api.getCourses(studentId) });

// The same for a parent, under "child", which pulling a parent screen down loads again.
export const useChildCourses = (childId: string) => useQuery({ queryKey: ['child', childId, 'grades'], queryFn: () => api.getCourses(childId) });

// Under "students", so that whatever loads the list of students again loads this as well.
const LOW = ['students', 'low-grades'] as const;

/** Only for an admin: nobody else may ask. */
export const useLowGrades = () => useQuery({ queryKey: LOW, queryFn: api.getLowGrades });

export type GradeChange = { do: 'save'; input: api.GradeInput; saveId: string } | { do: 'delete'; gradeId: string };

/** Saves or deletes today's grade. It answers once the student's school classes are as they are now. */
export function useChangeGrade(studentId: string) {
  const client = useQueryClient();
  const loadElsewhere = () => {
    void client.invalidateQueries({ queryKey: ['child', studentId, 'grades'] }); // it may be this teacher's own child
    void client.invalidateQueries({ queryKey: LOW });
  };
  return useMutation({
    mutationFn: async (change: GradeChange): Promise<Course[] | null> => {
      await (change.do === 'save' ? api.saveGrade(change.input, change.saveId) : api.deleteGrade(studentId, change.gradeId));
      // From here on it is done, so a connection that drops now is no reason to say "Not saved".
      return api.getCourses(studentId).catch(() => null);
    },
    onSuccess: async (courses) => {
      await client.cancelQueries({ queryKey: coursesKey(studentId) }); // an older answer must not overwrite this one
      if (courses) client.setQueryData(coursesKey(studentId), courses);
      else void client.invalidateQueries({ queryKey: coursesKey(studentId) });
      loadElsewhere();
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: coursesKey(studentId) }); // it may have arrived after all
      loadElsewhere();
    },
  });
}
