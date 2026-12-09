import React, { useState, useEffect } from 'react';
import Link from "@/compat/Link";
import { CheckCircle2, ShieldCheck, Sparkles, X, ArrowLeft, ArrowRight, CreditCard, AlertCircle, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService, extractPaymentUrl } from '../services/authService';
import type { SubscriptionPlan } from '../types';
import { useLanguage } from '@/i18n/LanguageContext';
import { useModalAccessibility } from '@/core/hooks';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess?: () => void;
  canDismiss?: boolean;
}

const normalizeRole = (role?: string | number): string => {
  if (!role) return '';
  const str = String(role).toLowerCase().replace(/[\s_-]+/g, '');
  if (str.includes('customer') || str.includes('buyer') || str.includes('individual') || str === '1') return 'Customer';
  if (str.includes('store') || str.includes('shop') || str.includes('merchant') || str === '2') return 'StoreOwner';
  if (str.includes('stable') || str.includes('stud') || str.includes('marbat') || str === '3') return 'StableOwner';
  if (str.includes('advertiser') || str === '4') return 'Advertiser';
  return String(role);
};

const getRoleDefaultPlans = (role?: string): SubscriptionPlan[] => {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case 'Customer':
      return [
        {
          id: 1,
          title: 'باقة المشتري والمزايد',
          description: 'تتيح لك استخدام كامل مميزات المنصة والمزايدة والتواصل الموثق',
          price: 15,
          currency: 'د.ك',
          durationDays: 30,
          features: [
            'المزايدة الفورية في كافة المزادات الحية للأغنام والنوادر',
            'التواصل المباشر والآمن عبر المحادثات الخاصة مع البائعين',
            'إمكانية استخدام المنصة وفق ضوابط التوثيق الرسمية',
            'مشاهدة البثوث المباشرة مع التفاعل اللحظي',
          ],
        },
      ];
    case 'StoreOwner':
      return [
        {
          id: 2,
          title: 'باقة التاجر المعتمد',
          description: 'تفعيل كامل صلاحيات حساب المتجر وعرض المنتجات والمزادات',
          price: 45,
          currency: 'د.ك',
          durationDays: 30,
          features: [
            'إمكانية إدارة المتجر وعرض مستلزمات الغنم',
            'إنشاء مزادات حية وإطلاق بثوث مباشرة معتمدة',
            'توثيق حساب المتجر والشارة المعتمدة للعملاء',
            'دعم فني مخصص وإشعارات فورية بالصفقات',
          ],
        },
      ];
    case 'StableOwner':
      return [
        {
          id: 3,
          title: 'باقة الإسطبل والمربط المعتمد',
          description: 'تفعيل حساب الإسطبل لعرض الخيول والخدمات وإقامة المزادات',
          price: 60,
          currency: 'د.ك',
          durationDays: 30,
          features: [
            'عرض الخيول الأصيلة وخدمات الإيواء والتشبية والتدريب',
            'إقامة المزادات الرسمية والبث المباشر للإسطبل',
            'توثيق رسمي وشارة المربط المعتمد',
            'لوحة تحكم متقدمة وإشعارات فورية بالمزايدات',
          ],
        },
      ];
    default:
      return [
        {
          id: 1,
          title: 'باقة سوق الغنم الرسمية',
          description: 'تفعيل كامل صلاحيات الحساب المعتمد',
          price: 25,
          currency: 'د.ك',
          durationDays: 30,
          features: [
            'المزايدة الحية في كافة المزادات',
            'التواصل المباشر والآمن مع البائعين',
            'إشعارات فورية وتوثيق الصفقات',
          ],
        },
      ];
  }
};

/**
 * تدفق شراء وتفعيل الاشتراك العام المخصص لدور المستخدم:
 * يتم استدعاء authService.getMyPlans() لجلب الباقات المسموحة للمستخدم وفق دوره (Subscription/GetMyPlan)
 * وليس باقات الميزات (FeaturePlansManagement/GetPlans)
 * زر "متابعة" -> كوبون خصم -> POST Payments/CreateSubscriptionPayment { subscriptionId, coupon_Code }
 */
export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  canDismiss = true,
}) => {
  const { t, isRtl } = useLanguage();
  const subT = t.subscriptionModal;
  const { user, hasActiveSubscription, refreshSubscription } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | number | null>(null);
  const [currentSubId, setCurrentSubId] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [paying, setPaying] = useState<boolean>(false);
  const [couponCode, setCouponCode] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successInfo, setSuccessInfo] = useState<string>('');
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const [isPendingKnet, setIsPendingKnet] = useState<boolean>(false);
  const [isCheckingPending, setIsCheckingPending] = useState<boolean>(false);

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss,
  });

  const selectedPlan = plans.find((p) => String(p.id) === String(selectedPlanId)) || plans[0] || null;

  useEffect(() => {
    if (!isOpen) return;

    if (typeof window !== 'undefined') {
      const savedPid = localStorage.getItem('pending_subscription_payment_id');
      if (savedPid) {
        setPendingPaymentId(savedPid);
        setIsPendingKnet(true);
      }
    }

    const fetchPlans = async () => {
      setLoading(true);
      try {
        const [plansRes, subRes] = await Promise.allSettled([
          authService.getMyPlans(),
          authService.getCurrentSubscription(),
        ]);

        if (subRes.status === 'fulfilled' && subRes.value.success && subRes.value.data) {
          const sid = subRes.value.data.subscriptionId;
          if (sid && !isNaN(Number(sid))) {
            setCurrentSubId(Number(sid));
          }
        }

        if (plansRes.status === 'fulfilled' && plansRes.value.success && plansRes.value.data && plansRes.value.data.length > 0) {
          setPlans(plansRes.value.data);
          setSelectedPlanId(plansRes.value.data[0].id);
        } else {
          // خطط افتراضية حسب الدور إن لم يرد السيرفر
          const defaults = getRoleDefaultPlans(user?.role);
          setPlans(defaults);
          setSelectedPlanId(defaults[0]?.id ?? null);
        }
      } catch {
        const defaults = getRoleDefaultPlans(user?.role);
        setPlans(defaults);
        setSelectedPlanId(defaults[0]?.id ?? null);
      } finally {
        setLoading(false);
      }
    };

    fetchPlans();
  }, [isOpen, user?.role]);

  if (!isOpen || hasActiveSubscription) return null;

  const handleSubscribe = async () => {
    setPaying(true);
    setErrorMessage('');
    setSuccessInfo('');

    try {
      const cleanCoupon = couponCode.trim();
      if (cleanCoupon) {
        const couponCheck = await authService.validateCoupon(cleanCoupon);
        if (!couponCheck.success) {
          setErrorMessage(couponCheck.message || 'الكوبون المدخل غير صالح أو انتهت مرات استخدامه');
          setPaying(false);
          return;
        }
      }

      const targetSubId = currentSubId || (selectedPlan?.id && !isNaN(Number(selectedPlan.id))
        ? Number(selectedPlan.id)
        : 1);
      const isRenewal = Boolean(user?.subscriptionExpired);
      let res = isRenewal
        ? await authService.createRenewalPayment(cleanCoupon || undefined)
        : await authService.createSubscriptionPayment(cleanCoupon || undefined, targetSubId);

      // إذا رد السيرفر بـ 404 (لعدم وجود اشتراك سابق للتجديد في قاعدة البيانات للمستخدم)، يتم التحويل التلقائي لإنشاء اشتراك جديد
      if (!res.success && res.statusCode === 404 && isRenewal) {
        res = await authService.createSubscriptionPayment(cleanCoupon || undefined, targetSubId);
      }

      if (res.statusCode === 409) {
        setErrorMessage(isRtl ? 'هناك دفعة معلقة حالياً، يرجى الانتظار قليلاً أو إعادة الفحص.' : 'There is a pending payment currently. Please wait or recheck.');
        setPaying(false);
        return;
      }

      if (res.statusCode === 502) {
        setErrorMessage(subT.gateway502Error);
        setPaying(false);
        return;
      }

      if (res.success && res.data) {
        const data = res.data as any;
        const pid = data.paymentId || data.id;
        if (pid) {
          localStorage.setItem('pending_subscription_payment_id', String(pid));
          setPendingPaymentId(String(pid));
        }

        const redirectUrl = extractPaymentUrl(data);
        if (redirectUrl) {
          if (typeof window !== 'undefined') {
            window.open(redirectUrl, '_blank', 'noopener,noreferrer');
          }
          return;
        }

        if (pid) {
          const checkRes = await authService.checkPaymentStatus(pid);
          if (checkRes.data?.status === 'Pending' || checkRes.statusCode === 202) {
            setIsPendingKnet(true);
            setErrorMessage(subT.knetProcessingNotice);
            setPaying(false);
            return;
          }
        }

        await refreshSubscription();
        setSuccessInfo(subT.successActivated);
        setTimeout(() => {
          if (onSuccess) onSuccess();
          if (onClose) onClose();
        }, 1200);
      } else {
        let msg = res.message || subT.defaultPaymentError;
        if (res.statusCode === 404 && (msg.includes('الاشتراك غير موجود') || msg.toLowerCase().includes('not found'))) {
          msg = subT.noSubscriptionRecordError;
        }
        setErrorMessage(msg);
      }
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : subT.connectionError);
    } finally {
      setPaying(false);
    }
  };

  const handleRecheckPayment = async () => {
    const pid = pendingPaymentId || (typeof window !== 'undefined' ? localStorage.getItem('pending_subscription_payment_id') : null);
    if (!pid) return;

    setIsCheckingPending(true);
    setErrorMessage('');
    try {
      const checkRes = await authService.checkPaymentStatus(pid);
      if (checkRes.success || checkRes.data?.isSuccess) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('pending_subscription_payment_id');
        }
        setIsPendingKnet(false);
        await refreshSubscription();
        setSuccessInfo(subT.successActivated);
        setTimeout(() => {
          if (onSuccess) onSuccess();
          if (onClose) onClose();
        }, 1200);
      } else if (checkRes.data?.status === 'Pending') {
        setErrorMessage(subT.paymentPendingBank);
      } else {
        setErrorMessage(checkRes.message || subT.paymentFailedOrCancelled);
        setIsPendingKnet(false);
      }
    } catch {
      setErrorMessage(subT.verifyStatusFailed);
    } finally {
      setIsCheckingPending(false);
    }
  };

  const getRoleLabel = () => {
    switch (user?.role) {
      case 'Customer':
        return subT.customerRole;
      case 'StoreOwner':
        return subT.storeOwnerRole;
      case 'StableOwner':
        return subT.stableOwnerRole;
      default:
        return subT.verifiedUserRole;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
      dir={isRtl ? "rtl" : "ltr"}
      {...modalProps}
      aria-labelledby="subscription-modal-title"
    >
      <div
        ref={modalRef}
        className={`relative w-full max-w-lg rounded-3xl bg-[#111C15] border border-[#1E2C22] p-6 sm:p-8 shadow-2xl ${
          isRtl ? 'text-right' : 'text-left'
        } text-white overflow-hidden`}
        style={{
          boxShadow: '0 20px 60px rgba(0,0,0,0.8), 0 0 30px rgba(209, 209, 209, 0.05)',
        }}
      >
        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-white/5 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 rounded-full bg-[#496050]/10 blur-3xl pointer-events-none" />

        {canDismiss && onClose && (
          <button
            type="button"
            onClick={onClose}
            className={`absolute top-4 ${
              isRtl ? 'left-4' : 'right-4'
            } p-2 rounded-full text-[#7D9B86] hover:text-white hover:bg-white/10 transition-colors cursor-pointer`}
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1E2C22] to-[#496050] border border-[#D3E2D8]/30 flex items-center justify-center text-white shadow-lg shrink-0">
            <Sparkles className="w-6 h-6 text-[#D3E2D8]" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/10 text-[#D3E2D8] border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              {subT.dedicatedPlanFor} {getRoleLabel()}
            </div>
            <h2 id="subscription-modal-title" className="text-xl font-bold text-white mt-1">{subT.title}</h2>
          </div>
        </div>

        <p className="text-sm text-[#7D9B86] mb-6 leading-relaxed">
          {subT.descriptionPrefix}{getRoleLabel()}{subT.descriptionSuffix}
        </p>

        {errorMessage && (
          <div className="mb-4 p-3.5 rounded-2xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
            {(errorMessage.includes('مستندات') ||
              errorMessage.includes('التوثيق') ||
              errorMessage.includes('توثيق') ||
              errorMessage.toLowerCase().includes('document') ||
              errorMessage.toLowerCase().includes('verification')) && (
              <Link
                href="/auth/pending-approval?action=upload"
                onClick={() => onClose && onClose()}
                className="w-full mt-1 py-2.5 px-3.5 rounded-xl bg-white text-black hover:bg-zinc-200 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-black" />
                <span>{subT.uploadDocumentsBtn}</span>
                {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </Link>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#496050] border-t-white animate-spin mb-3"></div>
            <p className="text-xs text-[#7D9B86]">{subT.loadingDetails}</p>
          </div>
        ) : (
          selectedPlan && (
            <div className="space-y-5">
              {/* قائمة الباقات المسموحة لدور المستخدم في حال وجود أكثر من باقة */}
              {plans.length > 1 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#D3E2D8]">
                    {subT.availablePlans || (isRtl ? 'الباقات المتاحة لدورك:' : 'Available Plans:')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {plans.map((p) => {
                      const isSelected = String(p.id) === String(selectedPlan.id);
                      return (
                        <button
                          key={String(p.id)}
                          type="button"
                          onClick={() => setSelectedPlanId(p.id)}
                          className={`p-3 rounded-2xl text-start transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-gradient-to-br from-white/10 to-white/5 border-white shadow-lg shadow-white/5'
                              : 'bg-[#142219] border-[#1E2C22] hover:border-[#4B4B4B]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1 gap-2">
                            <span className="text-xs font-bold text-white truncate">{p.title || p.name}</span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-white bg-white' : 'border-[#496050]'
                            }`}>
                              {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                            </div>
                          </div>
                          <div className="text-sm font-extrabold text-white font-mono">
                            {p.price} <span className="text-[10px] font-normal text-[#7D9B86]">{p.currency || subT.currency} / {p.durationDays ? `${p.durationDays} ${subT.days}` : subT.monthly}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-[#19291E] border border-[#1E2C22] p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#7D9B86]">{selectedPlan.title || subT.subscriptionValue}</div>
                  <div className="text-2xl font-black text-white flex items-baseline gap-1 mt-0.5 font-mono">
                    <span>{selectedPlan.price}</span>
                    <span className="text-xs font-normal text-[#D3E2D8]">
                      {selectedPlan.currency || subT.currency} / {selectedPlan.durationDays ? `${selectedPlan.durationDays} ${subT.days}` : subT.monthly}
                    </span>
                  </div>
                </div>
                <div className={isRtl ? "text-left" : "text-right"}>
                  <span className="text-xs px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                    {subT.instantActivation}
                  </span>
                </div>
              </div>

              {selectedPlan.features && selectedPlan.features.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#D3E2D8]">{subT.planFeaturesTitle}</div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {selectedPlan.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-[#D3E2D8]">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="coupon" className="block text-xs text-[#7D9B86] mb-1.5 font-medium">
                  {subT.discountCouponLabel}
                </label>
                <input
                  id="coupon"
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder={subT.discountCouponPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1610] border border-[#1E2C22] text-white text-xs placeholder:text-[#496050] focus:outline-none focus:border-[#D3E2D8]"
                />
              </div>

              <div className="pt-2 flex flex-col gap-2.5">
                {isPendingKnet && (
                  <button
                    type="button"
                    onClick={handleRecheckPayment}
                    disabled={isCheckingPending}
                    className="w-full py-3 px-4 rounded-xl text-sm font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isCheckingPending ? (
                      <>
                        <div className="w-4 h-4 rounded-full border-2 border-emerald-400/30 border-t-amber-400 animate-spin"></div>
                        <span>{subT.recheckingKnet}</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>{subT.recheckKnetBtn}</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSubscribe}
                  disabled={paying}
                  className="w-full py-3 px-4 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.02] shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {paying ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-black/20 border-t-black animate-spin"></div>
                      <span>{subT.redirectingToGateway}</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>{subT.continueToPayment}</span>
                      {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                    </>
                  )}
                </button>

                {canDismiss && onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2 text-xs text-[#7D9B86] hover:text-white transition-colors text-center cursor-pointer"
                  >
                    {subT.cancelAndBrowse}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};

