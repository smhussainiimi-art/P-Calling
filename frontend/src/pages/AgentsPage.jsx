import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createAgent, deleteAgent, getAgents } from '../lib/api';

export default function AgentsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    isAvailable: true
  });

  const agentsQuery = useQuery({
    queryKey: ['agents'],
    queryFn: getAgents
  });

  const createAgentMutation = useMutation({
    mutationFn: createAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      setForm({
        name: '',
        phone: '',
        isAvailable: true
      });
    }
  });

  const deleteAgentMutation = useMutation({
    mutationFn: deleteAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    }
  });

  const agents = agentsQuery.data || [];
  const errorMessage = agentsQuery.error?.message || createAgentMutation.error?.message || deleteAgentMutation.error?.message;

  function submit(event) {
    event.preventDefault();
    createAgentMutation.mutate(form);
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Manage Agents</h2>
        <p className="mt-2 text-ink/70">Create agents and manage their availability from live backend data.</p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <h3 className="mb-4 text-xl font-semibold">Add Agent</h3>
        <form className="grid gap-4 md:grid-cols-4" onSubmit={submit}>
          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Name</span>
            <input
              required
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Phone</span>
            <input
              required
              value={form.phone}
              onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="inline-flex items-center gap-2 self-end text-sm text-ink/80">
            <input
              type="checkbox"
              className="h-4 w-4 accent-teal-400"
              checked={form.isAvailable}
              onChange={(event) => setForm((prev) => ({ ...prev, isAvailable: event.target.checked }))}
            />
            Available
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={createAgentMutation.isPending}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {createAgentMutation.isPending ? 'Adding...' : 'Add Agent'}
            </button>
          </div>
        </form>
      </section>

      {errorMessage && (
        <p className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
          {errorMessage}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-panel/70">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-white/5 text-left text-ink/70">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {agents.map((agent) => (
              <tr key={agent._id}>
                <td className="px-4 py-3 font-medium">{agent.name}</td>
                <td className="px-4 py-3">{agent.phone}</td>
                <td className="px-4 py-3 text-accent">{agent.isAvailable ? 'Available' : 'Unavailable'}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => deleteAgentMutation.mutate(agent._id)}
                    disabled={deleteAgentMutation.isPending}
                    className="rounded-xl border border-rose-400/60 px-3 py-2 text-sm font-medium text-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {!agentsQuery.isLoading && agents.length === 0 && (
              <tr>
                <td className="px-4 py-3 text-ink/60" colSpan={4}>
                  No agents found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
