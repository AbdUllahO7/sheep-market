import React from 'react';
import { ShieldAlert, LogIn, Home, Lock } from 'lucide-react';
import { useModalAccessibility } from '@/core/hooks';

interface SessionExpiredModalProps {
  isOpen: boolean;
  message?: string;
  onLogin: () => void;
  onHome?: () => void;
}

export const SessionExpiredModal: React.FC<SessionExpiredModalProps> = ({
  isOpen,
  message,
  onLogin,
  onHome,
}) => {
  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    canDismiss: false,
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
      dir="rtl"
      {...modalProps}
      aria-labelledby="session-expired-title"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-md rounded-3xl bg-[#111C15] border border-[#1E2C22] p-6 sm:p-8 shadow-2xl text-center text-white overflow-hidden transition-all transform scale-100"
        style={{
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(217, 119, 6, 0.1)',
        }}
      >
        {/* Glow effects */}
        <div className="absolute -top-20 -right-20 w-44 h-44 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-44 h-44 rounded-full bg-white/5 blur-3xl pointer-events-none" />

        {/* Security badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 mb-5">
          <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
          <span>تنبيه أمان الجلسة</span>
        </div>

        {/* Icon */}
        <div className="mx-auto mb-4 relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-[#1E2E24] via-[#19291E] to-[#111C15] border border-emerald-500/30 shadow-inner shadow-emerald-500/5">
          <div className="absolute inset-0 rounded-2xl bg-emerald-500/10 blur-md pointer-events-none" />
          <Lock className="w-9 h-9 text-emerald-400 relative z-10" />
        </div>

        {/* Title */}
        <h2
          id="session-expired-title"
          className="text-xl sm:text-2xl font-black text-white mb-2 tracking-tight"
        >
          انتهت صلاحية الجلسة
        </h2>

        {/* Message */}
        <p className="text-sm font-semibold text-emerald-200/90 mb-2">
          {message || 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً'}
        </p>
        <p className="text-xs text-neutral-400 mb-6 leading-relaxed">
          لحماية بيانات حسابك وأمان عملياتك، يرجى إعادة تسجيل الدخول للمتابعة في منصة سوق الغنم.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onLogin}
            autoFocus
            className="w-full py-3.5 px-5 rounded-2xl text-sm font-bold text-white bg-gradient-to-r from-[#2a2a2a] via-[#3a3a3a] to-[#2a2a2a] hover:from-emerald-600 hover:to-emerald-500 border border-zinc-600 hover:border-emerald-400 shadow-xl hover:shadow-emerald-500/20 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
          >
            <LogIn className="w-4 h-4 text-emerald-400 group-hover:text-white" />
            <span>تسجيل الدخول الآن</span>
          </button>

          {onHome && (
            <button
              type="button"
              onClick={onHome}
              className="w-full py-3 px-5 rounded-2xl text-xs font-semibold text-neutral-400 hover:text-white bg-transparent hover:bg-white/5 border border-transparent hover:border-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>العودة إلى الصفحة الرئيسية</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

