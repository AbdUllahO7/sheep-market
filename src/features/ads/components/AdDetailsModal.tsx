import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Clock,
  Layout,
  Trash2,
  Power,
  PowerOff,
  AlertTriangle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useModalAccessibility } from '@/core/hooks';
import { useToast } from '@/core/context/ToastContext';
import { adsService, formatAdImageUrl } from '../services/adsService';
import { type AdItem, AdsStatus, AdsType } from '../types';

interface AdDetailsModalProps {
  ad: AdItem | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const AdDetailsModal: React.FC<AdDetailsModalProps> = ({
  ad,
  isOpen,
  onClose,
  onUpdated,
}) => {
  const { isRtl, locale } = useLanguage();
  const { toast } = useToast();

  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss: !isChangingStatus && !isDeleting,
  });

  if (!isOpen || !ad) return null;

  const isActive = ad.status === AdsStatus.Active || ad.status === 1;

  const handleToggleStatus = async () => {
    setIsChangingStatus(true);
    try {
      const nextStatus = isActive ? AdsStatus.Inactive : AdsStatus.Active;
      const res = await adsService.changeStatus(ad.id, nextStatus);

      if (res.success) {
        toast.success(
          locale === 'ar'
            ? `تم ${nextStatus === AdsStatus.Active ? 'تفعيل' : 'إيقاف'} الإعلان بنجاح`
            : `Ad ${nextStatus === AdsStatus.Active ? 'activated' : 'deactivated'} successfully`,
          locale === 'ar' ? 'حالة الإعلان' : 'Ad Status'
        );
        onUpdated();
        onClose();
      } else {
        toast.error(res.message || (locale === 'ar' ? 'فشل في تغيير حالة الإعلان' : 'Failed to change status'));
      }
    } catch (err) {
      toast.error(locale === 'ar' ? 'حدث خطأ أثناء تعديل الحالة' : 'Error updating status');
    } finally {
      setIsChangingStatus(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await adsService.deleteAd(ad.id);
      if (res.success) {
        toast.success(
          locale === 'ar' ? 'تم حذف الإعلان بنجاح' : 'Ad deleted successfully',
          locale === 'ar' ? 'حذف الإعلان' : 'Delete Ad'
        );
        onUpdated();
        onClose();
      } else {
        toast.error(res.message || (locale === 'ar' ? 'فشل في حذف الإعلان' : 'Failed to delete ad'));
      }
    } catch {
      toast.error(locale === 'ar' ? 'حدث خطأ أثناء حذف الإعلان' : 'Error deleting ad');
    } finally {
      setIsDeleting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
      {...modalProps}
      aria-labelledby="ad-details-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isChangingStatus && !isDeleting) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl bg-[#111C15] border border-zinc-800 p-6 sm:p-8 shadow-2xl text-white overflow-hidden"
        style={{
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.95)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* زر الإغلاق */}
        <button
          type="button"
          onClick={onClose}
          disabled={isChangingStatus || isDeleting}
          className="absolute top-5 right-5 p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto pr-1 flex-1">
          {/* صورة الإعلان */}
          <div className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 mb-5 max-h-72">
            <img
              src={formatAdImageUrl(ad.image)}
              alt={ad.title}
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.fallbackApplied) {
                  target.dataset.fallbackApplied = '1';
                  target.src = '/Sheep/hero.png';
                }
              }}
              className="w-full h-full object-cover"
            />
            {/* الشارات العائمة */}
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md ${
                  isActive
                    ? 'bg-emerald-500/90 text-white border border-emerald-400/40'
                    : 'bg-zinc-700/90 text-zinc-300 border border-zinc-600/40'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-300 animate-pulse' : 'bg-zinc-400'}`} />
                {isActive
                  ? locale === 'ar'
                    ? 'نشط حالياً'
                    : 'Active'
                  : locale === 'ar'
                  ? 'متوقف مؤقتاً'
                  : 'Inactive'}
              </span>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-black/75 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{ad.time_Show} {locale === 'ar' ? 'ثوانٍ' : 's'}</span>
              </span>
            </div>
          </div>

          {/* تفاصيل الإعلان */}
          <div className="space-y-4 mb-6">
            <div>
              <div className="text-[11px] font-mono text-zinc-500">ID: #{ad.id}</div>
              <h2 id="ad-details-title" className="text-xl sm:text-2xl font-black text-white mt-0.5">
                {ad.title}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-xs">
              <div>
                <span className="text-zinc-400 flex items-center gap-1 mb-1">
                  <Layout className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{locale === 'ar' ? 'نوع العرض:' : 'Ad Type:'}</span>
                </span>
                <span className="font-bold text-white">
                  {ad.type === AdsType.Banner || ad.type === 1
                    ? locale === 'ar'
                      ? 'بانر رئيسي عريض (Type 1)'
                      : 'Header Banner (Type 1)'
                    : locale === 'ar'
                    ? 'إعلان تفاعلي / بطاقة (Type 2)'
                    : 'Interactive Card (Type 2)'}
                </span>
              </div>

              <div>
                <span className="text-zinc-400 flex items-center gap-1 mb-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{locale === 'ar' ? 'مدة العرض:' : 'Duration:'}</span>
                </span>
                <span className="font-bold text-white">
                  {ad.time_Show} {locale === 'ar' ? 'ثانية لكل ظهور' : 'seconds per view'}
                </span>
              </div>
            </div>
          </div>

          {/* تأكيد الحذف إن طُلب */}
          {showDeleteConfirm ? (
            <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 text-xs mb-4 animate-fade-in">
              <div className="flex items-center gap-2 text-red-400 font-bold mb-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{locale === 'ar' ? 'هل أنت متأكد من رغبتك في حذف هذا الإعلان نهائياً؟' : 'Are you sure you want to permanently delete this ad?'}</span>
              </div>
              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>{locale === 'ar' ? 'نعم، احذف الإعلان' : 'Yes, Delete'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition-all cursor-pointer"
                >
                  {locale === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          ) : (
            /* أزرار التحكم: تغيير الحالة وحذف الإعلان */
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={isChangingStatus}
                className={`w-full sm:flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border border-zinc-700'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                }`}
              >
                {isChangingStatus ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isActive ? (
                  <>
                    <PowerOff className="w-4 h-4 text-emerald-400" />
                    <span>{locale === 'ar' ? 'إيقاف الإعلان مؤقتاً' : 'Deactivate Ad'}</span>
                  </>
                ) : (
                  <>
                    <Power className="w-4 h-4" />
                    <span>{locale === 'ar' ? 'تفعيل الإعلان الآن' : 'Activate Ad'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={isChangingStatus || isDeleting}
                className="w-full sm:w-auto py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{locale === 'ar' ? 'حذف الإعلان' : 'Delete'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
