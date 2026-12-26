import { Link } from 'react-router-dom';
import {
  Smartphone,
  PhoneCall,
  Mail,
  MapPin,
  ShieldCheck,
  Truck,
  RefreshCw,
  CreditCard,
} from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200/80 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <span className="text-xl font-extrabold text-slate-900">
                  Phone
                  <span className="bg-gradient-to-r from-[#2563EB] to-indigo-600 bg-clip-text text-transparent">
                    Hub
                  </span>
                </span>
                <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Authorized Store
                </span>
              </div>
            </Link>
            <p className="text-sm text-slate-500 leading-relaxed">
              Hệ thống bán lẻ điện thoại di động chính hãng hàng đầu. Cam kết 100% nguyên seal, giá minh bạch và hỗ trợ kỹ thuật tận tâm.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> Chính hãng 100%
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                <Truck className="w-3.5 h-3.5" /> Giao nhanh 2h
              </span>
            </div>
          </div>

          {/* Brands */}
          <div>
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider mb-4">
              Thương hiệu nổi bật
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600">
              {['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Realme', 'Vivo'].map((brand) => (
                <li key={brand}>
                  <Link
                    to={`/products?brand=${brand}`}
                    className="hover:text-[#2563EB] font-medium transition-colors"
                  >
                    Điện thoại {brand}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider mb-4">
              Hỗ trợ khách hàng
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link
                  to="/products?flashSale=true"
                  className="hover:text-[#EF4444] font-medium transition-colors"
                >
                  Chương trình Flash Sale
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-[#2563EB] font-medium transition-colors">
                  Tra cứu đơn hàng
                </Link>
              </li>
              <li className="flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" /> Đổi mới trong 30 ngày
              </li>
              <li className="flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#F97316]" /> Trả góp 0% qua thẻ
              </li>
              <li>Chính sách bảo hành điện tử 12 tháng</li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider mb-4">
              Liên hệ PhoneHub
            </h4>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>128 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <PhoneCall className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="font-bold text-slate-800">1900 6868 (8:00 - 22:00)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>cskh@phonehub.vn</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} PhoneHub E-Commerce. All rights reserved.</p>
          <p className="font-medium">Thanh toán hỗ trợ: COD • Chuyển khoản 24/7 • VNPay QR</p>
        </div>
      </div>
    </footer>
  );
}
