import { Link } from 'react-router-dom';
import { Smartphone, PhoneCall, Mail, MapPin, ShieldCheck, Truck, RefreshCw } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-blue-700 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="text-xl font-extrabold text-slate-900">
                Phone<span className="text-[#2563EB]">Hub</span>
              </span>
            </Link>
            <p className="text-sm text-slate-500 leading-relaxed">
              Hệ thống bán lẻ điện thoại di động chính hãng hàng đầu. Cam kết 100% nguyên seal, giá tốt mỗi ngày và hỗ trợ kỹ thuật tận tâm.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> Chính hãng 100%
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                <Truck className="w-3.5 h-3.5" /> Giao nhanh 2h
              </span>
            </div>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Thương hiệu nổi bật
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600">
              {['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Realme', 'Vivo'].map((brand) => (
                <li key={brand}>
                  <Link
                    to={`/products?brand=${brand}`}
                    className="hover:text-[#2563EB] transition-colors"
                  >
                    Điện thoại {brand}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Hỗ trợ khách hàng
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/products?flashSale=true" className="hover:text-[#2563EB] transition-colors">
                  Chương trình Flash Sale
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-[#2563EB] transition-colors">
                  Tra cứu đơn hàng
                </Link>
              </li>
              <li>
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" /> Đổi mới trong 30 ngày
                </span>
              </li>
              <li>Chính sách bảo hành 12 tháng</li>
              <li>Hướng dẫn trả góp 0% lãi suất</li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Liên hệ PhoneHub
            </h4>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>128 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <PhoneCall className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="font-semibold text-slate-800">1900 6868 (8:00 - 22:00)</span>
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
          <p>Thanh toán hỗ trợ: COD • Chuyển khoản • VNPay QR</p>
        </div>
      </div>
    </footer>
  );
}
