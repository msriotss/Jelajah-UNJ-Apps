interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[16px] bg-slate-200/80 dark:bg-slate-800 ${className}`}
    />
  );
}

export function LocationListSkeleton() {
  return (
    <div className="space-y-3" aria-label="Memuat daftar lokasi">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="rounded-[22px] border-2 border-[var(--border-neutral)] bg-[var(--bg-surface)] p-4 flex items-center gap-3"
        >
          <Skeleton className="w-11 h-11 rounded-[14px] shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
