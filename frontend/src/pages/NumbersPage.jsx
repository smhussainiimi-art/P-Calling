import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  assignVirtualNumber,
  buyVirtualNumber,
  getOwnedVirtualNumbers,
  getTeams,
  searchVirtualNumbers
} from '../lib/api';

export default function NumbersPage() {
  const queryClient = useQueryClient();
  const [searchForm, setSearchForm] = useState({
    countryIso: 'US',
    areaCode: '',
    type: 'local'
  });
  const [searchParams, setSearchParams] = useState({
    countryIso: 'US',
    areaCode: '',
    type: 'local'
  });
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: getTeams
  });

  const availableNumbersQuery = useQuery({
    queryKey: ['virtual-numbers-search', searchParams],
    queryFn: () => searchVirtualNumbers(searchParams)
  });

  const ownedNumbersQuery = useQuery({
    queryKey: ['owned-virtual-numbers'],
    queryFn: getOwnedVirtualNumbers
  });

  const buyMutation = useMutation({
    mutationFn: buyVirtualNumber,
    onSuccess: () => {
      setErrorMessage('');
      setMessage('Number purchased successfully.');
      queryClient.invalidateQueries({ queryKey: ['owned-virtual-numbers'] });
    },
    onError: (error) => {
      setMessage('');
      setErrorMessage(error.message);
    }
  });

  const assignMutation = useMutation({
    mutationFn: ({ numberId, teamId }) => assignVirtualNumber(numberId, teamId),
    onSuccess: () => {
      setErrorMessage('');
      setMessage('Number assignment updated.');
      queryClient.invalidateQueries({ queryKey: ['owned-virtual-numbers'] });
    },
    onError: (error) => {
      setMessage('');
      setErrorMessage(error.message);
    }
  });

  const teams = teamsQuery.data || [];
  const availableNumbers = availableNumbersQuery.data || [];
  const ownedNumbers = ownedNumbersQuery.data || [];

  function submitSearch(event) {
    event.preventDefault();
    setSearchParams({ ...searchForm });
  }

  function buyNumber(number, countryIso, areaCode, type, teamId) {
    buyMutation.mutate({
      number,
      countryIso,
      areaCode,
      type,
      teamId: teamId || null
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Virtual Numbers</h2>
        <p className="mt-2 text-ink/70">
          Search available Plivo DIDs, buy numbers, and assign each number to a team.
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <h3 className="mb-4 text-xl font-semibold">Search Available Numbers</h3>
        <form className="grid gap-4 md:grid-cols-4" onSubmit={submitSearch}>
          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Country</span>
            <input
              value={searchForm.countryIso}
              onChange={(event) =>
                setSearchForm((prev) => ({ ...prev, countryIso: event.target.value.toUpperCase() }))
              }
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Area Code</span>
            <input
              value={searchForm.areaCode}
              onChange={(event) => setSearchForm((prev) => ({ ...prev, areaCode: event.target.value }))}
              placeholder="415"
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            />
          </label>

          <label className="text-sm text-ink/80">
            <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-ink/50">Type</span>
            <select
              value={searchForm.type}
              onChange={(event) => setSearchForm((prev) => ({ ...prev, type: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
            >
              <option value="local">Local</option>
              <option value="tollfree">Toll-Free</option>
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900"
            >
              Search
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <h3 className="mb-4 text-xl font-semibold">Available Results</h3>
        {availableNumbersQuery.isLoading && <p className="text-sm text-ink/60">Loading numbers...</p>}
        {!availableNumbersQuery.isLoading && availableNumbers.length === 0 && (
          <p className="text-sm text-ink/60">No numbers found for this search.</p>
        )}

        <div className="space-y-3">
          {availableNumbers.map((item) => (
            <article
              key={item.number}
              className="grid gap-3 rounded-xl border border-white/10 bg-slate-900/40 p-4 md:grid-cols-5 md:items-center"
            >
              <div className="text-sm">
                <p className="font-semibold">{item.number}</p>
                <p className="text-ink/60">{item.region || item.countryIso}</p>
              </div>
              <div className="text-sm text-ink/70">{item.type}</div>
              <div className="md:col-span-2">
                <select
                  defaultValue=""
                  className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
                  onChange={(event) => {
                    const selectedTeamId = event.target.value;
                    if (!selectedTeamId) {
                      return;
                    }
                    buyNumber(item.number, item.countryIso, searchParams.areaCode, item.type, selectedTeamId);
                    event.target.value = '';
                  }}
                >
                  <option value="">Buy and assign to team...</option>
                  {teams.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => buyNumber(item.number, item.countryIso, searchParams.areaCode, item.type, null)}
                  disabled={buyMutation.isPending}
                  className="rounded-xl border border-white/20 px-3 py-2 text-sm font-medium text-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {buyMutation.isPending ? 'Buying...' : 'Buy Only'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-panel/70">
        <div className="border-b border-white/10 px-4 py-3">
          <h3 className="text-xl font-semibold">Owned Numbers</h3>
        </div>
        <div className="overflow-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/5 text-left text-ink/70">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Assigned Team</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {ownedNumbers.map((number) => (
                <tr key={number._id}>
                  <td className="px-4 py-3 font-medium">{number.number}</td>
                  <td className="px-4 py-3">{number.countryIso || '-'}</td>
                  <td className="px-4 py-3">{number.type || '-'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={number.team?._id || ''}
                      onChange={(event) =>
                        assignMutation.mutate({ numberId: number._id, teamId: event.target.value || null })
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
                    >
                      <option value="">Unassigned</option>
                      {teams.map((team) => (
                        <option key={team._id} value={team._id}>
                          {team.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {!ownedNumbersQuery.isLoading && ownedNumbers.length === 0 && (
                <tr>
                  <td className="px-4 py-3 text-ink/60" colSpan={4}>
                    No owned numbers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {errorMessage && <p className="text-sm text-rose-300">{errorMessage}</p>}
    </div>
  );
}
