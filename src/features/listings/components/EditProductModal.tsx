import React, { useState, useEffect } from 'react';
import { X, Edit3, AlertCircle, CheckCircle2, DollarSign, FileText } from 'lucide-react';
import { listingsService } from '../services/listingsService';
import type { ProductItem } from '../types';
import { useToast } from '@/core/context/ToastContext';
import { useLanguage } from '@/i18n';

interface EditProductModalProps {
  isOpen: boolean;
  product: ProductItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

/**
 * تعديل المنتج: السعر والوصف فقط وفق اشتراطات الـ API الصريحة
 * "POST /api/Products/Update - update the price and description only !"
 */
export const EditProductModal: React.FC<EditProductModalProps> = ({
  isOpen,
  product,
  onClose,
  onSuccess,
}) => {
  const { toast } = useToast();
  const { isRtl } = useLanguage();

  const [fixedPrice, setFixedPrice] = useState<number | ''>('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setFixedPrice(product.fixed_Price || '');
      setDescription(product.description || '');
      setErrorMessage(null);
    }
  }, [product]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (fixedPrice === '' || Number(fixedPrice) <= 0) {
      setErrorMessage(isRtl ? 'يرجى إدخال سعر صحيح أكبر من الصفر' : 'Valid price is required');
      return;
    }

    if (!description.trim()) {
      setErrorMessage(isRtl ? 'يرجى إدخال وصف للمنتج' : 'Description is required');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await listingsService.updateProduct(product.id, {
        fixed_Price: Number(fixedPrice),
        description: description.trim(),
      });

      if (res.success) {
        toast.success(
          isRtl ? 'تم تحديث السعر والوصف بنجاح.' : 'Price and description updated successfully.',
          isRtl ? 'تم التعديل بنجاح' : 'Product Updated'
        );
        onClose();
        if (onSuccess) onSuccess();
      } else {
        setErrorMessage(res.message || (isRtl ? 'فشل تعديل المنتج' : 'Failed to update product'));
      }
    } catch (err: any) {
      setErrorMessage(err?.message || (isRtl ? 'حدث خطأ غير متوقع' : 'An error occurred'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md animate-in fade-in duration-200"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-lg bg-white border border-[#D3E2D8] rounded-3xl shadow-2xl p-6 sm:p-8 text-black">
        {/* زر الإغلاق */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 left-5 sm:left-6 p-2 rounded-full bg-white border border-[#D3E2D8] text-black hover:text-black hover:bg-[#D3E2D8] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* رأس النافذة */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="p-2 rounded-xl bg-[#34D399]/10 text-black border border-[#34D399]/20">
              <Edit3 className="w-5 h-5" />
            </span>
            <span className="text-xs uppercase font-semibold tracking-wider text-black">
              {isRtl ? 'تعديل بيانات المنتج' : 'Edit Product'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-black">
            {product.name}
          </h2>
          <p className="text-xs text-black mt-1">
            {isRtl
              ? 'ملاحظة: يمكنك تعديل السعر والوصف فقط وفق شروط المنصة.'
              : 'Note: You can update the price and description only.'}
          </p>
        </div>

        {/* رسالة الخطأ */}
        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-black text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-black" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* السعر الجديد */}
          <div>
            <label className="block text-xs font-semibold text-black mb-1.5 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-black" />
              <span>{isRtl ? 'السعر الجديد (د.ك) *' : 'New Price (KWD) *'}</span>
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={fixedPrice}
              onChange={(e) => setFixedPrice(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D3E2D8] focus:border-[#34D399] text-black text-sm outline-none transition-all"
              required
            />
          </div>

          {/* الوصف الجديد */}
          <div>
            <label className="block text-xs font-semibold text-black mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-black" />
              <span>{isRtl ? 'الوصف والتفاصيل *' : 'Description & Details *'}</span>
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D3E2D8] focus:border-[#34D399] text-black text-sm outline-none transition-all resize-none"
              required
            />
          </div>

          {/* أزرار الإجراءات */}
          <div className="pt-4 border-t border-[#D3E2D8] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#D3E2D8] text-black hover:bg-white text-xs font-semibold transition-colors"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#FDE047] text-black text-xs font-bold hover:brightness-110 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>{isRtl ? 'جاري الحفظ...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isRtl ? 'حفظ التعديلات' : 'Save Changes'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
