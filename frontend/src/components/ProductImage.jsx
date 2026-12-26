import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { resolveImageUrl } from '../utils/format';

/**
 * Hiển thị ảnh sản phẩm động từ Backend (/uploads/...) kèm placeholder gọn gàng khi chưa có ảnh hoặc ảnh lỗi.
 * Không fix cứng bất kỳ đường dẫn ảnh tĩnh nào.
 */
export default function ProductImage({
  src,
  alt = 'Sản phẩm',
  className = 'w-full h-full object-contain',
  iconClassName = 'w-10 h-10 text-slate-300',
  loading = 'lazy',
}) {
  const resolved = resolveImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (!resolved || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-50 text-slate-300 select-none ${className}`}
        aria-label={alt}
      >
        <Smartphone className={iconClassName} />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
