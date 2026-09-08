import {useMutation} from '@tanstack/react-query';
import {searchRag} from '../api/ai';

export function useRagSearch() {
  return useMutation({
    mutationFn: (question: string) => searchRag(question),
  });
}
