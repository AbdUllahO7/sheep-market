import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useRouter, useSearchParams } from "@/compat/navigation";
import {
  CreditCard,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  LogOut,
  RotateCw,
  Tag,
  FileText,
  FileEdit,
  Infinity as InfinityIcon,
  Calendar,
  Hash,
  Home,
  MessageCircle,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n';
import { AuthLanguageSwitch } from '@/features/auth/components/AuthLanguageSwitch';
import { authService, extractPaymentUrl } from '@/features/auth/services/authService';
import type { CurrentSubscription } from '@/features/auth/types';

function SubscriptionPaymentInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshSubscription, checkVerificationStatus, logout } = useAuth();
  const { t, isRtl, locale } = useLanguage();

  const [currentSub, setCurrentSub] = useState<CurrentSubscription | null>(null);
  const [isNotFound404, setIsNotFound404] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [paying, setPaying] = useState<boolean>(false);
  const [checkingPayment, setCheckingPayment] = useState<boolean>(false);

  const [couponCode, setCouponCode] = useState<string>('');
  const [couponSuccess, setCouponSuccess] = useState<string>('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [paymentRedirectUrl, setPaymentRedirectUrl] = useState<string | null>(null);
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  /**
   * الخطوة 1 والخطوة 5 من وثيقة SheepMarket-Verification-Steps.pdf:
   * - عند الرجوع من بوابة الدفع استدعِ POST /api/Payments/CheckPaymentStatus?paymentId=... دائماً
   * - افحص GET /api/Subscription/GetCurrentSubscription
   *   إذا 404 -> لا يوجد اشتراك (لا يوجد دفع قبل رفع المستندات، ورقم الاشتراك يأتي من خطوة الرفع)
   */
  const fetchSubscriptionState = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');

    try {
      const urlPaymentId =
        searchParams?.get('paymentId') ||
        searchParams?.get('PaymentId') ||
        searchParams?.get('tap_id') ||
        searchParams?.get('id');
      const savedPid =
        typeof window !== 'undefined' ? localStorage.getItem('pending_subscription_payment_id') : null;
      const targetPid = urlPaymentId || savedPid;

      if (targetPid) {
        setPendingPaymentId(targetPid);
        try {
          const checkRes = await authService.checkPaymentStatus(targetPid);
          const st = String(checkRes.data?.status || '').toLowerCase();
          if (checkRes.success && (checkRes.data?.isSuccess || st === 'success' || st === 'paid' || st === 'completed')) {
            if (typeof window !== 'undefined') {
              localStorage.setItem('paid_subscription_verified', 'true');
              localStorage.removeItem('pending_subscription_payment_id');
            }
            setPendingPaymentId(null);
            setSuccessMessage(
              checkRes.message ||
                (locale === 'ar'
                  ? 'تم تأكيد عملية الدفع بنجاح! طلبك الآن قيد المراجعة لدى الإدارة.'
                  : 'Payment confirmed! Your request is now under review.')
            );
          } else if (!checkRes.success) {
            if ((checkRes.statusCode === 404 || checkRes.statusCode === 400 || checkRes.statusCode === 405) && typeof window !== 'undefined') {
              localStorage.removeItem('pending_subscription_payment_id');
            }
            if (urlPaymentId && checkRes.message && !checkRes.message.includes('405')) {
              setErrorMessage(checkRes.message);
            }
          }
        } catch {}
      }

      const subRes = await authService.getCurrentSubscription();
      if (
        subRes.success &&
        subRes.data &&
        subRes.statusCode !== 404 &&
        (subRes.data.subscriptionId || subRes.data.planName || subRes.data.status)
      ) {
        setCurrentSub(subRes.data);
        setIsNotFound404(false);
      } else {
        setCurrentSub(null);
        setIsNotFound404(true);
      }
    } catch {
      setCurrentSub(null);
      setIsNotFound404(true);
    } finally {
      setLoading(false);
    }
  }, [searchParams, locale]);

  useEffect(() => {
    fetchSubscriptionState();
  }, [fetchSubscriptionState]);

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    setErrorMessage('');
    setCouponSuccess('');
    try {
      const res = await authService.validateCoupon(couponCode.trim());
      if (res.success) {
        setCouponSuccess(
          res.message ||
            (locale === 'ar'
              ? `تم تطبيق الكوبون بنجاح! ${res.data?.discountPercentage ? `خصم ${res.data.discountPercentage}%` : ''}`
              : 'Coupon applied successfully!')
        );
      } else {
        // اعرض message من السيرفر كما هي
        setErrorMessage(res.message || (locale === 'ar' ? 'الكوبون غير صالح' : 'Invalid coupon'));
      }
    } catch {
      setErrorMessage(locale === 'ar' ? 'تعذر التحقق من الكوبون حالياً' : 'Failed to validate coupon');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  /**
   * الخطوة 4 من الوثيقة:
   * POST /api/Payments/CreateSubscriptionPayment · JSON
   * { "subscriptionId": 15, "coupon_Code": "SAVE10" }
   * إذا كان paymentUrl فارغاً، فالمبلغ دُفع بالكامل من المحفظة أو الكوبون <- خطوة 6 مباشرة.
   */
  const handlePayNow = async () => {
    if (!currentSub?.subscriptionId) {
      setErrorMessage(
        locale === 'ar'
          ? 'يرجى رفع مستندات التوثيق أولاً للحصول على رقم الاشتراك قبل الدفع.'
          : 'Please upload verification documents first before payment.'
      );
      return;
    }

    setPaying(true);
    setErrorMessage('');
    setSuccessMessage('');
    setPaymentRedirectUrl(null);

    try {
      const cleanCoupon = couponCode.trim();
      const targetSubId = Number(currentSub.subscriptionId);
      const isExpiredStatus = Number(currentSub.status) === 3 || Boolean(user?.subscriptionExpired);

      let res = isExpiredStatus
        ? await authService.createRenewalPayment(cleanCoupon || undefined)
        : await authService.createSubscriptionPayment(cleanCoupon || undefined, targetSubId);

      if (!res.success && res.statusCode === 404 && isExpiredStatus) {
        res = await authService.createSubscriptionPayment(cleanCoupon || undefined, targetSubId);
      }

      if (!res.success) {
        // اعرض message من السيرفر كما هي
        setErrorMessage(
          res.message ||
            (locale === 'ar'
              ? 'تعذر إنشاء رابط الدفع حالياً.'
              : 'Unable to create payment link right now.')
        );
        return;
      }

      const payData = (res.data || {}) as any;
      const pid = payData.paymentId || payData.id;
      if (pid && typeof window !== 'undefined') {
        localStorage.setItem('pending_subscription_payment_id', String(pid));
        setPendingPaymentId(String(pid));
      }

      const redirectUrl = extractPaymentUrl(payData);
      if (redirectUrl) {
        setPaymentRedirectUrl(redirectUrl);
        setSuccessMessage(
          locale === 'ar'
            ? 'تم إنشاء رابط الدفع بنجاح! جاري فتح بوابة الدفع في نافذة جديدة...'
            : 'Payment link created! Opening payment gateway in a new tab...'
        );
        if (typeof window !== 'undefined') {
          window.open(redirectUrl, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      // قاعدة الخطوة 4 من الوثيقة: "إذا كان paymentUrl فارغاً، فالمبلغ دُفع بالكامل من المحفظة أو الكوبون <- خطوة 6 مباشرة"
      if (typeof window !== 'undefined') {
        localStorage.setItem('paid_subscription_id', String(targetSubId));
        localStorage.setItem('paid_subscription_verified', 'true');
      }
      await refreshSubscription();
      await checkVerificationStatus();
      setSuccessMessage(
        res.message ||
          (locale === 'ar'
            ? 'تم سداد قيمة الاشتراك بالكامل! جاري نقلك لصفحة حالة المراجعة (الخطوة 6)...'
            : 'Subscription paid in full! Redirecting to review status...')
      );
      setTimeout(() => {
        router.push('/auth/pending-approval');
      }, 1200);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : locale === 'ar'
          ? 'فشل الاتصال بخادم الدفع'
          : 'Failed to connect to payment server'
      );
    } finally {
      setPaying(false);
    }
  };

  /**
   * الخطوة 5 من الوثيقة:
   * POST /api/Payments/CheckPaymentStatus?paymentId=...
   */
  const handleCheckPaymentStatus = async () => {
    const pid =
      pendingPaymentId ||
      (typeof window !== 'undefined' ? localStorage.getItem('pending_subscription_payment_id') : null);

    setCheckingPayment(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      if (pid) {
        const checkRes = await authService.checkPaymentStatus(pid);
        const st = String(checkRes.data?.status || '').toLowerCase();
        if (checkRes.success && (checkRes.data?.isSuccess || st === 'success' || st === 'paid' || st === 'completed')) {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('pending_subscription_payment_id');
            if (currentSub?.subscriptionId) {
              localStorage.setItem('paid_subscription_id', String(currentSub.subscriptionId));
            }
            localStorage.setItem('paid_subscription_verified', 'true');
          }
          setPendingPaymentId(null);
          await refreshSubscription();
          await fetchSubscriptionState();
          setSuccessMessage(
            checkRes.message ||
              (locale === 'ar'
                ? 'تم تأكيد الدفع بنجاح! طلبك الآن قيد المراجعة لدى الإدارة.'
                : 'Payment confirmed! Your request is under review.')
          );
          return;
        } else {
          // اعرض message من السيرفر كما هي
          setErrorMessage(
            checkRes.message ||
              (locale === 'ar'
                ? 'لم يكتمل تأكيد الدفع من البوابة بعد، يرجى المحاولة بعد قليل.'
                : 'Payment confirmation is still pending.')
          );
          return;
        }
      }

      await fetchSubscriptionState();
    } catch {
      setErrorMessage(locale === 'ar' ? 'تعذر التحقق من حالة الدفع حالياً' : 'Failed to verify payment status');
    } finally {
      setCheckingPayment(false);
    }
  };

  const getStatusBadge = (status?: number | string) => {
    const code = Number(status);
    if (code === 2 || status === 'Active') {
      return {
        label: locale === 'ar' ? 'نشط ومفعّل' : 'Active',
        className: 'bg-emerald-500/15 text-black border-emerald-500/30',
      };
    }
    if (code === 1 || status === 'Pending') {
      return {
        label: locale === 'ar' ? 'Pending — بانتظار إكمال الدفع' : 'Pending Payment',
        className: 'bg-emerald-500/15 text-black border-emerald-500/30',
      };
    }
    if (code === 3 || status === 'Expired') {
      return {
        label: locale === 'ar' ? 'منتهي — يتطلب التجديد' : 'Expired',
        className: 'bg-red-500/15 text-black border-red-500/30',
      };
    }
    return {
      label: locale === 'ar' ? 'غير مفعّل' : 'Inactive',
      className: 'bg-zinc-500/15 text-black border-zinc-500/30',
    };
  };

  const displayAmount = currentSub?.amount ?? 0;
  const displayPlanName =
    currentSub?.planName || (locale === 'ar' ? 'باقة الاشتراك المعتمدة' : 'Official Subscription Plan');
  const isAlreadyActive = Number(currentSub?.status) === 2 || currentSub?.status === 'Active';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F4F8F5] text-black flex flex-col justify-between relative overflow-hidden font-sans selection:bg-[#D3E2D8] selection:text-black"
    >
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-[#F4F8F5] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-[#D3E2D8]/60 rounded-full blur-3xl pointer-events-none" />

      {/* الهيدر */}
      <header className="relative z-20 w-full py-5 px-6 sm:px-12 flex items-center justify-between border-b border-[#D3E2D8] bg-white/90 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <div className="relative h-11 w-32 sm:w-40">
            <Image
              src="/Sheep/logo.png"
              alt="سوق الغنم"
              fill
              priority
              className={`object-contain ${isRtl ? 'object-right' : 'object-left'}`}
            />
          </div>
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/"
            className="text-xs font-semibold text-black hover:text-black transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#B8CEC0]"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{locale === 'ar' ? 'الرئيسية' : 'Home'}</span>
          </Link>
          <AuthLanguageSwitch />
          <button
            type="button"
            onClick={logout}
            className="text-xs font-semibold text-black hover:text-black transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#B8CEC0] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </header>

      {/* شريط التنقل بين الصفحات */}
      <div className="relative z-20 max-w-3xl w-full mx-auto px-4 pt-6">
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-white border border-[#D3E2D8] shadow-lg">
          <Link
            href="/auth/pending-approval"
            className="py-2.5 px-3 rounded-xl text-xs font-bold text-black hover:text-black hover:bg-[#E1EBE4] transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-black" />
            <span className="truncate">{locale === 'ar' ? 'التوثيق وحالة الطلب' : 'Verification & Status'}</span>
          </Link>

          <Link
            href="/auth/subscription-payment"
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-white text-black shadow-md transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <CreditCard className="w-4 h-4 shrink-0 text-black" />
            <span className="truncate">{locale === 'ar' ? 'إكمال الدفع والاشتراك' : 'Complete Payment'}</span>
          </Link>

          <Link
            href="/auth/update-documents"
            className="py-2.5 px-3 rounded-xl text-xs font-bold text-black hover:text-black hover:bg-[#E1EBE4] transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <FileEdit className="w-4 h-4 shrink-0 text-black" />
            <span className="truncate">{locale === 'ar' ? 'تعديل المستندات' : 'Update Documents'}</span>
          </Link>
        </div>
      </div>

      {/* المحتوى الرئيسي */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div
          className="w-full max-w-3xl rounded-3xl bg-white/95 backdrop-blur-2xl border border-[#B8CEC0] p-6 sm:p-10 shadow-2xl space-y-6"
          style={{
            boxShadow: '0 25px 60px rgba(30,44,34,0.12), 0 0 30px rgba(30,44,34,0.08)',
          }}
        >
          {/* عنوان الصفحة */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D3E2D8] pb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D3E2D8] to-[#D3E2D8] border border-emerald-400/30 flex items-center justify-center shadow-lg shrink-0">
                <CreditCard className="w-6 h-6 text-black" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-black border border-emerald-500/20">
                  <Sparkles className="w-3 h-3" />
                  <span>{locale === 'ar' ? 'الخطوة 4 و 5: إنشاء الدفع والتحقق' : 'Step 4 & 5: Payment & Verification'}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-black mt-1">
                  {locale === 'ar' ? 'إكمال دفع الاشتراك والتحقق من البوابة' : 'Complete Subscription Payment'}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchSubscriptionState}
              disabled={loading}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#B8CEC0] text-xs font-bold text-black hover:text-black flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'تحديث الحالة' : 'Refresh'}</span>
            </button>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-9 h-9 rounded-full border-2 border-[#A7C4B0] border-t-white animate-spin" />
              <p className="text-xs text-black">
                {locale === 'ar' ? 'جاري فحص سجل اشتراكك الحالي...' : 'Checking your subscription record...'}
              </p>
            </div>
          ) : isNotFound404 || !currentSub ? (
            /* قاعدة الوثيقة: 404 <- لا يوجد اشتراك: لا يوجد دفع قبل رفع المستندات، ورقم الاشتراك يأتي من خطوة الرفع */
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-500/40 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-black">
                <UploadCloud className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-black text-black">
                  {locale === 'ar'
                    ? 'لا يوجد سجل اشتراك حالياً (404) — يرجى رفع مستندات التوثيق أولاً'
                    : 'No Subscription Record Found (404) — Please Upload Documents First'}
                </h2>
                <p className="text-xs sm:text-sm text-black max-w-lg mx-auto leading-relaxed">
                  {locale === 'ar'
                    ? 'وفق نظام المنصة: لا يوجد دفع قبل رفع المستندات، ورقم الاشتراك (SubscriptionId) يُنشأ تلقائياً في خطوة رفع المستندات.'
                    : 'Payment requires uploading your verification documents first to generate your SubscriptionId.'}
                </p>
              </div>
              <Link
                href="/auth/pending-approval"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white text-black text-xs sm:text-sm font-black hover:bg-zinc-200 transition-all shadow-xl"
              >
                <FileText className="w-4 h-4" />
                <span>
                  {locale === 'ar'
                    ? 'الانتقال لاختيار الباقة ورفع المستندات (خطوة 2 و 3)'
                    : 'Go to Select Plan & Upload Documents'}
                </span>
                <ArrowIcon className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {/* بطاقة تفاصيل الاشتراك المسجل حالياً من GetCurrentSubscription */}
              <div className="rounded-2xl bg-gradient-to-br from-[#E1EBE4] to-[#F4F8F5] border border-[#B8CEC0] p-5 sm:p-6 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D3E2D8] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-black font-semibold">
                      {locale === 'ar' ? 'رقم الاشتراك (SubscriptionId):' : 'Subscription ID:'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E1EBE4] text-black text-xs font-mono font-bold border border-[#D3E2D8]">
                      <Hash className="w-3 h-3" />
                      {currentSub.subscriptionId}
                    </span>
                  </div>

                  <span
                    className={`text-xs px-3 py-1 rounded-full border font-bold ${getStatusBadge(currentSub.status).className}`}
                  >
                    {getStatusBadge(currentSub.status).label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-xl bg-white/90 border border-[#D3E2D8]">
                    <div className="text-[11px] text-black">
                      {locale === 'ar' ? 'اسم الباقة' : 'Plan Name'}
                    </div>
                    <div className="text-base font-black text-black mt-1">{displayPlanName}</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/90 border border-[#D3E2D8]">
                    <div className="text-[11px] text-black">
                      {locale === 'ar' ? 'المبلغ المستحق' : 'Amount Due'}
                    </div>
                    <div className="text-xl font-black text-black font-mono mt-0.5 flex items-baseline gap-1">
                      <span>{Number(displayAmount).toFixed(2)}</span>
                      <span className="text-xs font-normal text-black">
                        {locale === 'ar' ? 'د.ك' : 'KWD'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/90 border border-[#D3E2D8]">
                    <div className="text-[11px] text-black">
                      {locale === 'ar' ? 'مدة الصلاحية' : 'Validity Period'}
                    </div>
                    <div className="text-sm font-bold text-black mt-1 flex items-center gap-1.5">
                      {currentSub.isLifetime ? (
                        <>
                          <InfinityIcon className="w-4 h-4 text-black" />
                          <span>{locale === 'ar' ? 'مدى الحياة' : 'Lifetime'}</span>
                        </>
                      ) : (
                        <>
                          <Calendar className="w-4 h-4 text-black" />
                          <span>
                            {currentSub.remainingDays
                              ? `${currentSub.remainingDays} ${locale === 'ar' ? 'يوم' : 'Days'}`
                              : locale === 'ar'
                              ? 'حسب الباقة'
                              : 'Standard'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* حقل كوبون الخصم */}
              {!isAlreadyActive && (
                <div className="p-4 rounded-2xl bg-[#EAF2EC] border border-[#D3E2D8] space-y-2.5">
                  <label className="block text-xs font-bold text-black">
                    {locale === 'ar' ? 'كوبون الخصم (اختياري):' : 'Discount Coupon (Optional):'}
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder={locale === 'ar' ? 'أدخل كود الخصم إن وجد' : 'Enter coupon code'}
                        className="w-full py-2.5 px-3.5 bg-white border border-[#B8CEC0] rounded-xl text-xs text-black placeholder:text-black/55 focus:outline-none focus:border-[#496050]"
                      />
                      <Tag
                        className={`w-3.5 h-3.5 text-black absolute top-1/2 -translate-y-1/2 ${
                          isRtl ? 'left-3' : 'right-3'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleValidateCoupon}
                      disabled={isValidatingCoupon || !couponCode.trim()}
                      className="px-4 py-2.5 rounded-xl bg-[#E1EBE4] hover:bg-[#C5D9CC] border border-[#B8CEC0] text-xs font-bold text-black disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {isValidatingCoupon
                        ? locale === 'ar'
                          ? 'جاري الفحص...'
                          : 'Checking...'
                        : locale === 'ar'
                        ? 'تطبيق الكوبون'
                        : 'Apply'}
                    </button>
                  </div>
                  {couponSuccess && (
                    <p className="text-xs text-black flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{couponSuccess}</span>
                    </p>
                  )}
                </div>
              )}

              {/* رسائل السيرفر كما هي */}
              {errorMessage && (
                <div className="p-4 rounded-2xl bg-red-100 border border-red-500/50 text-black text-xs sm:text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-black shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-4 rounded-2xl bg-emerald-100/80 border border-emerald-500/40 text-black text-xs sm:text-sm flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-black shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {paymentRedirectUrl && (
                <a
                  href={paymentRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 px-5 rounded-2xl text-center text-sm font-black text-black bg-[#FACC15] hover:bg-[#FDE047] transition-all flex items-center justify-center gap-2 shadow-xl"
                >
                  <CreditCard className="w-5 h-5" />
                  <span>
                    {locale === 'ar'
                      ? 'اضغط هنا لفتح بوابة الدفع في صفحة جديدة الآن'
                      : 'Click Here to Open Payment Gateway in a New Tab'}
                  </span>
                  <ArrowIcon className="w-4 h-4" />
                </a>
              )}

              {/* أزرار الإجراءات */}
              <div className="pt-2 flex flex-col gap-3">
                {!isAlreadyActive ? (
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={paying}
                    className="w-full py-4 px-6 rounded-2xl text-sm sm:text-base font-black text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.01] shadow-2xl transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                  >
                    {paying ? (
                      <>
                        <div className="w-5 h-5 rounded-full border-2 border-black/20 border-t-black animate-spin" />
                        <span>
                          {locale === 'ar'
                            ? 'جاري إنشاء الدفع والتحويل للبوابة...'
                            : 'Creating payment & redirecting...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-5 h-5" />
                        <span>
                          {locale === 'ar'
                            ? `إكمال الدفع الآن (${Number(displayAmount).toFixed(2)} د.ك)`
                            : `Complete Payment Now (${Number(displayAmount).toFixed(2)} KWD)`}
                        </span>
                        <ArrowIcon className="w-4 h-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href="/auth/pending-approval"
                    className="w-full py-4 px-6 rounded-2xl text-sm font-black text-black bg-[#FACC15] hover:bg-[#FDE047] transition-all flex items-center justify-center gap-2 shadow-xl"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>
                      {locale === 'ar'
                        ? 'تم الدفع! الانتقال لصفحة حالة المراجعة'
                        : 'Payment Complete! View Review Status'}
                    </span>
                  </Link>
                )}

                {/* الخطوة 5: التحقق من حالة الدفع POST /api/Payments/CheckPaymentStatus?paymentId=... */}
                <button
                  type="button"
                  onClick={handleCheckPaymentStatus}
                  disabled={checkingPayment}
                  className="w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold text-black bg-[#FACC15]/10 border border-emerald-500/30 hover:bg-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RotateCw className={`w-4 h-4 ${checkingPayment ? 'animate-spin' : ''}`} />
                  <span>
                    {checkingPayment
                      ? locale === 'ar'
                        ? 'جاري استدعاء CheckPaymentStatus...'
                        : 'Verifying via CheckPaymentStatus...'
                      : locale === 'ar'
                      ? 'التحقق من نتيجة الدفع (CheckPaymentStatus بعد الرجوع من البوابة)'
                      : 'Verify Payment Result (CheckPaymentStatus)'}
                  </span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <Link
                    href="/auth/pending-approval"
                    className="py-3 px-4 rounded-xl text-xs font-bold text-black hover:text-black bg-[#EAF2EC] border border-[#B8CEC0] hover:bg-[#D3E2D8] transition-colors flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4 text-black" />
                    <span>{locale === 'ar' ? 'صفحة حالة التوثيق والطلب' : 'Verification Status Page'}</span>
                  </Link>

                  <a
                    href="https://wa.me/+96590000000"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-4 rounded-xl text-xs font-bold text-black hover:text-black bg-[#EAF2EC] border border-[#B8CEC0] hover:bg-[#D3E2D8] transition-colors flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-black" />
                    <span>{t.auth.contactSupport}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 w-full py-4 text-center text-xs text-black border-t border-[#D3E2D8] bg-white/90">
        {t.footer.rights}
      </footer>
    </div>
  );
}

export default function SubscriptionPaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F8F5] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#A7C4B0] border-t-white animate-spin" />
        </div>
      }
    >
      <SubscriptionPaymentInner />
    </Suspense>
  );
}
