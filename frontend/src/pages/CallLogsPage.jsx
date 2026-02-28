import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCallLogs, getTeams } from '../lib/api';

function formatDuration(secondsValue) {
  const total = Number(secondsValue || 0);
  const safe = Number.isFinite(total) ? total : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTimestamp(value) {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleString();
}

export default function CallLogsPage() {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    teamId: ''
  });
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    teamId: ''
  });

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: getTeams
  });

  const callLogsQuery = useQuery({
    queryKey: ['call-logs', appliedFilters],
    queryFn: () => getCallLogs(appliedFilters)
  });

  const teams = teamsQuery.data || [];
  const callLogs = callLogsQuery.data || [];

  const isLoading = teamsQuery.isLoading || callLogsQuery.isLoading;
  const loadError = teamsQuery.error?.message || callLogsQuery.error?.message || null;

  const summaryLabel = useMemo(() => `${callLogs.length} calls`, [callLogs.length]);

  function applyFilters(event) {
    event.preventDefault();
    setAppliedFilters({ ...filters });
  }

  function resetFilters() {
    const empty = { startDate: '', endDate: '', teamId: '' };
    setFilters(empty);
    setAppliedFilters(empty);
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Call Logs</h2>
        <p className="mt-2 text-ink/70">
          Review caller details, answering agent, duration, status, recording, and timestamps.
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <form className="grid gap-4 md:grid-cols-4" onSubmit={applyFilters}>
          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Start Date</span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, startDate: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">End Date</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, endDate: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Team</span>
            <select
              value={filters.teamId}
              onChange={(event) => setFilters((prev) => ({ ...prev, teamId: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            >
              <option value="">All teams</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-ink/85"
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-panel/70">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="text-lg font-semibold">History</h3>
          <span className="text-sm text-ink/60">{isLoading ? 'Loading...' : summaryLabel}</span>
        </div>

        {loadError && (
          <p className="m-4 rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
            Failed to load call logs: {loadError}
          </p>
        )}

        {!loadError && !isLoading && callLogs.length === 0 && (
          <p className="m-4 rounded-xl border border-white/10 bg-slate-900/40 px-4 py-3 text-sm text-ink/70">
            No call logs found for the selected filters.
          </p>
        )}

        {!loadError && callLogs.length > 0 && (
          <div className="overflow-auto">
            <table className="min-w-full divide-y divide-white/10 text-sm">
              <thead className="bg-white/5 text-left text-ink/70">
                <tr>
                  <th className="px-4 py-3">Caller Number</th>
                  <th className="px-4 py-3">Agent Answered</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Recording</th>
                  <th className="px-4 py-3">Call Status</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Team</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {callLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-4 py-3 font-medium">{log.callerNumber || '-'}</td>
                    <td className="px-4 py-3">{log.agentAnswered || log.answeredBy || '-'}</td>
                    <td className="px-4 py-3">{formatDuration(log.duration)}</td>
                    <td className="px-4 py-3">
                      {log.recordingUrl ? (
                        <audio controls preload="none" className="h-9 w-48">
                          <source src={log.recordingUrl} />
                          Your browser does not support audio.
                        </audio>
                      ) : (
                        <span className="text-ink/50">No recording</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-accent">{log.callStatus || '-'}</td>
                    <td className="px-4 py-3">{formatTimestamp(log.eventTimestamp)}</td>
                    <td className="px-4 py-3">{log.teamName || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
