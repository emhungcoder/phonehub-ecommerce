import { useRef, useState } from 'react';
import { UploadCloud, Star, Trash2, Loader2, ImagePlus, Palette } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useToast } from '../context/ToastContext';
import ProductImage from './ProductImage';
import { getApiErrorMessage } from '../utils/format';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_IMAGES = 20;

/**
 * Khu vực Kéo thả & Chọn nhiều ảnh sản phẩm (Drag & Drop Image Uploader) cho Admin.
 * - Upload trực tiếp lên POST /api/upload?folder=products (multipart/form-data)
 * - Xem trước (Preview), chọn ảnh đại diện (Thumbnail), gán theo màu sắc phiên bản và xóa ảnh.
 */
export default function ImageUploader({
  images = [],
  onChange,
  availableColors = [],
  folder = 'products',
  disabled = false,
}) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const uniqueColors = Array.from(
    new Set(availableColors.map((c) => (c || '').trim()).filter(Boolean))
  );

  const uploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      toast.error(`Mỗi sản phẩm tối đa ${MAX_IMAGES} ảnh`);
      return;
    }

    const validFiles = [];
    for (const file of files.slice(0, remaining)) {
      if (!ALLOWED_TYPES.has(file.type) && !ALLOWED_EXT.test(file.name)) {
        toast.error(`"${file.name}" không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP.`);
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        toast.error(`"${file.name}" vượt quá giới hạn 5MB.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    const formData = new FormData();
    validFiles.forEach((f) => formData.append('files', f));

    setUploading(true);
    try {
      const res = await axiosClient.post(`/upload?folder=${encodeURIComponent(folder)}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploaded = (res.data || []).map((item, idx) => ({
        url: item.url,
        color: '',
        thumbnail: images.length === 0 && idx === 0,
      }));

      const merged = [...images, ...uploaded];
      ensureSingleThumbnail(merged);
      onChange(merged);
      toast.success(`Đã tải lên ${uploaded.length} ảnh thành công`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Tải ảnh thất bại'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const ensureSingleThumbnail = (list) => {
    if (list.length === 0) return;
    const hasThumb = list.some((img) => img.thumbnail);
    if (!hasThumb) {
      list[0] = { ...list[0], thumbnail: true };
    }
  };

  const handleSetThumbnail = (index) => {
    const next = images.map((img, i) => ({
      ...img,
      thumbnail: i === index,
    }));
    onChange(next);
  };

  const handleColorChange = (index, color) => {
    const next = images.map((img, i) => (i === index ? { ...img, color } : img));
    onChange(next);
  };

  const handleRemove = (index) => {
    const next = images.filter((_, i) => i !== index);
    ensureSingleThumbnail(next);
    onChange(next);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (disabled || uploading) return;
    uploadFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <ImagePlus className="w-4 h-4 text-[#2563EB]" />
          Thư viện ảnh sản phẩm ({images.length}/{MAX_IMAGES}) *
        </label>
        <span className="text-[11px] text-slate-400 font-medium">
          JPG, PNG, WEBP • Tối đa 5MB/ảnh
        </span>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && !uploading && inputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
          dragging
            ? 'border-[#2563EB] bg-blue-50/80 scale-[1.01]'
            : 'border-slate-300 bg-slate-50/60 hover:border-[#2563EB] hover:bg-blue-50/30'
        } ${disabled || uploading ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => uploadFiles(e.target.files)}
        />

        {uploading ? (
          <div className="py-2 flex flex-col items-center gap-2 text-[#2563EB]">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p className="text-sm font-bold">Đang tải ảnh lên máy chủ...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-11 h-11 rounded-2xl bg-blue-100/80 text-[#2563EB] flex items-center justify-center">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">
                Kéo thả nhiều ảnh vào đây hoặc{' '}
                <span className="text-[#2563EB] underline">chọn từ máy tính</span>
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Hỗ trợ chọn nhiều ảnh cùng lúc để tạo gallery và ảnh theo từng phiên bản màu sắc
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Preview Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={`group relative rounded-2xl border-2 bg-white overflow-hidden transition-all flex flex-col ${
                img.thumbnail
                  ? 'border-[#2563EB] shadow-md shadow-blue-500/10'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Thumbnail Badge */}
              {img.thumbnail && (
                <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-extrabold shadow">
                  <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                  Ảnh đại diện
                </span>
              )}

              {/* Remove Button */}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                title="Xóa ảnh này"
                className="absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-white/90 hover:bg-rose-500 text-slate-500 hover:text-white border border-slate-200/80 shadow-sm flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              {/* Preview Box */}
              <div className="aspect-square bg-slate-50 p-2.5 flex items-center justify-center">
                <ProductImage src={img.url} alt={`Ảnh ${idx + 1}`} />
              </div>

              {/* Controls Footer */}
              <div className="p-2 border-t border-slate-100 bg-white space-y-1.5">
                {!img.thumbnail && (
                  <button
                    type="button"
                    onClick={() => handleSetThumbnail(idx)}
                    className="w-full py-1 px-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#2563EB] text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Star className="w-3 h-3" />
                    Đặt làm đại diện
                  </button>
                )}

                {uniqueColors.length > 0 && (
                  <div className="relative flex items-center">
                    <Palette className="w-3 h-3 text-slate-400 absolute left-2 pointer-events-none" />
                    <select
                      value={img.color || ''}
                      onChange={(e) => handleColorChange(idx, e.target.value)}
                      className="w-full pl-6 pr-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
                    >
                      <option value="">Tất cả màu</option>
                      {uniqueColors.map((c) => (
                        <option key={c} value={c}>
                          Màu: {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
