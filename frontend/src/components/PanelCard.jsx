export default function PanelCard({ title, value, hint }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-panel/70 p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-ink/50">{title}</p>
      <p className="mt-2 text-3xl font-semibold text-accent">{value}</p>
      {hint && <p className="mt-1 text-sm text-ink/60">{hint}</p>}
    </section>
  );
}
