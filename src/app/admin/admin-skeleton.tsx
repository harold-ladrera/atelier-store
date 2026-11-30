/* Roughly mirrors a section heading over a table so the stream-in doesn't shift the page. */
export function AdminSkeleton({ heading = true }: { heading?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="stack animate-pulse gap-8">
      {heading && <div className="h-7 w-64 max-w-full bg-surface" />}
      <div className="stack gap-px border border-line bg-line">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-14 bg-paper" />
        ))}
      </div>
    </div>
  );
}
