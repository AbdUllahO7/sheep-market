import React, { useState, useEffect } from "react";
import Image from "@/compat/Image";
import { X, Plus, Upload, CheckCircle2, AlertCircle, Sparkles, Trash2, Wallet, Lock } from "lucide-react";
import { auctionsService } from "../services/auctionsService";
import { WalletModal } from "@/features/wallet/components/WalletModal";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useToast } from "@/core/context/ToastContext";
import { useLanguage } from "@/i18n";
import type { FeaturePlan } from "@/features/auth/types";

function normalizeArabicText(text: string): string {
  if (!text) return '';
  return text
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

interface CreateAuctionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

/**
 * 3.2 إنشاء مزاد (Create Auction)
 * - يظهر لـ StoreOwner و StableOwner فقط
 * - التحقق: Title, Address, Description, Start_Price إلزامية، Start_Price >= 0
 * - الحد الأقصى للصور: 6 صور
 * - باقة من نوع auction (FeaturePlanId) إلزامية. وإن لم توجد باقات يُمنع الإرسال برسالة "لا توجد خطط متاحة لنشر المزاد"
 * - في حال فشل الشراء برمز 407 (الرصيد غير كافي) -> التوجيه للمحفظة
 */
export const CreateAuctionModal: React.FC<CreateAuctionModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { toast } = useToast();
  const { t, isRtl } = useLanguage();
  const modalT = t.createAuctionModal;
  const { isAuthenticated, user, hasActiveSubscription, openSubscriptionModal } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [startPrice, setStartPrice] = useState<number | "">("");
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [plans, setPlans] = useState<FeaturePlan[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);
  const [walletRequiredAmount, setWalletRequiredAmount] = useState<number>(0);

  // جلب باقات المزاد من السيرفر (featureType=1)
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsLoadingPlans(true);
    setErrorMessage(null);

    auctionsService.getAuctionFeaturePlans()
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data && res.data.length > 0) {
          const activePlans = res.data.filter((p) => p.isActive);
          const rawList = activePlans.length > 0 ? activePlans : res.data;
          
          // منع أي تكرار محتمل بتوحيد النصوص العربية
          const seen = new Set<string>();
          const uniqueList: FeaturePlan[] = [];
          for (const item of rawList) {
            const normalizedName = normalizeArabicText(item.name || item.featureName || '');
            const key = item.id ? `id_${item.id}` : `${normalizedName}_${item.price}`;
            if (!seen.has(key)) {
              seen.add(key);
              uniqueList.push(item);
            }
          }

          setPlans(uniqueList);
          if (uniqueList.length > 0) {
            setSelectedPlanId(uniqueList[0].id);
          }
        } else {
          setPlans([]);
          setSelectedPlanId(null);
        }
      })
      .catch(() => {
        if (isMounted) setPlans([]);
      })
      .finally(() => {
        if (isMounted) setIsLoadingPlans(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // التحقق من الصلاحية: يُسمح فقط لـ StoreOwner و StableOwner
  const isSellerRole = user?.role === "StoreOwner" || user?.role === "StableOwner";

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const newFiles = Array.from(e.target.files);

    if (images.length + newFiles.length > 6) {
      setErrorMessage(modalT.maxImagesError);
      return;
    }

    setErrorMessage(null);
    setImages((prev) => [...prev, ...newFiles]);
    const newUrls = newFiles.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...newUrls]);
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isAuthenticated) {
      setErrorMessage(modalT.loginRequired);
      return;
    }

    if (!isSellerRole) {
      setErrorMessage(modalT.sellerRequired);
      return;
    }

    // التحقق الصارم من وجود اشتراك باقة فعال:
    // إذا كان المستخدم غير مشترك، يُمنع إرسال أي ريكوست لإنشاء مزاد
    if (!hasActiveSubscription) {
      const subMsg = modalT.subscriptionRequiredDesc;
      setErrorMessage(subMsg);
      toast.error(subMsg, modalT.subscriptionRequiredTitle);
      openSubscriptionModal();
      return;
    }

    if (plans.length === 0 || !selectedPlanId) {
      setErrorMessage(modalT.noPlans);
      return;
    }

    if (!title.trim() || !address.trim() || !description.trim()) {
      setErrorMessage(modalT.requiredFieldsError);
      return;
    }

    if (startPrice === "" || Number(startPrice) < 0) {
      setErrorMessage(modalT.priceInvalidError);
      return;
    }

    if (images.length === 0) {
      setErrorMessage(modalT.imageRequiredError);
      return;
    }

    if (images.length > 6) {
      setErrorMessage(modalT.maxImagesError);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await auctionsService.createAuction({
        title: title.trim(),
        description: description.trim(),
        address: address.trim(),
        startPrice: Number(startPrice),
        featurePlanId: selectedPlanId,
        images,
      });

      if (res.success) {
        const succMsg = modalT.successMessage;
        setSuccessMessage(succMsg);
        toast.success(succMsg, modalT.successToastTitle);
        setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 1500);
      } else {
        const is407 =
          res.statusCode === 407 ||
          (res.message && res.message.includes("الرصيد غير كافي")) ||
          (res.message && res.message.toLowerCase().includes("insufficient"));

        if (is407) {
          const selectedPlan = plans.find((p) => p.id === selectedPlanId);
          setWalletRequiredAmount(selectedPlan?.price || 10);
          setShowWalletModal(true);
        } else if (res.statusCode === 500) {
          let msg = res.message || modalT.serverError500;
          if (msg.includes("HTTP Error") || msg.includes("Internal Server Error")) {
            msg = modalT.serverError500;
          }
          setErrorMessage(msg);
        } else {
          let msg = res.message || modalT.generalError;
          if (msg.includes("Failed to fetch")) {
            msg = modalT.connectionError;
          }
          setErrorMessage(msg);
        }
      }
    } catch (err) {
      let msg = err instanceof Error ? err.message : modalT.unexpectedError;
      if (msg.includes("Failed to fetch")) {
        msg = modalT.connectionError;
      }
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in" dir={isRtl ? "rtl" : "ltr"}>
        <div
          className="relative w-full max-w-2xl rounded-t-[32px] sm:rounded-[30px] bg-[#0D1610] border-t sm:border border border-[#1E2C22] p-6 sm:p-8 shadow-2xl text-white overflow-hidden max-h-[92vh] flex flex-col"
          style={{
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.95), 0 0 50px rgba(255, 255, 255, 0.05)",
          }}
        >
          {/* شريط السحب على الهاتف المحمول (Mobile Drag Handle) */}
          <div className="w-12 h-1.5 bg-zinc-700/80 rounded-full mx-auto -mt-2 mb-3 sm:hidden shrink-0" />

          {/* زر الإغلاق */}
          <button
            type="button"
            onClick={onClose}
            className={`absolute top-5 ${isRtl ? 'left-5' : 'right-5'} p-2 rounded-full text-[#7D9B86] hover:text-white hover:bg-white/10 transition-colors z-20 cursor-pointer`}
          >
            <X className="w-5 h-5" />
          </button>

          {/* رأس النافذة */}
          <div className="flex items-center justify-between mb-6 border-b border-[#1E2E24] pb-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1E2C22] to-[#454545] border border-[#D3E2D8]/30 flex items-center justify-center text-white shadow-lg shrink-0">
                <Plus className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/10 text-[#D3E2D8] mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  {modalT.badge}
                </div>
                <h3 className="text-xl font-bold text-white">{modalT.title}</h3>
              </div>
            </div>

            {/* زر فحص وشحن المحفظة السريع */}
            <button
              type="button"
              onClick={() => {
                const selectedPlan = plans.find((p) => p.id === selectedPlanId);
                setWalletRequiredAmount(selectedPlan?.price || 10);
                setShowWalletModal(true);
              }}
              className={`px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${isRtl ? 'ml-8' : 'mr-8'}`}
              title={modalT.walletTooltip}
            >
              <Wallet className="w-4 h-4" />
              <span>{modalT.myWallet}</span>
            </button>
          </div>

          {/* رسائل التنبيه والنجاح */}
          {successMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-950/60 border border-red-500/50 text-red-200 text-xs flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
                  setWalletRequiredAmount(selectedPlan?.price || 10);
                  setShowWalletModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-900/60 hover:bg-red-800 border border-red-400/30 text-white text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
              >
                {modalT.chargeWallet}
              </button>
            </div>
          )}

          {!isSellerRole ? (
            <div className="py-12 text-center text-zinc-400 space-y-3">
              <p className="text-sm font-bold text-white">{modalT.sellersOnlyTitle}</p>
              <p className="text-xs">
                {modalT.sellersOnlyDescPrefix}{user?.role || (isRtl ? "مشتري" : "Buyer")}{modalT.sellersOnlyDescSuffix}
              </p>
            </div>
          ) : (
            /* نموذج إنشاء المزاد */
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1">
              {/* تنبيه اشتراك الباقة المطلوب */}
              {!hasActiveSubscription && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-emerald-900/10 to-[#142219] border border-emerald-500/40 text-emerald-200 text-xs sm:text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg animate-fade-in">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm">{modalT.subscriptionRequiredTitle}</p>
                      <p className="text-zinc-300 text-xs mt-0.5 leading-relaxed">
                        {modalT.subscriptionRequiredDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      openSubscriptionModal();
                    }}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-black text-xs font-black transition-all shrink-0 cursor-pointer shadow-md text-center"
                  >
                    {modalT.subscribeNow}
                  </button>
                </div>
              )}

              {/* عنوان المزاد */}
              <div>
                <label className="block text-xs font-bold text-[#D3E2D8] mb-1.5">
                  {modalT.auctionTitleLabel}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={modalT.auctionTitlePlaceholder}
                  className="w-full px-4 py-3 rounded-xl bg-[#142219] border border-[#1E2C22] text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#FFFFFF] transition-colors"
                />
              </div>

              {/* سعر البداية والموقع */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#D3E2D8] mb-1.5">
                    {modalT.startPriceLabel}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={startPrice}
                    onChange={(e) => setStartPrice(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0"
                    className="w-full px-4 py-3 rounded-xl bg-[#142219] border border-[#1E2C22] text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#FFFFFF] transition-colors font-bold font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#D3E2D8] mb-1.5">
                    {modalT.locationLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={modalT.locationPlaceholder}
                    className="w-full px-4 py-3 rounded-xl bg-[#142219] border border-[#1E2C22] text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#FFFFFF] transition-colors"
                  />
                </div>
              </div>

              {/* باقة المزاد (FeaturePlanId) */}
              <div>
                <label className="block text-xs font-bold text-[#D3E2D8] mb-2">
                  {modalT.planLabel}
                </label>
                {isLoadingPlans ? (
                  <div className="py-4 text-xs text-[#7D9B86] text-center">{modalT.loadingPlans}</div>
                ) : plans.length === 0 ? (
                  <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs">
                    {modalT.noPlans}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {plans.map((plan) => {
                      const isSelected = selectedPlanId === plan.id;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`p-3 rounded-xl border ${isRtl ? 'text-right' : 'text-left'} transition-all cursor-pointer flex flex-col justify-between ${
                            isSelected
                              ? "bg-[#19291E] border-[#FFFFFF] shadow-[0_0_15px_rgba(255,255,255,0.15)]"
                              : "bg-[#111C15] border-[#1E2C22] hover:border-[#666]"
                          }`}
                        >
                          <span className="text-xs font-bold text-white leading-tight">{plan.name}</span>
                          <span className="text-sm font-black text-emerald-300 mt-2 font-mono">
                            {plan.price} {modalT.currency}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* تفاصيل المزاد */}
              <div>
                <label className="block text-xs font-bold text-[#D3E2D8] mb-1.5">
                  {modalT.descriptionLabel}
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={modalT.descriptionPlaceholder}
                  className="w-full px-4 py-3 rounded-xl bg-[#142219] border border-[#1E2C22] text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#FFFFFF] transition-colors resize-none"
                />
              </div>

              {/* رفع صور الغنم (الحد الأقصى 6 صور) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-[#D3E2D8]">
                    {modalT.imagesLabel}
                  </label>
                  <span className="text-[11px] text-[#7D9B86] font-mono">
                    {images.length} / 6
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {previews.map((url, idx) => (
                    <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#333] group">
                      <Image src={url} alt="preview" fill className="object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute inset-0 bg-red-950/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  {images.length < 6 && (
                    <label className="w-20 h-20 rounded-xl border border-dashed border-[#444] hover:border-white bg-[#111C15] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-[#7D9B86]" />
                      <span className="text-[10px] text-[#7D9B86]">{modalT.addImage}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* زر التأكيد والنشر */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isSubmitting || plans.length === 0 || !hasActiveSubscription}
                  className="w-full py-3.5 px-4 rounded-xl text-base font-bold text-black bg-gradient-to-r from-[#FFFFFF] via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.02] shadow-[0_4px_25px_rgba(255,255,255,0.2)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <span>{modalT.submitting}</span>
                  ) : !hasActiveSubscription ? (
                    <>
                      <Lock className="w-4 h-4 text-emerald-900" />
                      <span>{modalT.subscriptionRequiredButton}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-5 h-5" />
                      <span>{modalT.submitButton}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* نافذة المحفظة عند وجود خطأ 407 (رصيد غير كافٍ) */}
      <WalletModal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        requiredAmount={walletRequiredAmount}
        initialMessage={modalT.walletInsufficientMessage}
      />
    </>
  );
};

