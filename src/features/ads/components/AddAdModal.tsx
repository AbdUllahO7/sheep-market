import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  UploadCloud,
  ImageIcon,
  Sparkles,
  Clock,
  Layout,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useModalAccessibility } from '@/core/hooks';
import { useToast } from '@/core/context/ToastContext';
import { useAuth } from '@/features/auth/context/AuthContext';
import { adsService } from '../services/adsService';
import { AdsType } from '../types';

interface AddAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AddAdModal: React.FC<AddAdModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { isRtl, locale } = useLanguage();
  const { toast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const isSellerRole = Boolean(
    isAuthenticated && (user?.role === 'StoreOwner' || user?.role === 'StableOwner')
  );

  const [title, setTitle] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [type, setType] = useState<AdsType>(AdsType.Banner);
  const [timeShow, setTimeShow] = useState<number>(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss: !isSubmitting,
  });

  if (!isOpen) return null;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage(locale === 'ar' ? 'يرجى اختيار ملف صورة صالح (PNG, JPG, WEBP)' : 'Please select a valid image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage(locale === 'ar' ? 'حجم الصورة يجب ألا يتجاوز 10 ميجابايت' : 'Image size must not exceed 10MB');
      return;
    }

    setImage(file);
    setImagePreview(URL.createObjectURL(file));
    setErrorMessage(null);
  };

  const handleRemoveImage = () => {
    setImage(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSellerRole) {
      setErrorMessage(
        locale === 'ar'
          ? 'إضافة الإعلانات متاحة حصرياً لأصحاب المتاجر والإسطبلات المعتمدة'
          : 'Ad creation is restricted to verified Store and Stable owners'
      );
      return;
    }

    if (!title.trim()) {
      setErrorMessage(locale === 'ar' ? 'يرجى إدخال عنوان الإعلان' : 'Please enter ad title');
      return;
    }

    if (!image) {
      setErrorMessage(locale === 'ar' ? 'يرجى إرفاق صورة الإعلان' : 'Please upload an ad image');
      return;
    }

    if (timeShow < 1) {
      setErrorMessage(locale === 'ar' ? 'مدة العرض يجب أن تكون ثانية واحدة على الأقل' : 'Display duration must be at least 1 second');
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(0);

    try {
      const res = await adsService.addAd(
        {
          title: title.trim(),
          image,
          type,
          time_Show: timeShow,
        },
        (percent) => setUploadProgress(percent)
      );

      if (res.success) {
        toast.success(
          locale === 'ar' ? 'تم إضافة الإعلان بنجاح!' : 'Ad created successfully!',
          locale === 'ar' ? 'إعلان جديد' : 'New Ad'
        );
        onSuccess();
        onClose();
      } else {
        setErrorMessage(res.message || (locale === 'ar' ? 'فشل في إضافة الإعلان' : 'Failed to add ad'));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : locale === 'ar'
          ? 'حدث خطأ غير متوقع أثناء إضافة الإعلان'
          : 'An unexpected error occurred'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
      {...modalProps}
      aria-labelledby="add-ad-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl bg-[#111C15] border border-emerald-500/25 p-6 sm:p-8 shadow-2xl text-white overflow-hidden"
        style={{
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.95), 0 0 35px rgba(52,211,153, 0.12)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* توهج جمالي */}
        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        {/* رأس المودال */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800/80 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 id="add-ad-modal-title" className="text-lg sm:text-xl font-black text-white">
                {locale === 'ar' ? 'إضافة إعلان جديد' : 'Add New Advertisement'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {locale === 'ar'
                  ? 'قم بإنشاء بانر ترويجي أو إعلان تفاعلي مع تحديد مدة العرض'
                  : 'Create a promotional banner or interactive ad with display duration'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* رسالة الخطأ إن وجدت */}
        {errorMessage && (
          <div className="mb-4 p-3.5 rounded-2xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* النموذج */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1">
          {/* عنوان الإعلان */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1.5">
              {locale === 'ar' ? 'عنوان الإعلان *' : 'Ad Title *'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={locale === 'ar' ? 'مثال: عروض مزاد الخيول العربية الأصيلة' : 'e.g. Arabian Horses Auction Offers'}
              className="w-full px-4 py-3 rounded-xl bg-zinc-900/80 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/50 transition-all"
              required
            />
          </div>

          {/* نوع الإعلان */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1.5 flex items-center gap-1.5">
              <Layout className="w-3.5 h-3.5 text-emerald-400" />
              <span>{locale === 'ar' ? 'نوع الإعلان (Type) *' : 'Ad Type *'}</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setType(AdsType.Banner)}
                className={`p-3.5 rounded-2xl border text-right sm:text-center transition-all cursor-pointer ${
                  type === AdsType.Banner
                    ? 'border-emerald-400/80 bg-emerald-500/10 text-white shadow-md'
                    : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="font-bold text-sm text-white flex items-center justify-between sm:justify-center gap-2">
                  <span>{locale === 'ar' ? 'بانر عريض' : 'Header Banner'}</span>
                  {type === AdsType.Banner && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  {locale === 'ar' ? 'يظهر كشريط إعلاني رئيسي (Type: 1)' : 'Displays as main banner (Type: 1)'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setType(AdsType.Popup)}
                className={`p-3.5 rounded-2xl border text-right sm:text-center transition-all cursor-pointer ${
                  type === AdsType.Popup
                    ? 'border-emerald-400/80 bg-emerald-500/10 text-white shadow-md'
                    : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="font-bold text-sm text-white flex items-center justify-between sm:justify-center gap-2">
                  <span>{locale === 'ar' ? 'إعلان تفاعلي / بطاقة' : 'Interactive Card'}</span>
                  {type === AdsType.Popup && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  {locale === 'ar' ? 'يظهر كبطاقة أو نافذة تفاعلية (Type: 2)' : 'Displays as interactive card (Type: 2)'}
                </p>
              </button>
            </div>
          </div>

          {/* وقت الظهور بالثواني */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span>{locale === 'ar' ? 'مدة العرض بالثواني (Time_Show) *' : 'Display Duration (seconds) *'}</span>
            </label>
            <div className="flex items-center gap-2">
              {[5, 10, 15, 30].map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  onClick={() => setTimeShow(seconds)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    timeShow === seconds
                      ? 'bg-emerald-400 text-black shadow'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white'
                  }`}
                >
                  {seconds} {locale === 'ar' ? 'ثوانٍ' : 's'}
                </button>
              ))}
              <input
                type="number"
                min="1"
                max="120"
                value={timeShow}
                onChange={(e) => setTimeShow(Math.max(1, Number(e.target.value)))}
                className="w-20 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-center text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {/* رفع صورة الإعلان */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>{locale === 'ar' ? 'صورة الإعلان (Image) *' : 'Ad Image *'}</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageChange}
            />

            {!imagePreview ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-36 rounded-2xl border-2 border-dashed border-zinc-800 hover:border-emerald-400/60 bg-zinc-900/50 hover:bg-zinc-900 transition-all flex flex-col items-center justify-center p-4 cursor-pointer text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-zinc-800 group-hover:bg-emerald-500/20 text-zinc-400 group-hover:text-emerald-400 flex items-center justify-center transition-colors mb-2">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                  {locale === 'ar' ? 'اضغط لرفع صورة الإعلان' : 'Click to upload ad image'}
                </p>
                <p className="text-[10px] text-zinc-500 mt-1">PNG, JPG, WEBP (بحد أقصى 10MB)</p>
              </div>
            ) : (
              <div className="relative rounded-2xl border border-zinc-800 overflow-hidden bg-zinc-900">
                <img
                  src={imagePreview}
                  alt="Ad preview"
                  className="w-full h-44 object-cover"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/75 hover:bg-red-500 text-white transition-colors cursor-pointer"
                  title={locale === 'ar' ? 'حذف الصورة' : 'Remove image'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* مؤشر تقدم الرفع الحي */}
          {isSubmitting && (
            <div className="space-y-1.5 p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{locale === 'ar' ? 'جاري رفع الإعلان على السيرفر...' : 'Uploading ad to server...'}</span>
                </span>
                <span className="text-white font-mono">{uploadProgress}%</span>
              </div>
              <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-emerald-300 h-2 rounded-full transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* زر التأكيد */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !image || !title.trim()}
              className="w-full py-3.5 px-4 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{locale === 'ar' ? 'جاري الحفظ...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'نشر الإعلان' : 'Publish Advertisement'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
