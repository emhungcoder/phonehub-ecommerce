import { Link, useLocation } from 'react-router-dom';
import { Scale, X, ArrowRight, Trash2 } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import ProductImage from './ProductImage';
import { CATEGORY_MAP, formatVND } from '../utils/format';

export default function CompareTray() {
  const { compareItems, activeCategory, compareUrl, removeCompare, clearCompare } = useCompare();
  const location = useLocation();

  if (compareItems.length === 0 || location.pathname === '/compare') {
    return null;
  }

  const categoryLabel = CATEGORY_MAP[activeCategory]?.shortLabel || 'Điện thoại';

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-2rem)] max-w-3xl bg-white/95 backdrop-blur-xl rounded-2xl border border-blue-200 shadow-2xl px-4 py-3 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200/80 text-[10px] font-extrabold whitespace-nowrap">
              {categoryLabel}
            </span>
          </div>

          {compareItems.map((item) => (
            <div
              key={item.id}
              className="relative flex items-center gap-2 pl-1.5 pr-7 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 shrink-0 max-w-[180px]"
            >
              <div className="w-8 h-8 rounded-lg bg-white p-0.5 shrink-0 overflow-hidden">
                <ProductImage src={item.thumbnail} alt={item.name} iconClassName="w-4 h-4 text-slate-300" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-800 truncate">{item.name}</p>
                <p className="text-[10px] font-extrabold text-[#EF4444]">{formatVND(item.price)}</p>
              </div>
              <button
                type="button"
                onClick={() => removeCompare(item.id)}
                className="absolute top-1 right-1 p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                aria-label="Xóa khỏi so sánh"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {compareItems.length < 3 && (
            <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap px-1">
              +{3 - compareItems.length} sản phẩm cùng loại
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={clearCompare}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            title="Xóa danh sách so sánh"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <Link
            to={compareUrl}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
              compareItems.length >= 2
                ? 'bg-gradient-to-r from-[#2563EB] to-indigo-600 text-white shadow-md shadow-blue-500/20 hover:brightness-105'
                : 'bg-slate-200 text-slate-500 pointer-events-none'
            }`}
          >
            So sánh ({compareItems.length}/3)
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
