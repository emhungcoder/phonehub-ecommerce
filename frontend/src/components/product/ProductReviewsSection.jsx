import { useEffect, useRef, useState } from 'react';
import { Star, ShieldCheck, Camera, Loader2, X, Send } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ProductImage from '../ProductImage';
import { formatDateTime, getApiErrorMessage } from '../../utils/format';

export default function ProductReviewsSection({ productId }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);

  const [reviews, setReviews] = useState([]);
  const [eligibility, setEligibility] = useState({ canReview: false, reason: '' });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = async () => {
    try {
      const [revRes, eligRes] = await Promise.all([
        axiosClient.get(`/products/${productId}/reviews`),
        axiosClient.get(`/products/${productId}/reviews/eligibility`),
      ]);
      setReviews(revRes.data || []);
      setEligibility(eligRes.data || { canReview: false, reason: '' });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadReviews();
  }, [productId, isAuthenticated]);

  const handleUploadPhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - uploadedImages.length);
    if (!files.length) return;
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    setUploading(true);
    try {
      const res = await axiosClient.post('/upload?folder=reviews', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const urls = (res.data || []).map((x) => x.url);
      setUploadedImages((prev) => [...prev, ...urls]);
      toast.success(`Đã tải lên ${urls.length} ảnh thực tế`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await axiosClient.post(`/products/${productId}/reviews`, {
        rating,
        comment,
        images: uploadedImages,
      });
      setReviews((prev) => [res.data, ...prev]);
      setComment('');
      setUploadedImages([]);
      setEligibility({ canReview: false, alreadyReviewed: true, reason: 'Bạn đã đánh giá sản phẩm này rồi' });
      toast.success('Cảm ơn bạn đã gửi đánh giá Đã mua hàng!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Đánh giá từ khách hàng Đã mua hàng ({reviews.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            100% đánh giá xác thực từ tài khoản có đơn hàng Hoàn thành tại PhoneHub
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
          <ShieldCheck className="w-4 h-4" /> Verified Purchase
        </span>
      </div>

      {/* Review Form (only if eligible) */}
      {eligibility.canReview ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-blue-50/50 border border-blue-200/80 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-slate-900">
              Viết đánh giá của bạn (Đã mua hàng)
            </p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-6 h-6 transition-transform hover:scale-110 ${
                      star <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={3}
            required
            minLength={5}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ trải nghiệm thực tế của bạn về hiệu năng, camera, thời lượng pin..."
            className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
          />

          {/* Real photo upload reusing /api/upload?folder=reviews */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={handleUploadPhotos}
            />
            <button
              type="button"
              disabled={uploading || uploadedImages.length >= 5}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] text-xs font-bold text-slate-700"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4 text-[#2563EB]" />}
              Thêm ảnh thực tế ({uploadedImages.length}/5)
            </button>

            {uploadedImages.map((url, i) => (
              <div key={url} className="relative w-14 h-14 rounded-xl bg-white border border-slate-200 p-1 overflow-hidden">
                <ProductImage src={url} alt={`Review ${i + 1}`} iconClassName="w-5 h-5 text-slate-300" />
                <button
                  type="button"
                  onClick={() => setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Gửi đánh giá
          </button>
        </form>
      ) : (
        <div className="rounded-2xl bg-slate-50 border border-slate-200/70 px-4 py-3 text-xs font-semibold text-slate-500">
          {eligibility.reason || 'Chỉ khách hàng đã mua và hoàn thành đơn hàng sản phẩm này mới có thể viết đánh giá.'}
        </div>
      )}

      {/* Review List */}
      {reviews.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">
          Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên đánh giá sau khi nhận máy!
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {reviews.map((rev) => (
            <div key={rev.id} className="py-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#2563EB] font-extrabold text-sm flex items-center justify-center">
                    {rev.userName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{rev.userName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold flex items-center gap-0.5">
                        <ShieldCheck className="w-3 h-3" /> Đã mua hàng
                      </span>
                      {rev.userTier && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          Hạng {rev.userTier}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{formatDateTime(rev.createdAt)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {rev.comment}
              </p>

              {rev.images?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {rev.images.map((url, idx) => (
                    <div
                      key={idx}
                      className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-200 p-1 overflow-hidden"
                    >
                      <ProductImage src={url} alt={`Ảnh thực tế ${idx + 1}`} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
