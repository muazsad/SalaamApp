import { useQuery } from '@tanstack/react-query';

import { getTexts } from './api';

/** Only for an admin. It loads again after every save on a person's page (`useSave` of features/people). */
export const useTexts = (personId: string) => useQuery({ queryKey: ['texts', personId], queryFn: () => getTexts(personId) });
