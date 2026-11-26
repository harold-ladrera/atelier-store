import Link from "next/link";

export function SectionHeading({
  id,
  kicker,
  title,
  href,
  linkLabel = "View all",
}: {
  id?: string;
  kicker?: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="stack gap-2">
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h2 id={id} className="text-h2">
          {title}
        </h2>
      </div>
      {href && (
        <Link href={href} className="btn btn-ghost shrink-0">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
