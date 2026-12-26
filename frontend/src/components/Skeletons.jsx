export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="aspect-square skeleton-shimmer" />
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            <div className="h-4 w-4 rounded-full skeleton-shimmer" />
            <div className="h-4 w-4 rounded-full skeleton-shimmer" />
            <div className="h-4 w-4 rounded-full skeleton-shimmer" />
          </div>
          <div className="h-4 w-16 rounded-md skeleton-shimmer" />
        </div>
        <div className="h-4 rounded-md skeleton-shimmer w-5/6" />
        <div className="h-4 rounded-md skeleton-shimmer w-3/5" />
        <div className="flex gap-2">
          <div className="h-5 w-14 rounded-md skeleton-shimmer" />
          <div className="h-5 w-14 rounded-md skeleton-shimmer" />
        </div>
        <div className="h-6 rounded-md skeleton-shimmer w-2/3 mt-1" />
        <div className="h-10 rounded-xl skeleton-shimmer w-full mt-2" />
      </div>
    </div>
  );
}

export function HeroBentoSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-8 h-[380px] sm:h-[420px] rounded-2xl skeleton-shimmer" />
      <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
        <div className="h-[196px] lg:h-[202px] rounded-2xl skeleton-shimmer" />
        <div className="h-[196px] lg:h-[202px] rounded-2xl skeleton-shimmer" />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="h-5 w-64 rounded-lg skeleton-shimmer mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 lg:p-8 border border-slate-200/80 shadow-sm">
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-square rounded-2xl skeleton-shimmer" />
          <div className="grid grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-square rounded-xl skeleton-shimmer" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-7 space-y-5">
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full skeleton-shimmer" />
            <div className="h-6 w-24 rounded-full skeleton-shimmer" />
          </div>
          <div className="h-9 rounded-xl skeleton-shimmer w-3/4" />
          <div className="h-5 rounded-lg skeleton-shimmer w-1/3" />
          <div className="h-20 rounded-2xl skeleton-shimmer w-full" />
          <div className="space-y-2.5 pt-2">
            <div className="h-4 rounded skeleton-shimmer w-32" />
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          </div>
          <div className="space-y-2.5 pt-2">
            <div className="h-4 rounded skeleton-shimmer w-28" />
            <div className="flex gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 w-28 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="h-13 rounded-xl skeleton-shimmer" />
            <div className="h-13 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrderCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-5 w-44 rounded-lg skeleton-shimmer" />
        <div className="h-6 w-28 rounded-full skeleton-shimmer" />
      </div>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-xl skeleton-shimmer shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded skeleton-shimmer" />
          <div className="h-3.5 w-1/3 rounded skeleton-shimmer" />
        </div>
        <div className="h-5 w-24 rounded skeleton-shimmer" />
      </div>
      <div className="h-10 rounded-xl skeleton-shimmer" />
    </div>
  );
}

export function TableRowSkeleton({ cols = 6, rows = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="border-b border-slate-100">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <td key={cIdx} className="px-4 py-4">
              <div className="h-4 rounded skeleton-shimmer w-4/5" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
