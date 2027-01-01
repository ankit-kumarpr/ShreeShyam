export function Skeleton({ className }) {
  return <div className={`skeleton ${className || ""}`} aria-hidden />;
}

export function ProductGridSkeleton({ count = 8, className = "grid-cols-2 md:grid-cols-3 lg:grid-cols-4" }) {
  return (
    <div className={`grid gap-3 sm:gap-5 ${className}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card p-3">
          <div className="skeleton aspect-square" />
          <div className="skeleton mt-4 h-3 w-1/2" />
          <div className="skeleton mt-2 h-4 w-4/5" />
          <div className="skeleton mt-4 h-9" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card flex items-center gap-4 p-4">
          <div className="skeleton size-20 shrink-0" />
          <div className="flex-1 space-y-3">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PageSkeleton() {
  return (
    <div className="container-x py-8" role="status" aria-label="Loading page">
      <div className="skeleton mb-4 h-3 w-40" />
      <div className="skeleton mb-8 h-8 w-64" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
