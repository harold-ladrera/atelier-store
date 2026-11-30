/** Term/value pairs for account information. Stacks on mobile, two columns from `sm`. */
export function DetailList({ items, columns = 1 }: { items: { term: string; value: string }[]; columns?: 1 | 2 }) {
  return (
    <dl className={`grid gap-6 ${columns === 2 ? "sm:grid-cols-2 sm:gap-x-12" : ""}`}>
      {items.map(({ term, value }) => (
        <div key={term} className="stack min-w-0 gap-1">
          <dt className="eyebrow">{term}</dt>
          <dd className="break-words whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
