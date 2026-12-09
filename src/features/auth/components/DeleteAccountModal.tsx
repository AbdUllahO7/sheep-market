import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { authService } from '@/features/auth/services/authService';
import { useLanguage } from '@/i18n';
import { useModalAccessibility } from '@/core/hooks';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({ isOpen, onClose }) => {
  const { logout } = useAuth();
  const { isRtl, locale } = useLanguage();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss: !isDeleting,
  });

  if (!isOpen) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await authService.deleteAccount();

      if (!res.success) {
        if (res.statusCode === 409) {
          setErrorMessage(
            locale === 'ar'
              ? 'لا يمكن حذف الحساب حالياً نظراً لوجود مزاد أو بث مباشر نشط أو دفعة مالية معلقة (409). يرجى إنهاء كافة العمليات النشطة أولاً.'
              : 'Cannot delete account currently due to active auction, live stream, or pending payment (409). Please complete all active operations first.'
          );
        } else {
          setErrorMessage(
            res.message ||
              (locale === 'ar'
                ? 'فشل في حذف الحساب. يرجى المحاولة لاحقاً.'
                : 'Failed to delete account. Please try again later.')
          );
        }
        setIsDeleting(false);
        return;
      }

      // نجح الحذف
      setIsDeleting(false);
      onClose();
      await logout();
      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
    } catch (err) {
      setIsDeleting(false);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : locale === 'ar'
          ? 'حدث خطأ غير متوقع أثناء معالجة الطلب.'
          : 'An unexpected error occurred.'
      );
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
      {...modalProps}
      aria-labelledby="delete-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onClose();
      }}
    >
      <div
        ref={modalRef}
        className={`relative w-full max-w-md rounded-3xl bg-[#111C15] border border-red-500/30 p-6 sm:p-8 shadow-2xl ${
          isRtl ? 'text-right' : 'text-left'
        } text-white overflow-hidden transition-all`}
        style={{
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(239, 68, 68, 0.15)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* توهج خلفي تحذيري */}
        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-red-500/10 blur-3xl pointer-events-none" />

        {/* زر الإغلاق */}
        <button
          type="button"
          onClick={onClose}
          disabled={isDeleting}
          className={`absolute top-5 ${
            isRtl ? 'left-5' : 'right-5'
          } p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50`}
        >
          <X className="w-5 h-5" />
        </button>

        {/* أيقونة ورأس المودال */}
        <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-zinc-800">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shadow-lg shrink-0">
            <Trash2 className="w-6 h-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 mb-1">
              <ShieldAlert className="w-3 h-3" />
              <span>{locale === 'ar' ? 'إجراء نهائي' : 'Permanent Action'}</span>
            </div>
            <h2 id="delete-account-title" className="text-lg sm:text-xl font-black text-white">
              {locale === 'ar' ? 'حذف الحساب نهائياً' : 'Delete Account Permanently'}
            </h2>
          </div>
        </div>

        {/* تنبيه تحذيري */}
        <div className="p-4 rounded-2xl bg-red-950/30 border border-red-500/40 text-red-200 text-xs sm:text-sm mb-5 leading-relaxed space-y-2">
          <div className="flex items-center gap-2 font-bold text-red-400">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{locale === 'ar' ? 'تنبيه هام لا يمكن التراجع عنه:' : 'Important Warning:'}</span>
          </div>
          <p className="text-zinc-300">
            {locale === 'ar'
              ? 'عند تأكيد الحذف، سيتم إغلاق حسابك ومسح صلاحياتك نهائياً من منصة سوق الغنم وفق القواعد المعتمدة في النظام.'
              : 'Upon confirmation, your account will be permanently deleted from Horses Market platform in accordance with platform policies.'}
          </p>
        </div>

        {/* رسالة الخطأ في حال الرفض (مثال: 409 مع مزاد نشط) */}
        {errorMessage && (
          <div className="mb-5 p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-500/50 text-emerald-200 text-xs flex items-start gap-2 shadow-inner">
            <AlertTriangle className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* الأزرار */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-zinc-300 bg-white/5 hover:bg-white/10 border border-zinc-700 transition-colors disabled:opacity-50"
          >
            {locale === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-red-500/20 disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{locale === 'ar' ? 'جاري الحذف...' : 'Deleting...'}</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>{locale === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
