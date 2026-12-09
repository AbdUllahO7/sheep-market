import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import {
  ShieldCheck,
  CreditCard,
  FileEdit,
  FileText,
  Camera,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
  RotateCw,
  LogOut,
  Home,
  ArrowLeft,
  ArrowRight,
  Clock,
  MessageCircle,
  Eye,
  Building2,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n';
import { AuthLanguageSwitch } from '@/features/auth/components/AuthLanguageSwitch';
import { authService } from '@/features/auth/services/authService';
import {
  UserVerificationStatus,
  parseVerificationStatus,
  type RegisterFiles,
  type VerificationDataResponse,
} from '@/features/auth/types';

function UpdateDocumentsInner() {
  const { user, checkVerificationStatus, logout } = useAuth();
  const { t, isRtl, locale } = useLanguage();

  const [verificationData, setVerificationData] = useState<VerificationDataResponse | null>(null);
  const [parsedStatus, setParsedStatus] = useState<UserVerificationStatus>(UserVerificationStatus.Unknown);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [isLockedByPendingState, setIsLockedByPendingState] = useState<boolean>(false);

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

  // عرض الملفات لاحقاً بالتوكن (blob) وليس رابطاً مباشراً وفق وثيقة SheepMarket-Verification-Steps.pdf
  const loadVerificationBlobs = useCallback(async (vData: VerificationDataResponse | null) => {
    if (!vData) return;
    const rawAny = vData as Record<string, any>;
    const entries: Array<[string, string | undefined]> = [
      ['front', vData.frontIdentityImageUrl || rawAny.frontIdentityImage || rawAny.frontIdentityPath],
      ['back', vData.backIdentityImageUrl || rawAny.backIdentityImage || rawAny.backIdentityPath],
      ['selfie', vData.selfieWithIdentityImageUrl || rawAny.selfieWithIdentityImage || rawAny.selfieWithIdentityPath],
      ['license', vData.commercialLicenseUrl || rawAny.commercialLicense || rawAny.commercialLicensePath],
      ['articles', vData.articlesOfAssociationUrl || rawAny.articlesOfAssociation || rawAny.articlesOfAssociationPath],
      ['owners', vData.beneficialOwnersDocumentUrl || rawAny.beneficialOwnersDocument || rawAny.beneficialOwnersPath],
    ];

    const loaded: Record<string, string> = {};
    await Promise.allSettled(
      entries.map(async ([k, path]) => {
        if (path && typeof path === 'string') {
          const url = await authService.getMyVerificationFileBlobUrl(path);
          if (url) loaded[k] = url;
        }
      })
    );
    if (Object.keys(loaded).length > 0) {
      setBlobUrls((prev) => ({ ...prev, ...loaded }));
    }
  }, []);

  const fetchVerificationInfo = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await authService.getMyVerificationData();
      if (res.success && res.data) {
        setVerificationData(res.data);
        loadVerificationBlobs(res.data);
        if (res.data.companyName) {
          setFiles((prev) => ({ ...prev, companyName: res.data?.companyName || '' }));
        }
        const raw =
          res.data.verificationState ??
          res.data.verificationStatus ??
          res.data.status ??
          (res.data.isApproved ? 2 : undefined);
        const st = parseVerificationStatus(raw);
        setParsedStatus(st);
      }
    } catch {
      // ignore initial error
    } finally {
      setLoading(false);
    }
  }, [loadVerificationBlobs]);

  useEffect(() => {
    fetchVerificationInfo();
  }, [fetchVerificationInfo]);

  const handleFileChange = (
    key: keyof RegisterFiles,
    previewKey: 'front' | 'back' | 'selfie' | 'license' | 'articles' | 'owners',
    file: File | null
  ) => {
    if (!file) return;
    setErrorMessage('');
    setSuccessMessage('');

    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setErrorMessage(
        locale === 'ar'
          ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (10MB)'
          : 'File size exceeds maximum limit (10MB)'
      );
      return;
    }

    const validExtensions = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !validExtensions.includes(ext)) {
      setErrorMessage(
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

  /**
   * الخطوة 6 من الوثيقة:
   * POST /api/Auth/UpdateVerificationFiles · multipart/form-data
   * فقط عند "يحتاج تعديل": إعادة رفع الملفات المطلوبة، بدون دفع جديد.
   */
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsLockedByPendingState(false);

    if (isCommercialAccount) {
      if (!files.companyName || !files.companyName.trim()) {
        setErrorMessage(
          locale === 'ar'
            ? 'يرجى إدخال اسم الشركة / المنشأة أو الإسطبل (المطابق للرخصة).'
            : 'Please enter company or stable name as stated in license.'
        );
        return;
      }
      if (!files.commercialLicense || !files.articlesOfAssociation || !files.beneficialOwnersDocument) {
        setErrorMessage(
          locale === 'ar'
            ? 'يرجى إرفاق المستندات التجارية الثلاثة كاملة: (الرخصة التجارية، عقد التأسيس، والمستفيدون).'
            : 'Please attach all 3 commercial documents: Commercial License, Articles of Association, and Beneficial Owners.'
        );
        return;
      }
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setErrorMessage(
          locale === 'ar'
            ? 'يرجى إرفاق صور إثبات الهوية الشخصية الثلاث كاملة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية).'
            : 'Please attach all 3 identity images: Front ID, Back ID, and Selfie with ID.'
        );
        return;
      }
    } else {
      if (!files.frontIdentityImage || !files.backIdentityImage || !files.selfieWithIdentityImage) {
        setErrorMessage(
          locale === 'ar'
            ? 'يرجى إرفاق صور الهوية الثلاث كاملة: (الهوية أمام، الهوية خلف، وسيلفي مع الهوية).'
            : 'Please attach all 3 identity images: Front ID, Back ID, and Selfie with ID.'
        );
        return;
      }
    }

    try {
      setSubmitting(true);
      setUploadProgress(0);
      const res = await authService.updateVerificationFiles(files, undefined, (percent) => {
        setUploadProgress(percent);
      });

      if (res.success) {
        setSuccessMessage(
          res.message ||
            (locale === 'ar'
              ? 'تم إعادة رفع المستندات المطلوبة بنجاح (بدون دفع جديد)! طلبك الآن قيد المراجعة.'
              : 'Documents re-uploaded successfully (no new payment)!')
        );
        await checkVerificationStatus();
        await fetchVerificationInfo();
      } else {
        if (
          res.statusCode === 409 ||
          (res.message && res.message.includes('لا يمكن تعديل ملفات التوثيق في الحالة الحالية'))
        ) {
          setIsLockedByPendingState(true);
        }
        // اعرض message من السيرفر كما هي
        setErrorMessage(
          res.message ||
            (locale === 'ar'
              ? 'تعذر تحديث ملفات التوثيق حالياً.'
              : 'Failed to update verification documents.')
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : locale === 'ar'
          ? 'حدث خطأ أثناء رفع الملفات'
          : 'Error uploading files'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getVerificationBadge = () => {
    switch (parsedStatus) {
      case UserVerificationStatus.Active:
        return {
          text: locale === 'ar' ? 'مقبول — الحساب موثق' : 'Approved & Verified',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };
      case UserVerificationStatus.Pending:
        return {
          text: locale === 'ar' ? 'طلبك قيد المراجعة' : 'Under Review',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };
      case UserVerificationStatus.NeedModification:
        return {
          text: locale === 'ar' ? 'يحتاج تعديل — إعادة رفع بدون دفع جديد' : 'Needs Modification',
          cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
        };
      case UserVerificationStatus.Rejected:
        return {
          text: locale === 'ar' ? 'مرفوض' : 'Rejected',
          cls: 'bg-red-500/15 text-red-300 border-red-500/30',
        };
      default:
        return {
          text: locale === 'ar' ? 'فحص حالة التوثيق' : 'Verification Status',
          cls: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
        };
    }
  };

  const adminReason =
    verificationData?.verificationRejectionReason ||
    verificationData?.rejectionReason ||
    user?.verificationRejectionReason ||
    user?.rejectionReason;

  const blobEntries = Object.entries(blobUrls);
  const blobLabels: Record<string, string> = {
    front: locale === 'ar' ? 'الهوية أمام' : 'Front ID',
    back: locale === 'ar' ? 'الهوية خلف' : 'Back ID',
    selfie: locale === 'ar' ? 'سيلفي مع الهوية' : 'Selfie with ID',
    license: locale === 'ar' ? 'الرخصة التجارية' : 'Commercial License',
    articles: locale === 'ar' ? 'عقد التأسيس' : 'Articles of Association',
    owners: locale === 'ar' ? 'المستفيدون' : 'Beneficial Owners',
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#070D09] text-white flex flex-col justify-between relative overflow-hidden font-sans selection:bg-[#496050] selection:text-white"
    >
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
            className="text-xs font-semibold text-zinc-400 hover:text-red-400 transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </header>

      {/* شريط التنقل بين الصفحات */}
      <div className="relative z-20 max-w-3xl w-full mx-auto px-4 pt-6">
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#111C15] border border-zinc-800 shadow-lg">
          <Link
            href="/auth/pending-approval"
            className="py-2.5 px-3 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-zinc-400" />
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
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-white text-black shadow-md transition-all flex items-center justify-center gap-1.5 text-center"
          >
            <FileEdit className="w-4 h-4 shrink-0 text-black" />
            <span className="truncate">{locale === 'ar' ? 'تعديل المستندات' : 'Update Documents'}</span>
          </Link>
        </div>
      </div>

      {/* المحتوى الرئيسي */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div
          className="w-full max-w-3xl rounded-3xl bg-[#111C15]/95 backdrop-blur-2xl border border-zinc-700 p-6 sm:p-10 shadow-2xl space-y-6"
          style={{
            boxShadow: '0 25px 60px rgba(0,0,0,0.9), 0 0 30px rgba(255,255,255,0.05)',
          }}
        >
          {/* رأس الصفحة */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1E2C22] to-[#19291E] border border-emerald-400/30 flex items-center justify-center shadow-lg shrink-0">
                <FileEdit className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getVerificationBadge().cls}`}>
                  {getVerificationBadge().text}
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
                  {locale === 'ar'
                    ? 'إعادة رفع الملفات المطلوبة (UpdateVerificationFiles)'
                    : 'Re-upload Verification Documents'}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchVerificationInfo}
              disabled={loading}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'فحص الحالة' : 'Refresh'}</span>
            </button>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-9 h-9 rounded-full border-2 border-zinc-600 border-t-white animate-spin" />
              <p className="text-xs text-zinc-400">
                {locale === 'ar' ? 'جاري فحص حالة وثائق التوثيق...' : 'Checking verification status...'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* تنبيه قاعدة الخطوة 6 من الوثيقة: فقط عند "يحتاج تعديل" يُسمح بـ UpdateVerificationFiles */}
              {(parsedStatus === UserVerificationStatus.Pending || isLockedByPendingState) && (
                <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 space-y-3">
                  <div className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs sm:text-sm">
                      <h3 className="font-bold text-emerald-200">
                        {locale === 'ar'
                          ? 'طلبك حالياً قيد المراجعة — التعديل متاح فقط عند قرار "يحتاج تعديل"'
                          : 'Your request is under review — Modification is only enabled when admin requests changes'}
                      </h3>
                      <p className="text-emerald-100/80 text-xs leading-relaxed">
                        {locale === 'ar'
                          ? 'وفق نظام التوثيق، إعادة رفع الملفات عبر (Auth/UpdateVerificationFiles) تعمل فقط عندما تراجع الإدارة الطلب وتضع حالته "يحتاج تعديل" (بدون دفع جديد). إذا كنت لم تُكمل الدفع بعد، انتقل لصفحة إكمال الدفع.'
                          : 'Per verification rules, UpdateVerificationFiles is only allowed when status is NeedModification (without new payment).'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <Link
                      href="/auth/subscription-payment"
                      className="px-4 py-2.5 rounded-xl bg-white text-black text-xs font-black hover:bg-zinc-200 transition-colors flex items-center gap-2 shadow-md"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{locale === 'ar' ? 'إكمال الدفع الآن' : 'Complete Payment'}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </Link>

                    <Link
                      href="/auth/pending-approval"
                      className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/20 border border-zinc-700 transition-colors flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>{locale === 'ar' ? 'صفحة حالة الطلب' : 'Request Status Page'}</span>
                    </Link>
                  </div>
                </div>
              )}

              {/* عرض الملفات المحفوظة حالياً عبر Blob بالتوكن */}
              {blobEntries.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-zinc-800 space-y-2.5">
                  <div className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-emerald-400" />
                    <span>
                      {locale === 'ar'
                        ? 'معاينة المستندات المرفوعة حالياً (محمية بالتوكن Blob):'
                        : 'Currently Uploaded Documents (Token Blob):'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {blobEntries.map(([key, url]) => (
                      <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-zinc-700 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{blobLabels[key] || key}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* ملاحظة الإدارة عند "يحتاج تعديل" أو "مرفوض" */}
              {adminReason && (
                <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 space-y-1.5">
                  <div className="flex items-center gap-2 text-red-300 text-xs font-bold">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{locale === 'ar' ? 'ملاحظة الإدارة:' : 'Admin Note:'}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-red-100 leading-relaxed pr-6">{adminReason}</p>
                </div>
              )}

              {/* رسائل السيرفر كما هي */}
              {errorMessage && (
                <div className="p-4 rounded-2xl bg-red-950/70 border border-red-500/50 text-red-100 text-xs sm:text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs sm:text-sm flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* نموذج إعادة رفع الملفات حسب الدور (مشتري مقابل صاحب متجر / صاحب إسطبل) */}
              <form onSubmit={handleUpdateSubmit} className="space-y-6">
                {isCommercialAccount && (
                  <>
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

                    <div className="space-y-4">
                      {/* اسم الشركة / المنشأة التجارية أو الإسطبل */}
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
                              ? 'المستندات التجارية المطلوبة (الرخصة التجارية، عقد التأسيس، المستفيدون):'
                              : 'Store Documents (Commercial License, Articles of Association, Beneficial Owners):'}
                          </span>
                          <span className="text-red-400 font-bold">*</span>
                        </label>
                        <p className="text-[11px] text-zinc-400">
                          {locale === 'ar'
                            ? 'الصيغ: jpg · jpeg · png · webp · pdf — حتى 10MB للملف.'
                            : 'Formats: jpg, jpeg, png, webp, pdf — up to 10MB per file.'}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {/* الرخصة التجارية */}
                        <div>
                          <input
                            type="file"
                            ref={licenseInputRef}
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFileChange('commercialLicense', 'license', e.target.files?.[0] || null)
                            }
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
                              <div className="flex flex-col items-center gap-1.5">
                                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                                <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                                <span className="text-[10px] text-zinc-400">الرخصة التجارية ✓</span>
                              </div>
                            ) : (
                              <>
                                <FileText className="w-7 h-7 text-zinc-400 mb-2" />
                                <span className="text-xs font-bold text-white">
                                  {locale === 'ar' ? 'الرخصة التجارية' : 'Commercial License'}
                                </span>
                                <span className="text-[10px] text-zinc-400 mt-1">CommercialLicense</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* عقد التأسيس */}
                        <div>
                          <input
                            type="file"
                            ref={articlesInputRef}
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFileChange('articlesOfAssociation', 'articles', e.target.files?.[0] || null)
                            }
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
                              <div className="flex flex-col items-center gap-1.5">
                                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                                <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                                <span className="text-[10px] text-zinc-400">عقد التأسيس ✓</span>
                              </div>
                            ) : (
                              <>
                                <FileText className="w-7 h-7 text-zinc-400 mb-2" />
                                <span className="text-xs font-bold text-white">
                                  {locale === 'ar' ? 'عقد التأسيس' : 'Articles of Association'}
                                </span>
                                <span className="text-[10px] text-zinc-400 mt-1">ArticlesOfAssociation</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* المستفيدون */}
                        <div>
                          <input
                            type="file"
                            ref={ownersInputRef}
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleFileChange('beneficialOwnersDocument', 'owners', e.target.files?.[0] || null)
                            }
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
                              <div className="flex flex-col items-center gap-1.5">
                                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                                <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                                <span className="text-[10px] text-zinc-400">المستفيدون ✓</span>
                              </div>
                            ) : (
                              <>
                                <FileText className="w-7 h-7 text-zinc-400 mb-2" />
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
                  </>
                )}

                {/* إثبات الهوية الشخصية (مطلوب لجميع الأدوار: مشتري، صاحب متجر، صاحب إسطبل) */}
                <div className="space-y-3">
                  <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>
                      {isCommercialAccount
                        ? locale === 'ar'
                          ? 'إثبات الهوية الشخصية للمالك أو المفوض (الهوية أمام، الهوية خلف، سيلفي مع الهوية):'
                          : 'Owner / Authorized Person Identity (Front ID, Back ID, Selfie with ID):'
                        : locale === 'ar'
                        ? 'ملفات الهوية المطلوبة للمشتري (الهوية أمام، الهوية خلف، سيلفي مع الهوية):'
                        : 'Identity Images (Front ID, Back ID, Selfie with ID):'}
                    </span>
                    <span className="text-red-400 font-bold">*</span>
                  </label>
                  <p className="text-[11px] text-zinc-400">
                    {locale === 'ar'
                      ? 'الصيغ: jpg · jpeg · png · webp · pdf — حتى 10MB للملف.'
                      : 'Formats: jpg, jpeg, png, webp, pdf — up to 10MB per file.'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* الهوية أمام */}
                    <div>
                      <input
                        type="file"
                        ref={frontInputRef}
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleFileChange('frontIdentityImage', 'front', e.target.files?.[0] || null)
                        }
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
                          <div className="flex flex-col items-center gap-1.5">
                            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                            <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                            <span className="text-[10px] text-zinc-400">الهوية أمام ✓</span>
                          </div>
                        ) : (
                          <>
                            <FileText className="w-7 h-7 text-zinc-400 mb-2" />
                            <span className="text-xs font-bold text-white">{t.auth.frontId}</span>
                            <span className="text-[10px] text-zinc-400 mt-1">FrontIdentityImage</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* الهوية خلف */}
                    <div>
                      <input
                        type="file"
                        ref={backInputRef}
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleFileChange('backIdentityImage', 'back', e.target.files?.[0] || null)
                        }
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
                          <div className="flex flex-col items-center gap-1.5">
                            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                            <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                            <span className="text-[10px] text-zinc-400">الهوية خلف ✓</span>
                          </div>
                        ) : (
                          <>
                            <FileText className="w-7 h-7 text-zinc-400 mb-2" />
                            <span className="text-xs font-bold text-white">{t.auth.backId}</span>
                            <span className="text-[10px] text-zinc-400 mt-1">BackIdentityImage</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* سيلفي مع الهوية */}
                    <div>
                      <input
                        type="file"
                        ref={selfieInputRef}
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleFileChange('selfieWithIdentityImage', 'selfie', e.target.files?.[0] || null)
                        }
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
                          <div className="flex flex-col items-center gap-1.5">
                            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                            <span className="text-xs text-emerald-300 font-bold">{t.auth.changeImage}</span>
                            <span className="text-[10px] text-zinc-400">سيلفي مع الهوية ✓</span>
                          </div>
                        ) : (
                          <>
                            <Camera className="w-7 h-7 text-zinc-400 mb-2" />
                            <span className="text-xs font-bold text-white">{t.auth.selfieId}</span>
                            <span className="text-[10px] text-zinc-400 mt-1">SelfieWithIdentityImage</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* مؤشر تقدم الرفع الحي بالنسبة المئوية */}
                {submitting && (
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

                <div className="pt-2 flex flex-col gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-4 px-6 rounded-2xl text-sm font-black text-black bg-gradient-to-r from-white via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.01] shadow-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <div className="w-5 h-5 rounded-full border-2 border-black/20 border-t-black animate-spin" />
                        <span>{locale === 'ar' ? 'جاري رفع الملفات...' : 'Uploading documents...'}</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-5 h-5" />
                        <span>
                          {locale === 'ar'
                            ? 'إعادة رفع الملفات المطلوبة (بدون دفع جديد)'
                            : 'Re-upload Requested Files (No New Payment)'}
                        </span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      href="/auth/subscription-payment"
                      className="py-3 px-4 rounded-xl text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 transition-colors flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{locale === 'ar' ? 'صفحة إكمال الدفع' : 'Complete Payment Page'}</span>
                    </Link>

                    <a
                      href="https://wa.me/+96590000000"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-3 px-4 rounded-xl text-xs font-bold text-zinc-300 hover:text-white bg-white/5 border border-zinc-700 hover:bg-white/10 transition-colors flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4 text-emerald-400" />
                      <span>{t.auth.contactSupport}</span>
                    </a>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 w-full py-4 text-center text-xs text-zinc-400 border-t border-zinc-900 bg-[#070D09]/80">
        {t.footer.rights}
      </footer>
    </div>
  );
}

export default function UpdateDocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070D09] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-600 border-t-white animate-spin" />
        </div>
      }
    >
      <UpdateDocumentsInner />
    </Suspense>
  );
}
