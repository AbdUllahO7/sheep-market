import React, { useState, useEffect, useCallback } from 'react';
import Link from "@/compat/Link";
import { RefreshCw, AlertTriangle, ShieldCheck, CreditCard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';

interface SubscriptionAccessGateProps {
  children: React.ReactNode;
  onAllowed?: () => void;
}

/**
 * 2.1 بوابة التحقق من الاشتراك (Subscription Gate)
 * آلية العمل حسب SUBSCRIPTION_AUCTION_SYSTEM.md:
 * 1. يُطبّق فقط على الأدوار: Customer, StoreOwner, StableOwner, Advertiser
 * 2. يستدعي GET Subscription/GetCurrentSubscription
 * 3. لو فشل الطلب بـ statusCode == 400 والرسالة تحتوي "لا يوجد اشتراك" أو "لا يوجد اشتراك حالي" -> يفتح شاشة شراء اشتراك ثم يعيد الفحص بعد الشراء
 * 4. أي فشل آخر -> عرض AppErrorWidget مع زر إعادة محاولة
 * 5. عند النجاح -> استدعاء onAllowed وعرض المحتوى
 */
export const SubscriptionAccessGate: React.FC<SubscriptionAccessGateProps> = ({
  children,
  onAllowed,
}) => {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [checking, setChecking] = useState<boolean>(true);
  const [hasSubscription, setHasSubscription] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkSubscription = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setChecking(false);
      return;
    }

    // يُطبّق فقط على الأدوار المحددة (Customer, StoreOwner, StableOwner, Advertiser)
    const targetRoles = ['Customer', 'StoreOwner', 'StableOwner', 'Advertiser'];
    if (!targetRoles.includes(user.role)) {
      setHasSubscription(true);
      setChecking(false);
      if (onAllowed) onAllowed();
      return;
    }

    setChecking(true);
    setErrorMessage(null);

    try {
      const res = await authService.getCurrentSubscription();

      if (res.success && res.data) {
        const sub = res.data;
        const statusCode = Number(sub.status ?? 0);
        const isStatusActive = statusCode === 2 || sub.status === 'Active';
        const isLifetime = Boolean(sub.isLifetime);
        const remainingDays = Number(sub.remainingDays ?? 0);
        const notExpired = sub.endDate ? new Date(sub.endDate).getTime() > Date.now() : true;
        const isActive = isStatusActive && (isLifetime || (remainingDays > 0 && notExpired));

        if (isActive) {
          setHasSubscription(true);
          if (onAllowed) onAllowed();
        } else {
          // منتهي أو بانتظار الدفع
          setHasSubscription(false);
        }
      } else {
        // فحص رمز الخطأ والرسالة
        const msg = (res.message || '').toLowerCase();
        const isNoSubscription =
          res.statusCode === 400 ||
          msg.includes('لا يوجد اشتراك') ||
          msg.includes('لا يوجد اشتراك حالي') ||
          msg.includes('no subscription');

        if (isNoSubscription) {
          setHasSubscription(false);
        } else {
          setErrorMessage(res.message || 'حدث خطأ أثناء التحقق من صلاحية الاشتراك');
        }
      }
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : 'فشل في الاتصال بخادم الاشتراكات');
    } finally {
      setChecking(false);
    }
  }, [isAuthenticated, user, onAllowed]);

  useEffect(() => {
    if (!authLoading) {
      checkSubscription();
    }
  }, [authLoading, checkSubscription]);

  if (authLoading || checking) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center p-8 bg-black/90 text-white rounded-3xl border border-[#222]">
        <RefreshCw className="w-8 h-8 animate-spin text-[#7D9B86] mb-3" />
        <p className="text-sm text-[#D3E2D8]">جاري التحقق من صلاحية الاشتراك الرسمي...</p>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="min-h-[350px] flex flex-col items-center justify-center p-8 bg-[#111C15] text-white rounded-3xl border border-red-500/30 text-center max-w-lg mx-auto my-8">
        <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold mb-2">تعذر التحقق من الاشتراك</h3>
        <p className="text-xs text-[#7D9B86] mb-6 leading-relaxed">{errorMessage}</p>
        <button
          type="button"
          onClick={checkSubscription}
          className="px-6 py-2.5 rounded-xl text-xs font-bold text-black bg-white hover:bg-[#E1EBE4] transition-all flex items-center gap-2 cursor-pointer shadow-lg"
        >
          <RefreshCw className="w-4 h-4" />
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  if (!hasSubscription) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center p-8 bg-[#0D1610] text-white rounded-3xl border border-emerald-500/20 text-center max-w-lg mx-auto my-8">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4 shadow-lg">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold mb-2">الاشتراك العام مطلوب</h3>
        <p className="text-xs text-[#7D9B86] mb-6 leading-relaxed">
          وفقاً لضوابط المنصة، يتطلب دور حسابك ({user?.role}) تفعيل اشتراك معتمد للوصول إلى هذه الميزة.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Link
            href="/auth/subscription-payment"
            className="px-8 py-3 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-105 transition-all cursor-pointer shadow-xl flex items-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            <span>استكمال الدفع وتفعيل الاشتراك</span>
          </Link>
          <Link
            href="/auth/pending-approval"
            className="px-6 py-3 rounded-xl text-xs font-bold text-zinc-300 hover:text-white bg-white/5 border border-zinc-700 hover:bg-white/10 transition-colors"
          >
            حالة التوثيق والوثائق
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
