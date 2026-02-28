import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import PanelCard from '../components/PanelCard';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export default function DashboardPage() {
  const [activeCalls, setActiveCalls] = useState([]);

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });

    socket.on('call:started', (payload) => {
      const nextCall = {
        callId: payload.callId || `call-${Date.now()}`,
        from: payload.from || '-',
        assignedAgent: payload.assignedAgent || '-',
        team: payload.team || '-',
        status: 'In progress'
      };

      setActiveCalls((prev) => {
        const filtered = prev.filter((call) => call.callId !== nextCall.callId);
        return [nextCall, ...filtered];
      });
    });

    socket.on('call:ended', (payload) => {
      const endedCallId = payload?.callId;
      if (!endedCallId) {
        return;
      }
      setActiveCalls((prev) => prev.filter((call) => call.callId !== endedCallId));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const activeCount = useMemo(() => activeCalls.length, [activeCalls.length]);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Live Calls</h2>
        <p className="mt-2 text-ink/70">Monitor active conversations and routing status in real time.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <PanelCard title="Active Calls" value={String(activeCount)} hint="Realtime from webhooks" />
        <PanelCard title="Socket Status" value="Live" hint="Connected on page load" />
        <PanelCard title="Source" value="Plivo" hint="Inbound + status events" />
        <PanelCard title="Mode" value="Realtime" hint="Socket.io stream" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-panel/70">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-white/5 text-left text-ink/70">
            <tr>
              <th className="px-4 py-3">Call ID</th>
              <th className="px-4 py-3">From</th>
              <th className="px-4 py-3">Team</th>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {activeCalls.map((call) => (
              <tr key={call.callId}>
                <td className="px-4 py-3 font-medium">{call.callId}</td>
                <td className="px-4 py-3">{call.from}</td>
                <td className="px-4 py-3">{call.team}</td>
                <td className="px-4 py-3">{call.assignedAgent}</td>
                <td className="px-4 py-3 text-accent">{call.status}</td>
              </tr>
            ))}
            {activeCalls.length === 0 && (
              <tr>
                <td className="px-4 py-3 text-ink/60" colSpan={5}>
                  No active calls right now.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
