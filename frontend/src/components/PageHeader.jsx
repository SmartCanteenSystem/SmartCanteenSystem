export function PageHeader({ eyebrow, title, summary, aside }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">{eyebrow}</p>
        )}
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          {title}
        </h1>
        {summary && <p className="mt-3 text-base leading-relaxed text-ink-soft">{summary}</p>}
      </div>
      {aside}
    </header>
  )
}
