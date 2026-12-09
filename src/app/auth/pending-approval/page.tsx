import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useRouter, useSearchParams } from "@/compat/navigation";
import {
  Clock,
  ShieldCheck,
  RotateCw,
  LogOut,
  AlertTriangle,
  UploadCloud,
  CheckCircle2,
  FileText,
  Camera,
  MessageCircle,
  FileEdit,
  ArrowLeft,
  ArrowRight,
  Trash2,
  CreditCard,
  Sparkles,
  Tag,
  Check,
  Home,
  Hash,
  Eye,
  XCircle,
  Building2,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n';
import { AuthLanguageSwitch } from '@/features/auth/components/AuthLanguageSwitch';
import { DeleteAccountModal } from '@/features/auth/components/DeleteAccountModal';
import { authService, extractPaymentUrl } from '@/features/auth/services/authService';
import {
  UserVerificationStatus,
  parseVerificationStatus,
  type RegisterFiles,
  type SubscriptionPlan,
  type CurrentSubscription,
  type VerificationDataResponse,
} from '@/features/auth/types';

/**
 * الحالات السبع المعتمدة وفق وثيقة SheepMarket-Verification-Steps.pdf (جدول "أي شاشة أعرض؟"):
 * 1. no_subscription     : لا يوجد اشتراك (404) -> عرض باقات GetMyPlan + نموذج رفع SubmitVerification
 * 2. pending_unpaid      : اشتراك Pending + لم يُدفع -> عرض زر "إكمال الدفع" بنفس SubscriptionId
 * 3. paid_under_review   : دُفع وقيد المراجعة -> عرض "طلبك قيد المراجعة" (لا أزرار دفع أو رفع)
 * 4. need_modification   : يحتاج تعديل -> عرض ملاحظة الإدارة + رفع UpdateVerificationFiles (بدون دفع جديد)
 * 5. rejected            : مرفوض -> عرض سبب الرفض + تواصل مع الإدارة
 * 6. approved_active     : مقبول + اشتراك فعال -> عرض شارة التوثيق
 * 7. expired_or_grace    : فترة سماح أو منتهي -> عرض تنبيه التجديد (CreateRenewalPayment)
 */
type VerificationFlowScreen =
  | 'loading'
  | 'no_subscription'
  | 'pending_unpaid'
  | 'paid_under_review'
  | 'need_modification'
  | 'rejected'
  | 'approved_active'
  | 'expired_or_grace';

function formatSubscriptionDuration(durationDays: number = 30, isRtl: boolean = true): string {
  if (durationDays === 30) {
    return isRtl ? 'شهرياً (30 يوم)' : 'Monthly (30 Days)';
  }
  if (durationDays === 365) {
    return isRtl ? 'سنوياً (365 يوم)' : 'Yearly (365 Days)';
  }
  return isRtl ? `${durationDays} يوم` : `${durationDays} Days`;
}

function PendingApprovalInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, checkVerificationStatus, refreshSubscription, logout } = useAuth();
  const { t, isRtl, locale } = useLanguage();

  const [screen, setScreen] = useState<VerificationFlowScreen>('loading');
  const [currentSub, setCurrentSub] = useState<CurrentSubscription | null>(null);
  const [verificationData, setVerificationData] = useState<VerificationDataResponse | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | number | null>(null);

  // Blob URLs لعرض الملفات المرفوعة سابقاً بالتوكن (وليس رابطاً مباشراً)
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});

  // حالات الإجراءات والنماذج
  const [isChecking, setIsChecking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [stepMessage, setStepMessage] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [serverSuccess, setServerSuccess] = useState<string>('');
  const [paymentRedirectUrl, setPaymentRedirectUrl] = useState<string | null>(null);

  // كوبون الخصم
  const [couponCode, setCouponCode] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // ملفات الرفع (عميل/إسطبل: الهوية 3 صور | متجر: الرخصة + عقد التأسيس + المستفيدون + اسم الشركة)
  const [files, setFiles] = useState<RegisterFiles>({
    frontIdentityImage: null,
    backIdentityImage: null,
    selfieWithIdentityImage: null,
    commercialLicense: null,
    articlesOfAssociation: null,
    beneficialOwnersDocument: null,
    companyName: '',
  });
  const [previews, setPreviews] = useState<{
    front?: string;
    back?: string;
    selfie?: string;
    license?: string;
    articles?: string;
    owners?: string;
  }>({});

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);
  const licenseInputRef = useRef<HTMLInputElement>(null);
  const articlesInputRef = useRef<HTMLInputElement>(null);
  const ownersInputRef = useRef<HTMLInputElement>(null);

  const normalizedRole = String(user?.role || '').toLowerCase();
  const isCommercialAccount = normalizedRole.includes('store') || normalizedRole.includes('stable');
  const isStoreOwner = isCommercialAccount;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // تحميل الملفات المرفوعة مسبقاً كـ Blob بالتوكن لعرضها بأمان
  const loadVerificationBlobs = useCallback(async (vData: VerificationDataResponse | null) => {
    if (!vData) return;
    const rawAny = vData as Record<string, any>;
    const fileEntries: Array<[string, string | undefined]> = [
      ['front', vData.frontIdentityImageUrl || rawAny.frontIdentityImage || rawAny.frontIdentityPath],
      ['back', vData.backIdentityImageUrl || rawAny.backIdentityImage || rawAny.backIdentityPath],
      ['selfie', vData.selfieWithIdentityImageUrl || rawAny.selfieWithIdentityImage || rawAny.selfieWithIdentityPath],
      ['license', vData.commercialLicenseUrl || rawAny.commercialLicense || rawAny.commercialLicensePath],
      ['articles', vData.articlesOfAssociationUrl || rawAny.articlesOfAssociation || rawAny.articlesOfAssociationPath],
      ['owners', vData.beneficialOwnersDocumentUrl || rawAny.beneficialOwnersDocument || rawAny.beneficialOwnersPath],
    ];

    const loaded: Record<string, string> = {};
    await Promise.allSettled(
      fileEntries.map(async ([key, path]) => {
        if (path && typeof path === 'string') {
          const url = await authService.getMyVerificationFileBlobUrl(path);
          if (url) {
            loaded[key] = url;
          }
        }
      })
    );
    if (Object.keys(loaded).length > 0) {
      setBlobUrls((prev) => ({ ...prev, ...loaded }));
    }
  }, []);

  /**
   * الخطوة 1 والخطوة 5 من وثيقة SheepMarket-Verification-Steps.pdf:
   * - عند الرجوع من بوابة الدفع استدعِ POST /api/Payments/CheckPaymentStatus?paymentId=... دائماً
   * - افحص GET /api/Subscription/GetCurrentSubscription و GET /api/Auth/GetMyVerificationData
   * - قرر الشاشة المعروضة بدقة وفق جدول الصفحة 2
   */
  const evaluateFlowState = useCallback(async () => {
    setIsChecking(true);
    setServerError('');

    try {
      // 1. إذا وُجد paymentId عائد من بوابة الدفع في الرابط أو محفوظ محلياً -> استدعِ CheckPaymentStatus دائماً (الخطوة 5)
      const urlPaymentId =
        searchParams?.get('paymentId') ||
        searchParams?.get('PaymentId') ||
        searchParams?.get('tap_id') ||
        searchParams?.get('id');
      const savedPaymentId =
        typeof window !== 'undefined' ? localStorage.getItem('pending_subscription_payment_id') : null;
      const targetPaymentId = urlPaymentId || savedPaymentId;

      let paymentVerifiedSuccess = false;
      if (targetPaymentId) {
        try {
          const checkRes = await authService.checkPaymentStatus(targetPaymentId);
          const st = String(checkRes.data?.status || '').toLowerCase();
          if (checkRes.success && (checkRes.data?.isSuccess || st === 'success' || st === 'paid' || st === 'completed')) {
            paymentVerifiedSuccess = true;
            if (typeof window !== 'undefined') {
              localStorage.setItem('paid_subscription_verified', 'true');
              localStorage.removeItem('pending_subscription_payment_id');
            }
          } else if (!checkRes.success) {
            // تنظيف المعرف المعلق من التخزين المحلي في حال انتهاء صلاحيته أو عدم وجوده
            if ((checkRes.statusCode === 404 || checkRes.statusCode === 400 || checkRes.statusCode === 405) && typeof window !== 'undefined') {
              localStorage.removeItem('pending_subscription_payment_id');
            }
            // إظهار رسالة الخطأ فقط إذا كان المستخدم عائداً بشكل مباشر من بوابة الدفع عبر الرابط
            if (urlPaymentId && checkRes.message && !checkRes.message.includes('405')) {
              setServerError(checkRes.message);
            }
          }
        } catch {
          if (urlPaymentId) {
            setServerError(locale === 'ar' ? 'تعذر التحقق من حالة الدفع تلقائياً.' : 'Could not verify payment status.');
          }
        }
      }

      // 2. جلب حالة الاشتراك الحالي + بيانات التوثيق + الباقات المتاحة للدور
      const [subSettled, verSettled, plansSettled] = await Promise.allSettled([
        authService.getCurrentSubscription(),
        authService.getMyVerificationData(),
        authService.getMyPlans(),
      ]);

      // تحديث قائمة باقات GetMyPlan فقط
      if (
        plansSettled.status === 'fulfilled' &&
        plansSettled.value.success &&
        Array.isArray(plansSettled.value.data) &&
        plansSettled.value.data.length > 0
      ) {
        const rolePlans = plansSettled.value.data;
        setPlans(rolePlans);
        setSelectedPlanId((prev) => prev ?? rolePlans[0].id);
      }

      let vState = UserVerificationStatus.Unknown;
      if (verSettled.status === 'fulfilled' && verSettled.value.success && verSettled.value.data) {
        const vData = verSettled.value.data;
        setVerificationData(vData);
        loadVerificationBlobs(vData);
        if (vData.companyName) {
          setFiles((prev) => ({ ...prev, companyName: vData.companyName || '' }));
        }
        const rawV =
          vData.verificationState ??
          vData.verificationStatus ??
          vData.status ??
          (vData.isApproved ? 2 : undefined);
        vState = parseVerificationStatus(rawV);
      }

      // فحص نتيجة GetCurrentSubscription
      const subRes = subSettled.status === 'fulfilled' ? subSettled.value : null;
      const hasSubRecord = Boolean(
        subRes &&
          subRes.success &&
          subRes.data &&
          subRes.statusCode !== 404 &&
          (subRes.data.subscriptionId || subRes.data.planName || subRes.data.status)
      );

      // الحالة 4: يحتاج تعديل -> ملاحظة الإدارة + رفع UpdateVerificationFiles بدون دفع جديد
      if (vState === UserVerificationStatus.NeedModification) {
        if (hasSubRecord && subRes?.data) setCurrentSub(subRes.data);
        setScreen('need_modification');
        return;
      }

      // الحالة 5: مرفوض -> سبب الرفض + تواصل مع الإدارة
      if (vState === UserVerificationStatus.Rejected) {
        if (hasSubRecord && subRes?.data) setCurrentSub(subRes.data);
        setScreen('rejected');
        return;
      }

      // الحالة 1: 404 لا يوجد اشتراك -> اعرض الباقات ونموذج الرفع (خطوة 2 <- 3)
      if (!hasSubRecord || !subRes?.data) {
        setCurrentSub(null);
        setScreen('no_subscription');
        return;
      }

      const sub = subRes.data;
      setCurrentSub(sub);
      const subStatus = Number(sub.status ?? 0);
      const isSubActive = subStatus === 2 || sub.status === 'Active';
      const isSubExpired = subStatus === 3 || sub.status === 'Expired' || Boolean(user?.subscriptionExpired);

      // الحالة 7: فترة سماح أو منتهي -> تنبيه التجديد CreateRenewalPayment
      if (isSubExpired) {
        setScreen('expired_or_grace');
        return;
      }

      // الحالة 6: مقبول + اشتراك فعال -> شارة التوثيق
      if (isSubActive && vState === UserVerificationStatus.Active) {
        setScreen('approved_active');
        return;
      }

      // التمييز بين الحالة 2 (اشتراك Pending + لم يُدفع) والحالة 3 (دُفع وقيد المراجعة)
      const isPaidForCurrentSub =
        isSubActive ||
        paymentVerifiedSuccess ||
        Boolean(sub.startDate) ||
        (typeof window !== 'undefined' &&
          localStorage.getItem('paid_subscription_id') === String(sub.subscriptionId));

      if (isPaidForCurrentSub) {
        // الحالة 3: دُفع وقيد المراجعة -> "طلبك قيد المراجعة" (لا أزرار دفع أو رفع)
        setScreen('paid_under_review');
      } else {
        // الحالة 2: اشتراك Pending + لم يُدفع -> زر "إكمال الدفع" (خطوة 4 بنفس SubscriptionId)
        setScreen('pending_unpaid');
      }
    } finally {
      setIsChecking(false);
    }
  }, [searchParams, user?.subscriptionExpired, loadVerificationBlobs]);

  useEffect(() => {
    evaluateFlowState();
  }, [evaluateFlowState]);

  const handleFileChange = (
    key: keyof RegisterFiles,
    previewKey: 'front' | 'back' | 'selfie' | 'license' | 'articles' | 'owners',
    file: File | null
  ) => {
    if (!file) return;
    setServerError('');
    setServerSuccess('');

    // التحقق من الحجم (حتى 10MB للملف حسب الوثيقة)
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setServerError(
        locale === 'ar'
          ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (10MB)'
          : 'File size exceeds maximum limit (10MB)'
      );
      return;
    }

    // التحقق من الصيغ (jpg · jpeg · png · webp · pdf حسب الوثيقة)
    const validExtensions = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !validExtensions.includes(ext)) {
      setServerError(
        locale === 'ar'
          ? 'صيغة الملف غير مدعومة. الصيغ المسموحة: jpg, jpeg, png, webp, pdf'
          : 'Unsupported file format. Allowed: jpg, jpeg, png, webp, pdf'
      );
      return;
    }

    setFiles((prev) => ({ ...prev, [key]: file }));
    if (file.type === 'application/pdf') {
      setPreviews((prev) => ({ ...prev, [previewKey]: 'pdf_document' }));
    } else {
      setPreviews((prev) => ({ ...prev, [previewKey]: URL.createObjectURL(file) }));
    }
  };

  // التحقق من الكوبون
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    setServerError('');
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
        setServerError(res.message || (locale === 'ar' ? 'الكوبون غير صالح' : 'Invalid coupon'));
      }
    } catch {
      setServerError(locale === 'ar' ? 'تعذر التحقق من الكوبون' : 'Failed to validate coupon');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  /**
   * تنفيذ الخطوة 4 (إنشاء الدفع) والخطوة 5 (فتح بوابة الدفع) باستخدام SubscriptionId
   * POST /api/Payments/CreateSubscriptionPayment { subscriptionId, coupon_Code }
   */
  const executeStep4CreatePayment = async (subscriptionId: number) => {
    setStepMessage(
      locale === 'ar'
        ? 'جاري إنشاء دفعة الاشتراك وتوليد رابط بوابة الدفع...'
        : 'Creating subscription payment...'
    );

    const payRes = await authService.createSubscriptionPayment(
      couponCode.trim() || undefined,
      subscriptionId
    );

    if (!payRes.success) {
      const msg = payRes.message || '';
      // معالجة الأخطاء الشائعة وفق جدول الصفحة 2 من الوثيقة:
      // 1. "يرجى رفع مستندات التوثيق أولاً" -> افتح نموذج الرفع
      if (msg.includes('يرجى رفع مستندات التوثيق') || msg.includes('رفع مستندات')) {
        setScreen('no_subscription');
      }
      // اعرض message من السيرفر كما هي
      setServerError(
        msg ||
          (locale === 'ar'
            ? 'تعذر إنشاء عملية الدفع حالياً، يرجى المحاولة مرة أخرى.'
            : 'Unable to initiate payment.')
      );
      return;
    }

    const payData = (payRes.data || {}) as any;
    const paymentId = payData.paymentId || payData.id;
    if (paymentId && typeof window !== 'undefined') {
      localStorage.setItem('pending_subscription_payment_id', String(paymentId));
    }

    const paymentUrl = extractPaymentUrl(payData);
    if (paymentUrl) {
      setPaymentRedirectUrl(paymentUrl);
      setStepMessage(
        locale === 'ar' ? 'تم تجهيز رابط الدفع! جاري فتح بوابة الدفع في نافذة جديدة...' : 'Redirecting to payment gateway in a new tab...'
      );
      if (typeof window !== 'undefined') {
        window.open(paymentUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    // قاعدة الخطوة 4 من الوثيقة: "إذا كان paymentUrl فارغاً، فالمبلغ دُفع بالكامل من المحفظة أو الكوبون <- خطوة 6 مباشرة"
    if (typeof window !== 'undefined') {
      localStorage.setItem('paid_subscription_id', String(subscriptionId));
      localStorage.setItem('paid_subscription_verified', 'true');
    }
    await refreshSubscription();
    await checkVerificationStatus();
    setServerSuccess(
      payRes.message ||
        (locale === 'ar'
          ? 'تم سداد قيمة الاشتراك بالكامل! طلبك الآن قيد المراجعة لدى الإدارة.'
          : 'Subscription paid in full! Your request is now under review.')
    );
    setScreen('paid_under_review');
  };

  /**
   * تنفيذ الخطوة 2 <- 3 <- 4:
   * اختيار الباقة (PlanId) + رفع المستندات (POST /api/Auth/SubmitVerification)
   * الرد: data = SubscriptionId <- حفظه وإرساله إلى CreateSubscriptionPayment
   */
  const handleStep2And3SubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');
    setPaymentRedirectUrl(null);

    if (!selectedPlanId) {
      setServerError(
        locale === 'ar'
          ? 'يرجى اختيار الباقة المتاحة لنوع حسابك أولاً'
          : 'Please select a plan for your account type first'
      );
      return;
    }

    // التحقق من الملفات حسب نوع الحساب:
    // متجر أو إسطبل (حساب تجاري): CompanyName + المستندات التجارية الثلاثة + صور الهوية الشخصية الثلاثة
    // عميل / مشتري: صور الهوية الشخصية الثلاثة فقط
    if (isCommercialAccount) {
      if (!files.companyName || !files.companyName.trim()) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إدخال اسم الشركة / المنشأة أو الإسطبل (المطابق للرخصة).'
            : 'Please enter company or stable name as stated in license.'
        );
        return;
      }
      if (!files.commercialLicense || !files.articlesOfAssociation || !files.beneficialOwnersDocument) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق المستندات التجارية الثلاثة كاملة: (الرخصة التجارية، عقد التأسيس، ووثيقة المستفيدون).'
            : 'Please attach all 3 commercial documents: Commercial License, Articles of Association, and Beneficial Owners.'
        );
        return;
      }
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق صور إثبات الهوية الشخصية الثلاث كاملة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية).'
            : 'Please attach all 3 identity images: Front ID, Back ID, and Selfie with ID.'
        );
        return;
      }
    } else {
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق صور الهوية الثلاث كاملة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية)'
            : 'Please attach all 3 identity images: Front ID, Back ID, and Selfie with ID.'
        );
        return;
      }
    }

    try {
      setIsProcessing(true);
      setUploadProgress(0);
      setStepMessage(
        locale === 'ar' ? 'جاري رفع المستندات الرسمية وإنشاء سجل الاشتراك...' : 'Uploading verification documents...'
      );

      const uploadRes = await authService.submitVerification(
        {
          ...files,
          planId: Number(selectedPlanId),
        },
        undefined,
        (percent) => setUploadProgress(percent)
      );

      if (!uploadRes.success) {
        const msg = uploadRes.message || '';
        // جدول الأخطاء الشائعة: "يوجد طلب توثيق سابق (409) -> اذهب لإكمال الدفع أو حالة الطلب"
        if (uploadRes.statusCode === 409 || msg.includes('طلب توثيق سابق') || msg.includes('استكمال الدفع')) {
          setServerError(msg);
          await evaluateFlowState();
          return;
        }
        // اعرض message من السيرفر كما هي
        setServerError(
          msg ||
            (locale === 'ar'
              ? 'تعذر رفع المستندات، يرجى التحقق من الملفات والمحاولة مجدداً.'
              : 'Failed to submit verification documents.')
        );
        return;
      }

      // الخطوة 3 من الوثيقة: "الرد: data = SubscriptionId <- احفظه، هو المطلوب في خطوة الدفع"
      const rawData = uploadRes.data as any;
      let subscriptionId =
        typeof rawData === 'number'
          ? rawData
          : Number(rawData?.subscriptionId ?? rawData?.id ?? rawData);

      if (isNaN(subscriptionId) || subscriptionId <= 0) {
        const subCheck = await authService.getCurrentSubscription();
        if (subCheck.success && subCheck.data?.subscriptionId) {
          subscriptionId = Number(subCheck.data.subscriptionId);
          setCurrentSub(subCheck.data);
        }
      }

      if (typeof window !== 'undefined' && subscriptionId > 0) {
        localStorage.setItem('current_subscription_id', String(subscriptionId));
      }

      // الانتقال مباشرة للخطوة 4 (إنشاء الدفع بنفس الـ SubscriptionId)
      await executeStep4CreatePayment(subscriptionId > 0 ? subscriptionId : 1);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : locale === 'ar' ? 'حدث خطأ غير متوقع' : 'Unexpected error'
      );
    } finally {
      setIsProcessing(false);
      setStepMessage('');
    }
  };

  /**
   * تنفيذ حالة "اشتراك Pending + لم يُدفع" -> زر "إكمال الدفع" (خطوة 4 بنفس SubscriptionId)
   */
  const handleCompletePendingPayment = async () => {
    setServerError('');
    setServerSuccess('');
    setPaymentRedirectUrl(null);

    const subId =
      currentSub?.subscriptionId && !isNaN(Number(currentSub.subscriptionId))
        ? Number(currentSub.subscriptionId)
        : typeof window !== 'undefined' && localStorage.getItem('current_subscription_id')
        ? Number(localStorage.getItem('current_subscription_id'))
        : 1;

    try {
      setIsProcessing(true);
      await executeStep4CreatePayment(subId);
    } finally {
      setIsProcessing(false);
      setStepMessage('');
    }
  };

  /**
   * تنفيذ حالة "يحتاج تعديل" -> فقط عند "يحتاج تعديل":
   * POST /api/Auth/UpdateVerificationFiles · multipart/form-data (بدون دفع جديد)
   */
  const handleUpdateFilesOnModification = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    if (isCommercialAccount) {
      if (!files.companyName || !files.companyName.trim()) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إدخال اسم الشركة / المنشأة أو الإسطبل (المطابق للرخصة).'
            : 'Please enter company or stable name as stated in license.'
        );
        return;
      }
      if (!files.commercialLicense || !files.articlesOfAssociation || !files.beneficialOwnersDocument) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق المستندات التجارية المطلوبة: (الرخصة التجارية، عقد التأسيس، والمستفيدون).'
            : 'Please attach all 3 commercial documents: Commercial License, Articles of Association, and Beneficial Owners.'
        );
        return;
      }
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق صور إثبات الهوية الشخصية الثلاث كاملة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية).'
            : 'Please attach all 3 identity images: Front ID, Back ID, and Selfie with ID.'
        );
        return;
      }
    } else {
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setServerError(
          locale === 'ar'
            ? 'يرجى إرفاق صور الهوية الثلاث المطلوبة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية)'
            : 'Please attach all 3 identity images.'
        );
        return;
      }
    }

    try {
      setIsProcessing(true);
      setUploadProgress(0);
      setStepMessage(
        locale === 'ar'
          ? 'جاري إعادة رفع الملفات المطلوبة للإدارة (بدون دفع جديد)...'
          : 'Re-uploading requested documents (no new payment)...'
      );

      const res = await authService.updateVerificationFiles(files, undefined, (percent) => setUploadProgress(percent));
      if (!res.success) {
        // اعرض message من السيرفر كما هي
        setServerError(
          res.message ||
            (locale === 'ar' ? 'تعذر رفع الملفات المحدثة' : 'Failed to update verification files')
        );
        return;
      }

      setServerSuccess(
        res.message ||
          (locale === 'ar'
            ? 'تم إعادة رفع المستندات بنجاح! طلبك الآن قيد المراجعة لدى الإدارة.'
            : 'Documents updated successfully! Your request is now under review.')
      );
      await checkVerificationStatus();
      setScreen('paid_under_review');
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : locale === 'ar' ? 'حدث خطأ أثناء الرفع' : 'Upload error'
      );
    } finally {
      setIsProcessing(false);
      setStepMessage('');
    }
  };

  /**
   * تنفيذ حالة "فترة سماح أو منتهي" -> POST /api/Payments/CreateRenewalPayment
   */
  const handleRenewalPayment = async () => {
    setServerError('');
    setServerSuccess('');
    setPaymentRedirectUrl(null);
    try {
      setIsProcessing(true);
      setStepMessage(locale === 'ar' ? 'جاري إنشاء رابط تجديد الاشتراك...' : 'Creating renewal payment...');
      const res = await authService.createRenewalPayment(couponCode.trim() || undefined);
      if (!res.success) {
        setServerError(res.message || (locale === 'ar' ? 'تعذر إنشاء دفعة التجديد' : 'Failed to create renewal payment'));
        return;
      }
      const payData = (res.data || {}) as any;
      const pid = payData.paymentId || payData.id;
      if (pid && typeof window !== 'undefined') {
        localStorage.setItem('pending_subscription_payment_id', String(pid));
      }
      const paymentUrl = extractPaymentUrl(payData);
      if (paymentUrl) {
        setPaymentRedirectUrl(paymentUrl);
        if (typeof window !== 'undefined') {
          window.open(paymentUrl, '_blank', 'noopener,noreferrer');
        }
        return;
      }
      await evaluateFlowState();
    } finally {
      setIsProcessing(false);
      setStepMessage('');
    }
  };

  const adminNotes =
    verificationData?.verificationRejectionReason ||
    verificationData?.rejectionReason ||
    user?.verificationRejectionReason ||
    user?.rejectionReason ||
    (locale === 'ar'
      ? 'يرجى مراجعة المستندات المرفوعة والتأكد من وضوحها وسريان صلاحيتها.'
      : 'Please ensure all uploaded documents are clear and valid.');

  const currentSelectedPlan = plans.find((p) => String(p.id) === String(selectedPlanId)) || plans[0] || null;

  // مكوّن حقول رفع الملفات حسب الدور (مشتري مقابل صاحب متجر / صاحب إسطبل)
  const renderIdentityCards = (sectionTitle?: string) => (
    <div className="space-y-3">
      <div className="space-y-1 text-start">
        <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
          <Camera className="w-4 h-4 text-emerald-400" />
          <span>
            {sectionTitle ||
              (locale === 'ar'
                ? 'إثبات الهوية الشخصية (الهوية أمام، الهوية خلف، سيلفي مع الهوية):'
                : 'Personal Identity Verification (Front ID, Back ID, Selfie with ID):')}
          </span>
          <span className="text-red-400 font-bold">*</span>
        </label>
        <p className="text-[11px] text-zinc-400">
          {locale === 'ar'
            ? 'الصيغ المسموحة: jpg · jpeg · png · webp · pdf — حتى 10MB للملف.'
            : 'Allowed formats: jpg, jpeg, png, webp, pdf — up to 10MB per file.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* الهوية أمام FrontIdentityImage */}
        <div>
          <input
            type="file"
            ref={frontInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('frontIdentityImage', 'front', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => frontInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.front
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.front ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">الهوية أمام ✓</span>
              </div>
            ) : (
              <>
                <FileText className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'الهوية أمام' : 'Front Identity'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">FrontIdentityImage</span>
              </>
            )}
          </div>
        </div>

        {/* الهوية خلف BackIdentityImage */}
        <div>
          <input
            type="file"
            ref={backInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('backIdentityImage', 'back', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => backInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.back
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.back ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">الهوية خلف ✓</span>
              </div>
            ) : (
              <>
                <FileText className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'الهوية خلف' : 'Back Identity'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">BackIdentityImage</span>
              </>
            )}
          </div>
        </div>

        {/* سيلفي مع الهوية SelfieWithIdentityImage */}
        <div>
          <input
            type="file"
            ref={selfieInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('selfieWithIdentityImage', 'selfie', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => selfieInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.selfie
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.selfie ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">سيلفي مع الهوية ✓</span>
              </div>
            ) : (
              <>
                <Camera className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'سيلفي مع الهوية' : 'Selfie with ID'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">SelfieWithIdentityImage</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderCommercialCards = () => (
    <div className="space-y-4">
      {/* اسم الشركة / المنشأة أو الإسطبل */}
      <div className="space-y-1.5 text-start">
        <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-emerald-400" />
          <span>
            {locale === 'ar'
              ? 'اسم الشركة / المنشأة التجارية أو الإسطبل (المطابق للرخصة):'
              : 'Company / Commercial Entity / Stable Name (as in license):'}
          </span>
          <span className="text-red-400 font-bold">*</span>
        </label>
        <input
          type="text"
          value={files.companyName || ''}
          onChange={(e) => setFiles((prev) => ({ ...prev, companyName: e.target.value }))}
          placeholder={
            locale === 'ar'
              ? 'أدخل اسم الشركة أو الإسطبل كما هو مدون في السجل التجاري...'
              : 'Enter company or stable name as stated in commercial license...'
          }
          className="w-full bg-[#142219] border border-zinc-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition-all"
          required
        />
      </div>

      <div className="space-y-1 text-start">
        <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-emerald-400" />
          <span>
            {locale === 'ar'
              ? 'المستندات التجارية (الرخصة التجارية، عقد التأسيس، وثيقة المستفيدين):'
              : 'Commercial Documents (Commercial License, Articles of Association, Beneficial Owners):'}
          </span>
          <span className="text-red-400 font-bold">*</span>
        </label>
        <p className="text-[11px] text-zinc-400">
          {locale === 'ar'
            ? 'الصيغ المسموحة: jpg · jpeg · png · webp · pdf — حتى 10MB للملف.'
            : 'Allowed formats: jpg, jpeg, png, webp, pdf — up to 10MB per file.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* الرخصة التجارية CommercialLicense */}
        <div>
          <input
            type="file"
            ref={licenseInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('commercialLicense', 'license', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => licenseInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.license
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.license ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">الرخصة التجارية ✓</span>
              </div>
            ) : (
              <>
                <FileText className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'الرخصة التجارية' : 'Commercial License'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">CommercialLicense</span>
              </>
            )}
          </div>
        </div>

        {/* عقد التأسيس ArticlesOfAssociation */}
        <div>
          <input
            type="file"
            ref={articlesInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('articlesOfAssociation', 'articles', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => articlesInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.articles
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.articles ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">عقد التأسيس ✓</span>
              </div>
            ) : (
              <>
                <FileText className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'عقد التأسيس' : 'Articles of Association'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">ArticlesOfAssociation</span>
              </>
            )}
          </div>
        </div>

        {/* المستفيدون BeneficialOwnersDocument */}
        <div>
          <input
            type="file"
            ref={ownersInputRef}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange('beneficialOwnersDocument', 'owners', e.target.files?.[0] || null)}
          />
          <div
            onClick={() => ownersInputRef.current?.click()}
            className={`h-36 rounded-2xl border-2 border-dashed ${
              previews.owners
                ? 'border-emerald-500 bg-emerald-950/20'
                : 'border-zinc-700 hover:border-white bg-[#142219]'
            } flex flex-col items-center justify-center p-3 cursor-pointer transition-all hover:bg-zinc-800/60 text-center`}
          >
            {previews.owners ? (
              <div className="flex flex-col items-center gap-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span className="text-[11px] text-emerald-300 font-bold">{t.auth.changeImage}</span>
                <span className="text-[10px] text-zinc-400">المستفيدون ✓</span>
              </div>
            ) : (
              <>
                <FileText className="w-6 h-6 text-zinc-400 mb-1.5" />
                <span className="text-xs font-bold text-white">
                  {locale === 'ar' ? 'المستفيدون' : 'Beneficial Owners'}
                </span>
                <span className="text-[10px] text-zinc-400 mt-1">BeneficialOwnersDocument</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderRoleFileInputs = () => {
    if (isCommercialAccount) {
      return (
        <div className="space-y-6">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-start space-y-1">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
              <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {locale === 'ar'
                  ? 'متطلبات توثيق حساب تاجر معتمد (صاحب متجر / صاحب إسطبل):'
                  : 'Approved Merchant Verification (Store Owner / Stable Owner):'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              {locale === 'ar'
                ? 'يرجى إدخال اسم المنشأة والمستندات التجارية الثلاثة الرسمية، بالإضافة إلى صور إثبات الهوية الشخصية للمالك أو المفوض.'
                : 'Please provide company/stable name, 3 commercial documents, and 3 personal ID verification photos.'}
            </p>
          </div>

          {/* 1. اسم المنشأة والمستندات التجارية الثلاثة */}
          {renderCommercialCards()}

          {/* 2. صور الهوية الشخصية الثلاثة */}
          {renderIdentityCards(
            locale === 'ar'
              ? 'إثبات الهوية الشخصية للمالك أو المفوض (الهوية أمام، الهوية خلف، سيلفي مع الهوية):'
              : 'Owner / Authorized Person Identity (Front ID, Back ID, Selfie with ID):'
          )}
        </div>
      );
    }

    // عميل / مشتري: صور الهوية الثلاث فقط
    return renderIdentityCards(
      locale === 'ar'
        ? 'ملفات توثيق حساب المشتري (الهوية أمام، الهوية خلف، سيلفي مع الهوية):'
        : 'Buyer Identity Verification Files (Front ID, Back ID, Selfie with ID):'
    );
  };

  // عرض الملفات المحملة بالتوكن (Blob)
  const renderUploadedBlobsPreview = () => {
    const entries = Object.entries(blobUrls);
    if (entries.length === 0) return null;
    const labels: Record<string, string> = {
      front: locale === 'ar' ? 'الهوية أمام' : 'Front ID',
      back: locale === 'ar' ? 'الهوية خلف' : 'Back ID',
      selfie: locale === 'ar' ? 'سيلفي مع الهوية' : 'Selfie with ID',
      license: locale === 'ar' ? 'الرخصة التجارية' : 'Commercial License',
      articles: locale === 'ar' ? 'عقد التأسيس' : 'Articles of Association',
      owners: locale === 'ar' ? 'المستفيدون' : 'Beneficial Owners',
    };
    return (
      <div className="p-4 rounded-2xl bg-white/[0.03] border border-zinc-800 space-y-2.5 text-right">
        <div className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
          <Eye className="w-4 h-4 text-emerald-400" />
          <span>{locale === 'ar' ? 'المستندات المرفوعة حالياً (محمية بالتوكن):' : 'Uploaded Documents (Protected Blob):'}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {entries.map(([key, url]) => (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{labels[key] || key}</span>
            </a>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#070D09] text-white flex flex-col justify-between relative overflow-hidden font-sans selection:bg-[#496050] selection:text-white"
    >
      {/* خلفيات ضوئية */}
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-[#1E2C22]/40 rounded-full blur-3xl pointer-events-none" />

      {/* الهيدر */}
      <header className="relative z-20 w-full py-5 px-6 sm:px-12 flex items-center justify-between border-b border-zinc-800/80 bg-[#070D09]/80 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <div className="relative h-11 w-32 sm:w-40">
            <Image
              src="/Sheep/logo-white.png"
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
            className="text-xs font-semibold text-zinc-300 hover:text-white transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{locale === 'ar' ? 'الرئيسية' : 'Home'}</span>
          </Link>
          <AuthLanguageSwitch />
          <button
            type="button"
            onClick={logout}
            className="text-xs sm:text-sm font-semibold text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-zinc-400" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </header>

      {/* شريط التنقل بين الصفحات */}
      <div className="relative z-20 max-w-3xl w-full mx-auto px-4 pt-6">
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#111C15] border border-zinc-800 shadow-lg">
          <Link
            href="/auth/pending-approval"
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-white text-black shadow-md transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-black" />
            <span className="truncate">{locale === 'ar' ? 'التوثيق وحالة الطلب' : 'Verification & Status'}</span>
          </Link>

          <Link
            href="/auth/subscription-payment"
            className="py-2.5 px-3 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <CreditCard className="w-4 h-4 shrink-0 text-zinc-400" />
            <span className="truncate">{locale === 'ar' ? 'إكمال الدفع والاشتراك' : 'Complete Payment'}</span>
          </Link>

          <Link
            href="/auth/update-documents"
            className="py-2.5 px-3 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <FileEdit className="w-4 h-4 shrink-0 text-zinc-400" />
            <span className="truncate">{locale === 'ar' ? 'تعديل المستندات' : 'Update Documents'}</span>
          </Link>
        </div>
      </div>

      {/* المحتوى الرئيسي حسب الحالات السبع في الوثيقة */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div
          className="w-full max-w-3xl rounded-3xl bg-[#111C15]/95 backdrop-blur-2xl border border-zinc-700 p-6 sm:p-10 shadow-2xl transition-all space-y-6"
          style={{
            boxShadow: '0 25px 60px rgba(0,0,0,0.9), 0 0 30px rgba(255,255,255,0.05)',
          }}
        >
          {/* شريط مؤشر الخطوات الست الثابتة */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px] font-bold text-center border-b border-zinc-800 pb-4">
            {[
              { step: 1, label: locale === 'ar' ? '1. فحص الحالة' : '1. Check Status', done: screen !== 'loading' },
              {
                step: 2,
                label: locale === 'ar' ? '2. اختيار الباقة' : '2. Select Plan',
                done: screen !== 'loading' && screen !== 'no_subscription',
              },
              {
                step: 3,
                label: locale === 'ar' ? '3. رفع المستندات' : '3. Upload Docs',
                done: screen !== 'loading' && screen !== 'no_subscription',
              },
              {
                step: 4,
                label: locale === 'ar' ? '4. إنشاء الدفع' : '4. Create Payment',
                done: screen === 'paid_under_review' || screen === 'approved_active',
              },
              {
                step: 5,
                label: locale === 'ar' ? '5. تأكيد الدفع' : '5. Verify Payment',
                done: screen === 'paid_under_review' || screen === 'approved_active',
              },
              {
                step: 6,
                label: locale === 'ar' ? '6. موافقة الإدارة' : '6. Admin Approval',
                done: screen === 'approved_active',
              },
            ].map((item) => (
              <div
                key={item.step}
                className={`py-1.5 px-2 rounded-lg border ${
                  item.done
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-white/5 border-zinc-800 text-zinc-400'
                }`}
              >
                {item.label}
              </div>
            ))}
          </div>

          {/* رسائل السيرفر المباشرة */}
          {serverError && (
            <div className="p-4 rounded-2xl bg-red-950/70 border border-red-500/50 text-red-100 text-xs sm:text-sm flex items-start gap-2.5 shadow-lg">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{serverError}</span>
            </div>
          )}

          {serverSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs sm:text-sm flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{serverSuccess}</span>
            </div>
          )}

          {/* ==============================================================
              الحالة 0: جاري فحص الحالة عند فتح الشاشة (الخطوة 1)
             ============================================================== */}
          {screen === 'loading' && (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-9 h-9 rounded-full border-2 border-zinc-600 border-t-white animate-spin" />
              <p className="text-xs text-zinc-400">
                {locale === 'ar'
                  ? 'جاري فحص حالة الاشتراك والتوثيق من الخادم...'
                  : 'Checking subscription and verification status...'}
              </p>
            </div>
          )}

          {/* ==============================================================
              الحالة 1: لا يوجد اشتراك (404) -> عرض الباقات (GetMyPlan) + نموذج الرفع (خطوة 2 <- 3)
             ============================================================== */}
          {screen === 'no_subscription' && (
            <form onSubmit={handleStep2And3SubmitVerification} className="space-y-6 animate-fade-in">
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 mb-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>{locale === 'ar' ? 'خطوة 2 و 3: اختيار الباقة ورفع المستندات' : 'Step 2 & 3: Plan & Documents'}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {locale === 'ar' ? 'اختر باقة حسابك وأرفق مستندات التوثيق' : 'Select Your Plan & Upload Documents'}
                </h1>
                <p className="text-xs text-zinc-400 mt-1">
                  {locale === 'ar'
                    ? 'لا يوجد دفع قبل رفع المستندات — يتم إنشاء سجل الاشتراك فور رفع المستندات ثم الانتقال لبوابة الدفع.'
                    : 'Documents are uploaded first to create your subscription record, followed immediately by payment.'}
                </p>
              </div>

              {/* الخطوة 2: اختيار الباقة من GET /api/Subscription/GetMyPlan فقط */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>
                      {locale === 'ar'
                        ? 'الباقات المتاحة لنوع حسابك (GetMyPlan):'
                        : 'Available Plans for Your Account Type:'}
                    </span>
                  </label>
                </div>

                {plans.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-center space-y-2">
                    <p className="text-xs text-zinc-400">
                      {locale === 'ar'
                        ? 'جاري جلب الباقات المتاحة لنوع حسابك من الخادم...'
                        : 'Loading plans for your account role...'}
                    </p>
                    <button
                      type="button"
                      onClick={evaluateFlowState}
                      className="px-4 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      {locale === 'ar' ? 'إعادة جلب الباقات' : 'Reload Plans'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {plans.map((plan) => {
                      const isSelected = String(selectedPlanId) === String(plan.id);
                      const durationText = formatSubscriptionDuration(plan.durationDays, isRtl);
                      return (
                        <div
                          key={String(plan.id)}
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`relative p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'border-white bg-white/[0.08] shadow-[0_0_20px_rgba(255,255,255,0.12)]'
                              : 'border-zinc-800 bg-[#142219]/70 hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-bold text-white truncate">{plan.title || plan.name}</h3>
                              {plan.description && (
                                <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{plan.description}</p>
                              )}
                              <span className="inline-block mt-2 text-[10px] text-zinc-300 bg-white/5 px-2 py-0.5 rounded-md border border-white/5">
                                {durationText}
                              </span>
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isSelected ? 'border-white bg-white text-black' : 'border-zinc-600'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                          </div>

                          <div className="mt-3 pt-2 border-t border-zinc-800 flex items-baseline justify-between">
                            <div className="flex items-baseline gap-1">
                              <span className="text-xl font-black text-white font-mono">{plan.price}</span>
                              <span className="text-xs text-zinc-400">{plan.currency || 'د.ك'}</span>
                            </div>
                            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 font-semibold">
                              {locale === 'ar' ? 'باقة معتمدة' : 'Official Plan'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* الخطوة 3: رفع المستندات حسب نوع الحساب */}
              <div className="pt-2 border-t border-zinc-800">{renderRoleFileInputs()}</div>

              {/* كوبون الخصم الاختياري للخطوة 4 */}
              <div className="pt-2 border-t border-zinc-800">
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  {locale === 'ar' ? 'كوبون الخصم (اختياري):' : 'Discount Coupon (Optional):'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder={locale === 'ar' ? 'أدخل كود الخصم إن وجد' : 'Enter coupon code'}
                      className="w-full py-2.5 px-3.5 bg-[#142219] border border-zinc-700 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white"
                    />
                    <Tag className={`w-3.5 h-3.5 text-zinc-400 absolute top-1/2 -translate-y-1/2 ${isRtl ? 'left-3' : 'right-3'}`} />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !couponCode.trim()}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-zinc-700 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                  >
                    {isValidatingCoupon ? (locale === 'ar' ? 'جاري الفحص...' : 'Checking...') : (locale === 'ar' ? 'تطبيق' : 'Apply')}
                  </button>
                </div>
                {couponSuccess && (
                  <p className="text-[11px] text-emerald-400 mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{couponSuccess}</span>
                  </p>
                )}
              </div>

              {isProcessing && uploadProgress > 0 && uploadProgress < 100 && (
                <div className="w-full space-y-2.5 p-4 rounded-2xl bg-[#142219] border border-emerald-500/30 animate-fade-in shadow-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="flex items-center gap-2">
                      <UploadCloud className="w-4 h-4 text-emerald-400 animate-bounce" />
                      <span>{locale === 'ar' ? 'جاري رفع المستندات إلى الخادم...' : 'Uploading documents to server...'}</span>
                    </span>
                    <span className="font-mono text-emerald-400 font-extrabold text-sm">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden relative border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-400 transition-all duration-200 ease-out"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {paymentRedirectUrl && (
                <a
                  href={paymentRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl text-center text-sm font-black text-black bg-emerald-400 hover:bg-emerald-300 flex items-center justify-center gap-2 shadow-xl"
                >
                  <span>{locale === 'ar' ? 'اضغط هنا لفتح بوابة الدفع في نافذة جديدة' : 'Click here to open payment gateway in new window'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </a>
              )}

              <button
                type="submit"
                disabled={isProcessing || !selectedPlanId}
                className="w-full py-4 px-6 rounded-2xl text-sm font-black text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.01] shadow-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                    <span>{stepMessage || (locale === 'ar' ? 'جاري المعالجة...' : 'Processing...')}</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-5 h-5" />
                    <span>
                      {locale === 'ar'
                        ? `رفع المستندات ومتابعة الدفع ${currentSelectedPlan ? `(${currentSelectedPlan.price} د.ك)` : ''}`
                        : `Upload Documents & Proceed to Payment ${currentSelectedPlan ? `(${currentSelectedPlan.price} KWD)` : ''}`}
                    </span>
                    <ArrowIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ==============================================================
              الحالة 2: اشتراك Pending + لم يُدفع -> زر "إكمال الدفع" (خطوة 4 بنفس SubscriptionId)
             ============================================================== */}
          {screen === 'pending_unpaid' && currentSub && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                  <CreditCard className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'اشتراك Pending — بانتظار إكمال الدفع (الخطوة 4)' : 'Subscription Pending — Awaiting Payment'}</span>
                </div>
                <h1 className="text-2xl font-black text-white">
                  {locale === 'ar' ? 'تم استلام وثائقك! يرجى إكمال عملية الدفع' : 'Documents Received! Complete Your Payment'}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto">
                  {locale === 'ar'
                    ? 'تم حفظ مستنداتك وإنشاء رقم اشتراكك بنجاح. اضغط على زر "إكمال الدفع" بالأسفل لإتمام السداد بنفس رقم الاشتراك.'
                    : 'Your documents and subscription record are saved. Click Complete Payment below.'}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#19291E] to-[#111C15] border border-emerald-500/30 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <span className="text-xs text-zinc-400 font-bold">
                    {locale === 'ar' ? 'رقم الاشتراك (SubscriptionId):' : 'Subscription ID:'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-mono text-sm font-black border border-emerald-500/30">
                    <Hash className="w-3.5 h-3.5" />
                    {currentSub.subscriptionId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-start">
                  <div className="p-3 rounded-xl bg-black/40 border border-zinc-800">
                    <div className="text-[11px] text-zinc-400">{locale === 'ar' ? 'الباقة' : 'Plan'}</div>
                    <div className="text-sm font-black text-white mt-0.5">{currentSub.planName || 'باقة الاشتراك'}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-black/40 border border-zinc-800">
                    <div className="text-[11px] text-zinc-400">{locale === 'ar' ? 'المبلغ المطلوب' : 'Amount'}</div>
                    <div className="text-lg font-black text-emerald-300 font-mono mt-0.5">
                      {Number(currentSub.amount ?? 0).toFixed(2)} {locale === 'ar' ? 'د.ك' : 'KWD'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-black/40 border border-zinc-800">
                    <div className="text-[11px] text-zinc-400">{locale === 'ar' ? 'الصلاحية' : 'Validity'}</div>
                    <div className="text-xs font-bold text-emerald-300 mt-1 flex items-center justify-center sm:justify-start gap-1">
                      {currentSub.isLifetime ? (
                        <>
                          <InfinityIcon className="w-4 h-4" />
                          <span>{locale === 'ar' ? 'مدى الحياة' : 'Lifetime'}</span>
                        </>
                      ) : (
                        <span>{currentSub.remainingDays ? `${currentSub.remainingDays} يوم` : 'حسب الباقة'}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {renderUploadedBlobsPreview()}

              {/* كوبون الخصم */}
              <div className="p-4 rounded-2xl bg-[#142219] border border-zinc-800 space-y-2">
                <label className="block text-xs font-bold text-zinc-300">
                  {locale === 'ar' ? 'كوبون الخصم (اختياري):' : 'Discount Coupon (Optional):'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder={locale === 'ar' ? 'أدخل كود الخصم إن وجد' : 'Enter coupon code'}
                    className="flex-1 py-2.5 px-3.5 bg-[#0D1610] border border-zinc-700 rounded-xl text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !couponCode.trim()}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-zinc-700 text-xs font-bold text-white cursor-pointer"
                  >
                    {locale === 'ar' ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
                {couponSuccess && <p className="text-xs text-emerald-400">{couponSuccess}</p>}
              </div>

              {paymentRedirectUrl && (
                <a
                  href={paymentRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl text-center text-sm font-black text-black bg-emerald-400 hover:bg-emerald-300 flex items-center justify-center gap-2 shadow-xl"
                >
                  <span>{locale === 'ar' ? 'اضغط هنا لفتح بوابة الدفع في نافذة جديدة' : 'Click here to open payment gateway in new window'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </a>
              )}

              <button
                type="button"
                onClick={handleCompletePendingPayment}
                disabled={isProcessing}
                className="w-full py-4 px-6 rounded-2xl text-sm sm:text-base font-black text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.01] shadow-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <div className="w-5 h-5 rounded-full border-2 border-black/20 border-t-black animate-spin" />
                    <span>{stepMessage || (locale === 'ar' ? 'جاري فتح بوابة الدفع...' : 'Processing...')}</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    <span>
                      {locale === 'ar'
                        ? `إكمال الدفع الآن (${Number(currentSub.amount ?? 0).toFixed(2)} د.ك)`
                        : `Complete Payment Now (${Number(currentSub.amount ?? 0).toFixed(2)} KWD)`}
                    </span>
                    <ArrowIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* ==============================================================
              الحالة 3: دُفع وقيد المراجعة -> "طلبك قيد المراجعة" (لا أزرار دفع أو رفع)
             ============================================================== */}
          {screen === 'paid_under_review' && (
            <div className="space-y-6 animate-fade-in text-center py-4">
              <div className="relative w-20 h-20 mx-auto">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-b from-white/10 to-transparent border border-zinc-700 flex items-center justify-center text-white shadow-2xl">
                  <Clock className="w-10 h-10 text-emerald-300 animate-pulse" />
                  <div className="absolute -bottom-1.5 -end-1.5 w-7 h-7 rounded-full bg-emerald-500 text-black flex items-center justify-center border-2 border-[#111C15]">
                    <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'دُفع وقيد المراجعة (الخطوة 6)' : 'Paid & Under Review (Step 6)'}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  {locale === 'ar' ? 'طلبك قيد المراجعة' : 'Your Request is Under Review'}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-300 max-w-md mx-auto leading-relaxed">
                  {locale === 'ar'
                    ? 'تم استلام مستندات التوثيق وتأكيد عملية الدفع بنجاح. يقوم فريق الإدارة حالياً بمراجعة ملفاتك لاعتماد الحساب وتفعيله.'
                    : 'Your verification documents and payment have been received. Our administration team is currently reviewing your request.'}
                </p>
              </div>

              {renderUploadedBlobsPreview()}

              <div className="pt-2 flex flex-col gap-2.5 max-w-md mx-auto">
                <button
                  type="button"
                  onClick={evaluateFlowState}
                  disabled={isChecking}
                  className="w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold text-white bg-white/10 hover:bg-white/15 border border-zinc-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
                  <span>{locale === 'ar' ? 'تحديث وفحص قرار الإدارة' : 'Check Admin Decision'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ==============================================================
              الحالة 4: يحتاج تعديل -> ملاحظة الإدارة + رفع UpdateVerificationFiles (بدون دفع جديد)
             ============================================================== */}
          {screen === 'need_modification' && (
            <form onSubmit={handleUpdateFilesOnModification} className="space-y-6 animate-fade-in">
              <div className="text-center space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                  <FileEdit className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'يحتاج تعديل — إعادة رفع الملفات بدون دفع جديد' : 'Modification Needed — No New Payment'}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {locale === 'ar' ? 'إعادة رفع المستندات المطلوبة للتعديل' : 'Re-upload Requested Documents'}
                </h1>
              </div>

              {/* ملاحظة الإدارة */}
              <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{locale === 'ar' ? 'ملاحظة الإدارة المطلوبة للتعديل:' : 'Admin Modification Note:'}</span>
                </div>
                <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed pr-6">{adminNotes}</p>
              </div>

              {renderUploadedBlobsPreview()}

              {renderRoleFileInputs()}

              {isProcessing && uploadProgress > 0 && uploadProgress < 100 && (
                <div className="w-full space-y-2.5 p-4 rounded-2xl bg-[#142219] border border-emerald-500/30 animate-fade-in shadow-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="flex items-center gap-2">
                      <UploadCloud className="w-4 h-4 text-emerald-400 animate-bounce" />
                      <span>{locale === 'ar' ? 'جاري رفع المستندات إلى الخادم...' : 'Uploading documents to server...'}</span>
                    </span>
                    <span className="font-mono text-emerald-400 font-extrabold text-sm">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden relative border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-400 transition-all duration-200 ease-out"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {paymentRedirectUrl && (
                <a
                  href={paymentRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl text-center text-sm font-black text-black bg-emerald-400 hover:bg-emerald-300 flex items-center justify-center gap-2 shadow-xl"
                >
                  <span>{locale === 'ar' ? 'اضغط هنا لفتح بوابة الدفع في نافذة جديدة' : 'Click here to open payment gateway in new window'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </a>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-4 px-6 rounded-2xl text-sm font-black text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.01] shadow-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                    <span>{stepMessage || (locale === 'ar' ? 'جاري رفع الملفات...' : 'Uploading...')}</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-5 h-5" />
                    <span>{locale === 'ar' ? 'إعادة رفع الملفات المطلوبة (بدون دفع جديد)' : 'Re-upload Files (No New Payment)'}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* ==============================================================
              الحالة 5: مرفوض -> سبب الرفض + تواصل مع الإدارة
             ============================================================== */}
          {screen === 'rejected' && (
            <div className="space-y-6 animate-fade-in text-center py-4">
              <div className="w-20 h-20 rounded-3xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
                <XCircle className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-black text-white">
                  {locale === 'ar' ? 'تم رفض طلب التوثيق' : 'Verification Request Rejected'}
                </h1>
                <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 max-w-lg mx-auto text-start space-y-1">
                  <div className="text-xs font-bold text-red-300">
                    {locale === 'ar' ? 'سبب الرفض من الإدارة:' : 'Rejection Reason:'}
                  </div>
                  <p className="text-xs sm:text-sm text-red-100 leading-relaxed">{adminNotes}</p>
                </div>
              </div>

              <div className="max-w-md mx-auto pt-2 flex flex-col gap-3">
                <a
                  href="https://wa.me/+96590000000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 px-5 rounded-2xl text-sm font-black text-black bg-emerald-400 hover:bg-emerald-300 transition-all flex items-center justify-center gap-2 shadow-xl"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>{locale === 'ar' ? 'تواصل مع الإدارة عبر واتساب' : 'Contact Administration'}</span>
                </a>
              </div>
            </div>
          )}

          {/* ==============================================================
              الحالة 6: مقبول + اشتراك فعال -> شارة التوثيق
             ============================================================== */}
          {screen === 'approved_active' && (
            <div className="space-y-6 animate-fade-in text-center py-6">
              <div className="w-20 h-20 rounded-3xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400 shadow-2xl">
                <ShieldCheck className="w-11 h-11" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{locale === 'ar' ? 'حساب موثق واشتراك فعال' : 'Verified Account & Active Subscription'}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  {locale === 'ar' ? 'تم اعتماد حسابك وتفعيل اشتراكك بنجاح!' : 'Account Approved & Subscription Active!'}
                </h1>
              </div>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-white text-black font-black text-sm hover:bg-zinc-200 transition-all shadow-xl"
              >
                <span>{locale === 'ar' ? 'الدخول إلى المنصة والمزادات' : 'Enter Platform'}</span>
                <ArrowIcon className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* ==============================================================
              الحالة 7: فترة سماح أو منتهي -> تنبيه التجديد (CreateRenewalPayment)
             ============================================================== */}
          {screen === 'expired_or_grace' && (
            <div className="space-y-6 animate-fade-in text-center py-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-black text-white">
                  {locale === 'ar' ? 'انتهت صلاحية الاشتراك — يرجى التجديد' : 'Subscription Expired — Renewal Required'}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
                  {locale === 'ar'
                    ? 'حسابك موثق، ولكن انتهت مدة اشتراكك الحالي. يمكنك تجديد الاشتراك فوراً للاستمرار في استخدام المنصة.'
                    : 'Your account is verified, but your subscription has expired. Renew now to continue.'}
                </p>
              </div>

              <div className="max-w-md mx-auto space-y-3">
                <button
                  type="button"
                  onClick={handleRenewalPayment}
                  disabled={isProcessing}
                  className="w-full py-4 px-6 rounded-2xl text-sm font-black text-black bg-white hover:bg-zinc-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-5 h-5" />
                  <span>{locale === 'ar' ? 'تجديد الاشتراك الآن' : 'Renew Subscription Now'}</span>
                </button>
              </div>
            </div>
          )}

          {/* تذييل البطاقة: تواصل مع الدعم + حذف الحساب */}
          <div className="pt-4 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
            <a
              href="https://wa.me/+96590000000"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>{t.auth.contactSupport}</span>
            </a>

            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="text-xs font-semibold text-zinc-500 hover:text-red-400 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'حذف الحساب نهائياً' : 'Delete Account'}</span>
            </button>
          </div>

          <DeleteAccountModal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} />
        </div>
      </main>

      {/* الفوتر */}
      <footer className="relative z-10 w-full py-4 text-center text-xs text-zinc-400 border-t border-zinc-900 bg-[#070D09]/80">
        {t.footer.rights}
      </footer>
    </div>
  );
}

export default function PendingApprovalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070D09] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-600 border-t-white animate-spin" />
        </div>
      }
    >
      <PendingApprovalInner />
    </Suspense>
  );
}
