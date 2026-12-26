import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/**
 * Empty State thẩm mỹ cao dùng cho Giỏ hàng trống, Tìm kiếm/Bộ lọc trống, Đơn hàng trống.
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  secondaryLabel,
  secondaryTo,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-6 py-14 sm:py-16 text-center animate-fade-in-up">
      <div className="relative mx-auto w-20 h-20 mb-5 flex items-center justify-center">
        <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-100 via-indigo-50 to-orange-50 rotate-6" />
        <div className="relative w-20 h-20 rounded-3xl bg-white border border-blue-100 shadow-sm flex items-center justify-center text-[#2563EB]">
          {Icon && <Icon className="w-9 h-9" strokeWidth={1.8} />}
        </div>
      </div>

      <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 max-w-md mx-auto mt-2 leading-relaxed">
          {description}
        </p>
      )}

      {(actionLabel || secondaryLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && actionTo && (
            <Link
              to={actionTo}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 hover:brightness-105 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all"
            >
              {actionLabel}
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
          {actionLabel && !actionTo && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 hover:brightness-105 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && secondaryTo && (
            <Link
              to={secondaryTo}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-sm transition-colors"
            >
              {secondaryLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
