import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createTeam, deleteTeam, getAgents, getTeams, updateTeam } from '../lib/api';

const distributionModes = [
  { value: 'round-robin', label: 'Round-robin' },
  { value: 'sequential', label: 'Sequential' }
];

function TeamCard({ team, allAgents, onSave, onDelete, isSaving, isDeleting }) {
  const [name, setName] = useState(team.name || '');
  const [virtualNumber, setVirtualNumber] = useState(team.virtualNumber || '');
  const [distributionMode, setDistributionMode] = useState(team.distributionMode || 'round-robin');
  const [stickyAgent, setStickyAgent] = useState(Boolean(team.stickyAgent));
  const [agentIds, setAgentIds] = useState((team.agents || []).map((agent) => String(agent._id || agent)));

  useEffect(() => {
    setName(team.name || '');
    setVirtualNumber(team.virtualNumber || '');
    setDistributionMode(team.distributionMode || 'round-robin');
    setStickyAgent(Boolean(team.stickyAgent));
    setAgentIds((team.agents || []).map((agent) => String(agent._id || agent)));
  }, [team]);

  function toggleAgent(agentId) {
    setAgentIds((prev) =>
      prev.includes(agentId) ? prev.filter((id) => id !== agentId) : [...prev, agentId]
    );
  }

  function handleSave() {
    onSave(team._id, {
      name,
      virtualNumber,
      distributionMode,
      stickyAgent,
      agents: agentIds
    });
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-panel/70 p-5">
      <div className="grid gap-3">
        <label className="text-sm text-ink/80">
          <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Team Name</span>
          <input
            className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <label className="text-sm text-ink/80">
          <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Virtual Number (DID)</span>
          <input
            className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            value={virtualNumber}
            onChange={(event) => setVirtualNumber(event.target.value)}
            placeholder="+14155550100"
          />
        </label>

        <label className="text-sm text-ink/80">
          <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Distribution Mode</span>
          <select
            className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            value={distributionMode}
            onChange={(event) => setDistributionMode(event.target.value)}
          >
            {distributionModes.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-2 text-sm text-ink/80">
          <input
            type="checkbox"
            className="h-4 w-4 accent-teal-400"
            checked={stickyAgent}
            onChange={(event) => setStickyAgent(event.target.checked)}
          />
          Sticky Agent
        </label>

        <div>
          <p className="mb-2 text-xs uppercase tracking-[0.15em] text-ink/50">Assigned Agents</p>
          <div className="max-h-44 space-y-2 overflow-auto rounded-xl border border-white/10 bg-slate-900/50 p-3">
            {allAgents.length === 0 && <p className="text-sm text-ink/60">No agents found.</p>}
            {allAgents.map((agent) => {
              const id = String(agent._id);
              return (
                <label key={id} className="flex items-center gap-2 text-sm text-ink/85">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-teal-400"
                    checked={agentIds.includes(id)}
                    onChange={() => toggleAgent(id)}
                  />
                  <span>{agent.name}</span>
                  <span className="text-ink/50">({agent.phone})</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Team'}
          </button>
          <button
            type="button"
            onClick={() => onDelete(team._id)}
            disabled={isDeleting}
            className="rounded-xl border border-rose-400/60 px-4 py-2 text-sm font-medium text-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function TeamsPage() {
  const queryClient = useQueryClient();
  const [createForm, setCreateForm] = useState({
    name: '',
    virtualNumber: '',
    distributionMode: 'round-robin',
    stickyAgent: false,
    agents: []
  });

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: getTeams
  });

  const agentsQuery = useQuery({
    queryKey: ['agents'],
    queryFn: getAgents
  });

  const createTeamMutation = useMutation({
    mutationFn: createTeam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      setCreateForm({
        name: '',
        virtualNumber: '',
        distributionMode: 'round-robin',
        stickyAgent: false,
        agents: []
      });
    }
  });

  const updateTeamMutation = useMutation({
    mutationFn: ({ teamId, payload }) => updateTeam(teamId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    }
  });

  const deleteTeamMutation = useMutation({
    mutationFn: deleteTeam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    }
  });

  const teams = teamsQuery.data || [];
  const agents = agentsQuery.data || [];

  const isLoading = teamsQuery.isLoading || agentsQuery.isLoading;
  const loadError = teamsQuery.error?.message || agentsQuery.error?.message || null;

  const teamCountLabel = useMemo(() => `${teams.length} total`, [teams.length]);

  function toggleCreateAgent(agentId) {
    setCreateForm((prev) => ({
      ...prev,
      agents: prev.agents.includes(agentId)
        ? prev.agents.filter((id) => id !== agentId)
        : [...prev.agents, agentId]
    }));
  }

  function submitCreateTeam(event) {
    event.preventDefault();
    createTeamMutation.mutate({
      name: createForm.name,
      virtualNumber: createForm.virtualNumber,
      distributionMode: createForm.distributionMode,
      stickyAgent: createForm.stickyAgent,
      agents: createForm.agents
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Manage Teams</h2>
        <p className="mt-2 text-ink/70">
          Create teams, assign Plivo DID numbers, map agents, and control distribution behavior.
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold">Create Team</h3>
          <span className="text-sm text-ink/60">{teamCountLabel}</span>
        </div>

        <form className="grid gap-4" onSubmit={submitCreateTeam}>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm text-ink/80">
              <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Team Name</span>
              <input
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
                value={createForm.name}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
              />
            </label>

            <label className="text-sm text-ink/80">
              <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Virtual Number (DID)</span>
              <input
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
                placeholder="+14155550100"
                value={createForm.virtualNumber}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, virtualNumber: event.target.value }))
                }
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm text-ink/80">
              <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Distribution Mode</span>
              <select
                className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
                value={createForm.distributionMode}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, distributionMode: event.target.value }))
                }
              >
                {distributionModes.map((mode) => (
                  <option key={mode.value} value={mode.value}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-2 self-end text-sm text-ink/80">
              <input
                type="checkbox"
                className="h-4 w-4 accent-teal-400"
                checked={createForm.stickyAgent}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, stickyAgent: event.target.checked }))
                }
              />
              Sticky Agent
            </label>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.15em] text-ink/50">Assign Agents</p>
            <div className="max-h-40 space-y-2 overflow-auto rounded-xl border border-white/10 bg-slate-900/50 p-3">
              {agents.map((agent) => {
                const agentId = String(agent._id);
                return (
                  <label key={agentId} className="flex items-center gap-2 text-sm text-ink/85">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-teal-400"
                      checked={createForm.agents.includes(agentId)}
                      onChange={() => toggleCreateAgent(agentId)}
                    />
                    <span>{agent.name}</span>
                    <span className="text-ink/50">({agent.phone})</span>
                  </label>
                );
              })}
              {agents.length === 0 && <p className="text-sm text-ink/60">No agents found.</p>}
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={createTeamMutation.isPending}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {createTeamMutation.isPending ? 'Creating...' : 'Create Team'}
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold">All Teams</h3>
          {isLoading && <span className="text-sm text-ink/60">Loading...</span>}
        </div>

        {loadError && (
          <p className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
            Failed to load teams: {loadError}
          </p>
        )}

        {!isLoading && !loadError && teams.length === 0 && (
          <p className="rounded-xl border border-white/10 bg-panel/70 px-4 py-3 text-sm text-ink/70">
            No teams created yet.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((team) => (
            <TeamCard
              key={team._id}
              team={team}
              allAgents={agents}
              isSaving={updateTeamMutation.isPending}
              isDeleting={deleteTeamMutation.isPending}
              onSave={(teamId, payload) => updateTeamMutation.mutate({ teamId, payload })}
              onDelete={(teamId) => deleteTeamMutation.mutate(teamId)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
