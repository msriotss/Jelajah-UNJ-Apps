interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-2xl bg-[var(--bg-surface-soft)] ${className}`}
    />
  );
}

export function LocationListSkeleton() {
  return (
    <div className="space-y-3" aria-label="Memuat daftar lokasi">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="unj-card rounded-2xl bg-[var(--bg-surface)] p-4 flex items-center gap-3"
        >
          <Skeleton className="w-11 h-11 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
