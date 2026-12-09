import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Wallet, X, AlertCircle, History, RefreshCw, Sparkles, Gift, MessageCircle } from 'lucide-react';
import { walletService, type WalletTransaction } from '../services/walletService';
import { useLanguage } from '@/i18n/LanguageContext';
import { useModalAccessibility } from '@/core/hooks';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredAmount?: number;
  initialMessage?: string;
}

/**
 * نافذة المحفظة الإلكترونية (Wallet Modal)
 * تُعرض عبر React Portal وتُظهر الرصيد المتاح وسجل المعاملات الممنوحة من الإدارة (الآدمن) فقط.
 * ملاحظة: تم إلغاء شحن الرصيد من خارج الباقة وفق سياسة المنصة؛ فالرصيد يُمنح كإهداء حصري من الإدارة.
 */
export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  requiredAmount,
  initialMessage,
}) => {
  const { t, isRtl } = useLanguage();
  const modalT = t.walletModal;

  const [mounted, setMounted] = useState<boolean>(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialMessage || null);
  const [topupAmount, setTopupAmount] = useState<number | ''>(50);
  const [isToppingUp, setIsToppingUp] = useState<boolean>(false);

  const handleTopup = async () => {
    const amountNum = Number(topupAmount);
    if (!amountNum || amountNum <= 0) {
      setErrorMessage(isRtl ? 'يرجى إدخال مبلغ شحن صحيح' : 'Please enter a valid amount');
      return;
    }
    setIsToppingUp(true);
    setErrorMessage(null);
    try {
      const res = await walletService.createWalletTopup(amountNum);
      if (res.success && res.data) {
        const redirectUrl =
          res.data.paymentUrl ||
          res.data.paymentURL ||
          res.data.url ||
          res.data.redirectUrl ||
          res.data.checkoutUrl;
        if (redirectUrl && typeof window !== 'undefined') {
          window.location.href = redirectUrl;
          return;
        }
        await fetchWalletData();
      } else {
        setErrorMessage(
          res.message ||
            (isRtl ? 'تعذر إنشاء رابط شحن المحفظة، يرجى المحاولة لاحقاً' : 'Failed to create top-up link')
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || (isRtl ? 'حدث خطأ أثناء شحن المحفظة' : 'Top-up error'));
    } finally {
      setIsToppingUp(false);
    }
  };

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss: true,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchWalletData = async () => {
    setIsLoading(true);
    try {
      const [balRes, txRes] = await Promise.all([
        walletService.getMyWallet(),
        walletService.getMyTransactions(),
      ]);

      if (balRes.success && typeof balRes.data === 'number') {
        setBalance(balRes.data);
      }
      if (txRes.success && Array.isArray(txRes.data)) {
        setTransactions(txRes.data);
      }
    } catch (e) {
      console.warn('Wallet fetch error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchWalletData();
      if (initialMessage) {
        setErrorMessage(initialMessage);
      }
    }
  }, [isOpen, initialMessage]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      dir={isRtl ? "rtl" : "ltr"}
      {...modalProps}
      aria-labelledby="wallet-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className={`relative w-full max-w-lg rounded-3xl bg-[#111C15] border border-[#1E2C22] p-6 sm:p-8 shadow-2xl ${
          isRtl ? 'text-right' : 'text-left'
        } text-white overflow-hidden max-h-[90vh] flex flex-col my-auto transition-all`}
        style={{
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(217, 119, 6, 0.1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* تأثيرات التوهج الخلفية */}
        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 rounded-full bg-white/5 blur-3xl pointer-events-none" />

        {/* زر الإغلاق */}
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-5 ${
            isRtl ? 'left-5' : 'right-5'
          } p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer z-20`}
          aria-label={modalT.close}
        >
          <X className="w-5 h-5" />
        </button>

        {/* رأس النافذة */}
        <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-zinc-800 shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-[#222] to-[#142219] border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-1">
              <Sparkles className="w-3 h-3" />
              <span>{modalT.badge}</span>
            </div>
            <h2 id="wallet-modal-title" className="text-lg sm:text-xl font-black text-white">{modalT.title}</h2>
            <p className="text-xs text-zinc-400">{modalT.description}</p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* بطاقة الرصيد المتاح */}
        <div className="rounded-2xl bg-gradient-to-br from-[#19291E] to-[#111C15] border border-[#1E2C22] p-5 mb-4 flex items-center justify-between shrink-0 shadow-inner">
          <div>
            <span className="text-xs font-semibold text-zinc-400 block mb-1">{modalT.availableBalance}</span>
            <div className="text-3xl font-black text-white flex items-baseline gap-2 font-mono">
              <span>{isLoading ? '...' : (balance !== null ? balance.toLocaleString() : '0')}</span>
              <span className="text-sm font-semibold text-emerald-400">{modalT.currency}</span>
            </div>
            {requiredAmount !== undefined && balance !== null && balance < requiredAmount && (
              <span className="text-[11px] text-red-400 font-semibold mt-1 block">
                {isRtl
                  ? `الرصيد المطلوب: ${requiredAmount} ${modalT.currency} (الرصيد الحالي غير كافٍ)`
                  : `Required: ${requiredAmount} ${modalT.currency} (Insufficient balance)`}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={fetchWalletData}
            disabled={isLoading}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer border border-white/10 shadow-sm"
            title={modalT.refreshBalance}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>

        {/* شحن رصيد المحفظة المباشر */}
        <div className="mb-4 p-4 rounded-2xl bg-zinc-900/90 border border-emerald-500/30 space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-400">
              {isRtl ? 'شحن رصيد المحفظة' : 'Top-up Wallet Balance'}
            </span>
            <div className="flex items-center gap-1.5">
              {[10, 25, 50, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTopupAmount(preset)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    Number(topupAmount) === preset
                      ? 'bg-emerald-400 text-black'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              step="any"
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value ? Number(e.target.value) : '')}
              placeholder={isRtl ? 'أدخل مبلغ الشحن' : 'Amount'}
              className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-400 text-white text-xs outline-none font-mono"
            />
            <button
              type="button"
              onClick={handleTopup}
              disabled={isToppingUp || !topupAmount || Number(topupAmount) <= 0}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 hover:brightness-110 text-black text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shrink-0"
            >
              {isToppingUp
                ? isRtl
                  ? 'جاري التحويل...'
                  : 'Processing...'
                : isRtl
                ? 'شحن المحفظة الآن'
                : 'Top-up Now'}
            </button>
          </div>
        </div>

        {/* تنبيه سياسة الرصيد: إهداء حصري من الإدارة فقط */}
        <div className="mb-4 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs space-y-2 shrink-0">
          <div className="flex items-center gap-2 font-bold text-emerald-400 text-sm">
            <Gift className="w-4 h-4 shrink-0" />
            <span>{modalT.adminGiftNoticeTitle}</span>
          </div>
          <p className="text-zinc-300 leading-relaxed text-xs">
            {modalT.adminGiftNoticeDesc}
          </p>
          <div className="pt-1">
            <a
              href="https://wa.me/+96590000000?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%B1%D8%B5%D9%8A%D8%AF%20%D8%A7%D9%84%D9%85%D8%AD%D9%81%D8%B8%D8%A9"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition-all cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>{modalT.contactAdmin}</span>
            </a>
          </div>
        </div>

        {/* عنوان سجل المعاملات */}
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-zinc-800 shrink-0">
          <History className="w-4 h-4 text-zinc-400" />
          <span className="text-xs font-bold text-zinc-200">{modalT.historyTab}</span>
        </div>

        {/* قائمة المعاملات السابقة وحركات الرصيد الممنوح */}
        <div className="overflow-y-auto flex-1 pr-1 space-y-2 min-h-[140px]">
          {isLoading ? (
            <div className="py-8 text-center text-xs text-zinc-500 flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
              <span>{isRtl ? 'جاري جلب بيانات المحفظة...' : 'Loading wallet data...'}</span>
            </div>
          ) : transactions.length > 0 ? (
            transactions.map((tx, idx) => (
              <div
                key={tx.id || idx}
                className="p-3.5 rounded-2xl bg-[#142219] border border-zinc-800/80 flex items-center justify-between text-xs hover:border-zinc-700 transition-colors"
              >
                <div>
                  <span className="font-bold text-white block mb-0.5">{tx.description || modalT.defaultTxDesc}</span>
                  {tx.createdAt && (
                    <span className="text-[10px] text-zinc-500">
                      {new Date(tx.createdAt).toLocaleDateString(isRtl ? 'ar-KW' : 'en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <span className={`font-mono font-bold text-sm ${
                  Number(tx.amount) >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {Number(tx.amount) >= 0 ? `+${tx.amount}` : tx.amount} {modalT.currency}
                </span>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-xs text-zinc-400 leading-relaxed px-4">
              {modalT.noTransactions}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
