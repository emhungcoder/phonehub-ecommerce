export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse">
      <div className="aspect-[4/3.6] bg-slate-200/70" />
      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <div className="h-4 w-14 bg-slate-200 rounded" />
          <div className="h-4 w-14 bg-slate-200 rounded" />
        </div>
        <div className="h-4 bg-slate-200 rounded w-5/6" />
        <div className="h-4 bg-slate-200 rounded w-2/3" />
        <div className="h-3.5 bg-slate-100 rounded w-1/2" />
        <div className="h-6 bg-slate-200 rounded w-3/5 mt-2" />
        <div className="h-10 bg-slate-200 rounded-xl w-full mt-3" />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse">
      <div className="h-5 w-64 bg-slate-200 rounded mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 lg:p-8 border border-slate-200">
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-square bg-slate-200 rounded-2xl" />
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="aspect-square bg-slate-200 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-7 space-y-5">
          <div className="h-8 bg-slate-200 rounded w-3/4" />
          <div className="h-5 bg-slate-100 rounded w-1/3" />
          <div className="h-12 bg-slate-200 rounded w-1/2" />
          <div className="space-y-2 pt-2">
            <div className="h-4 bg-slate-200 rounded w-24" />
            <div className="flex gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 w-24 bg-slate-200 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="space-y-2 pt-2">
            <div className="h-4 bg-slate-200 rounded w-28" />
            <div className="flex gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 w-28 bg-slate-200 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="h-12 bg-slate-200 rounded-xl" />
            <div className="h-12 bg-slate-200 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function TableRowSkeleton({ cols = 6, rows = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="animate-pulse border-b border-slate-100">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <td key={cIdx} className="px-4 py-4">
              <div className="h-4 bg-slate-200 rounded w-4/5" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
