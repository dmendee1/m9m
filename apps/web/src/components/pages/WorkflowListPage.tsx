import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Play, Settings, Zap } from 'lucide-react';
import { apiClient } from '../../api/client';
import type { WorkflowDefinition } from '@m9m/shared-types';
import dayjs from 'dayjs';

export function WorkflowListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: workflows = [], isLoading } = useQuery<WorkflowDefinition[]>({
    queryKey: ['workflows'],
    queryFn: () => apiClient.get<WorkflowDefinition[]>('/workflows').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<WorkflowDefinition>('/workflows', {}).then((r) => r.data),
    onSuccess: (wf) => {
      void qc.invalidateQueries({ queryKey: ['workflows'] });
      navigate(`/workflows/${wf.id}/edit`);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiClient.patch(`/workflows/${id}/${active ? 'deactivate' : 'activate'}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflows'] }),
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center">
        <div className="flex items-center gap-2 flex-1">
          <Zap className="text-blue-600" size={22} />
          <h1 className="text-lg font-bold text-gray-900">m9m</h1>
        </div>
        <button
          onClick={() => createMutation.mutate()}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium
            rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={16} />
          New Workflow
        </button>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-6">Workflows</h2>

        {isLoading ? (
          <div className="text-center py-16 text-gray-400">Loading…</div>
        ) : workflows.length === 0 ? (
          <div className="text-center py-16">
            <Zap className="mx-auto mb-3 text-gray-300" size={40} />
            <p className="text-gray-500 text-sm">Workflow байхгүй байна. Шинэ нэмнэ үү.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="bg-white rounded-xl border border-gray-200 px-5 py-4 flex items-center
                  gap-4 hover:border-blue-200 hover:shadow-sm transition-all"
              >
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{wf.name}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {dayjs(wf.updatedAt).format('YYYY-MM-DD HH:mm')} ·{' '}
                    {wf.nodes?.length ?? 0} nodes
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    wf.status === 'active'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {wf.status}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleMutation.mutate({ id: wf.id, active: wf.status === 'active' })}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"
                    title={wf.status === 'active' ? 'Deactivate' : 'Activate'}
                  >
                    <Play size={15} />
                  </button>
                  <button
                    onClick={() => navigate(`/workflows/${wf.id}/edit`)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"
                  >
                    <Settings size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
