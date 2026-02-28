const agents = [
  { name: 'Mia Lopez', phone: '+1 415 222 0144', status: 'Available' },
  { name: 'Daniel Kim', phone: '+1 415 222 0145', status: 'On Call' },
  { name: 'Priya Shah', phone: '+1 415 222 0146', status: 'Available' }
];

export default function AgentsPage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-semibold">Manage Agents</h2>
          <p className="mt-2 text-ink/70">Update agent profiles, phone numbers, and availability state.</p>
        </div>
        <button className="rounded-xl bg-accent px-4 py-2 font-medium text-slate-900">Add Agent</button>
      </header>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-panel/70">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-white/5 text-left text-ink/70">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {agents.map((agent) => (
              <tr key={agent.phone}>
                <td className="px-4 py-3 font-medium">{agent.name}</td>
                <td className="px-4 py-3">{agent.phone}</td>
                <td className="px-4 py-3 text-accent">{agent.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
