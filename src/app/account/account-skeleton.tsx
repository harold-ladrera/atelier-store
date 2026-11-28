/* Roughly mirrors a section heading over a details list so the stream-in doesn't shift the page. */
export function AccountSkeleton({ heading = true }: { heading?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading account" className="stack animate-pulse gap-8">
      {heading && <div className="h-7 w-64 max-w-full bg-surface" />}
      <div className="stack max-w-xl gap-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="stack gap-2">
            <div className="h-3 w-20 bg-surface" />
            <div className="h-4 w-48 bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}
