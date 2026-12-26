import { useEffect, useState } from 'react';
import { Gift, Check, ShoppingBag } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { formatVND } from '../../utils/format';

export default function AccessoryComboSection({ productId, onAddCombo }) {
  const [accessories, setAccessories] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    let mounted = true;
    axiosClient
      .get(`/products/${productId}/accessories`)
      .then((res) => {
        if (mounted) setAccessories(res.data || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [productId]);

  if (accessories.length === 0) return null;

  const toggle = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedItems = accessories.filter((a) => selectedIds.includes(a.id));
  const comboTotal = selectedItems.reduce((sum, a) => sum + Number(a.comboPrice), 0);
  const totalSavings = selectedItems.reduce((sum, a) => sum + Number(a.savings), 0);

  return (
    <div className="bg-gradient-to-br from-orange-50/70 via-white to-blue-50/50 rounded-3xl border border-orange-200/70 shadow-sm p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Combo Phụ kiện tương thích — Giảm ngay 15%
            </h2>
            <p className="text-xs text-slate-500">
              Mua kèm ốp lưng, củ sạc, kính cường lực chính hãng — giá giảm tự động tính tại hệ thống
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {accessories.map((acc) => {
          const checked = selectedIds.includes(acc.id);
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => toggle(acc.id)}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-start gap-3 ${
                checked
                  ? 'border-[#2563EB] bg-blue-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-blue-200'
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                  checked
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 leading-snug">{acc.name}</p>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{acc.description}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-sm font-extrabold text-[#EF4444]">
                    {formatVND(acc.comboPrice)}
                  </span>
                  <span className="text-xs text-slate-400 line-through">
                    {formatVND(acc.originalPrice)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-red-50 text-[#EF4444] text-[10px] font-extrabold">
                    -15%
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedItems.length > 0 && (
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-orange-200/60">
          <div className="text-sm">
            <span className="text-slate-600">
              Đã chọn <strong>{selectedItems.length}</strong> phụ kiện:
            </span>{' '}
            <strong className="text-[#EF4444]">{formatVND(comboTotal)}</strong>{' '}
            <span className="text-xs font-bold text-emerald-600">
              (Tiết kiệm {formatVND(totalSavings)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onAddCombo(selectedItems);
              setSelectedIds([]);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EF4444] text-white text-xs sm:text-sm font-extrabold shadow-md hover:brightness-105"
          >
            <ShoppingBag className="w-4 h-4" />
            Thêm máy + Combo vào giỏ
          </button>
        </div>
      )}
    </div>
  );
}
