import { useQuery } from '@tanstack/react-query';

import * as api from './api';

/** Only for an admin: nobody else may ask. Under "students", so that whatever loads the list of students again loads this as well. */
export const useWarnings = () => useQuery({ queryKey: ['students', 'early-warnings'], queryFn: api.getWarnings });
