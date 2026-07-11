import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiClient } from '../api/client';
import type { NodeDefinition } from '@m9m/shared-types';

/** Shared query for the node registry — used by the palette and inspector. */
export function useNodeDefinitions() {
  const query = useQuery<NodeDefinition[]>({
    queryKey: ['nodes'],
    queryFn: () => apiClient.get<NodeDefinition[]>('/nodes').then((r) => r.data),
    staleTime: 1000 * 60 * 10,
  });

  const byType = useMemo(() => {
    const map = new Map<string, NodeDefinition>();
    for (const def of query.data ?? []) map.set(def.type, def);
    return map;
  }, [query.data]);

  return { ...query, definitions: query.data ?? [], byType };
}
