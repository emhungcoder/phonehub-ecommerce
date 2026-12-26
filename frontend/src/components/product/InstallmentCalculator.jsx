import { useState } from 'react';
import { Calculator, BadgePercent, CheckCircle2 } from 'lucide-react';
import { formatVND } from '../../utils/format';

const TERMS = [3, 6, 9, 12];

export default function InstallmentCalculator({ price = 0, onBuyInstallment }) {
  const [downPercent, setDownPercent] = useState(30);
  const [months, setMonths] = useState(6);

  const downPayment = Math.round((price * downPercent) / 100);
  const loanAmount = Math.max(0, price - downPayment);
  const monthlyPayment = Math.round(loanAmount / months);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Bảng tính Trả góp 0% lãi suất
            </h2>
            <p className="text-xs text-slate-500">Không phí ẩn • Duyệt hồ sơ nhanh trong 5 phút</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
          <BadgePercent className="w-3.5 h-3.5" /> 0% Lãi suất
        </span>
      </div>

      {/* Down payment slider */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs sm:text-sm font-bold">
          <span className="text-slate-600">Trả trước ({downPercent}%)</span>
          <span className="text-[#2563EB]">{formatVND(downPayment)}</span>
        </div>
        <input
          type="range"
          min={10}
          max={70}
          step={10}
          value={downPercent}
          onChange={(e) => setDownPercent(Number(e.target.value))}
          className="w-full accent-[#2563EB] cursor-pointer"
        />
        <div className="flex justify-between text-[10px] font-semibold text-slate-400">
          <span>10%</span>
          <span>30%</span>
          <span>50%</span>
          <span>70%</span>
        </div>
      </div>

      {/* Term Selector */}
      <div className="space-y-2">
        <p className="text-xs sm:text-sm font-bold text-slate-600">Kỳ hạn trả góp</p>
        <div className="grid grid-cols-4 gap-2">
          {TERMS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonths(m)}
              className={`py-2 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition-all ${
                months === m
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                  : 'border-slate-200 text-slate-600 hover:border-blue-200'
              }`}
            >
              {m} tháng
            </button>
          ))}
        </div>
      </div>

      {/* Calculation Result Box */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-50/90 to-indigo-50/70 border border-blue-100 p-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-[11px] font-bold text-slate-500">Góp mỗi tháng</p>
          <p className="text-xl font-extrabold text-[#EF4444] mt-0.5">
            {formatVND(monthlyPayment)}
            <span className="text-xs font-semibold text-slate-500">/tháng</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] font-bold text-slate-500">Số tiền vay (0%)</p>
          <p className="text-base font-extrabold text-slate-900 mt-1">{formatVND(loanAmount)}</p>
        </div>
      </div>

      {onBuyInstallment && (
        <button
          type="button"
          onClick={onBuyInstallment}
          className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          Đặt mua trả góp 0% ngay
        </button>
      )}
    </div>
  );
}
