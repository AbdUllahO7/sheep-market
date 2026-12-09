import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Package,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShoppingCart,
  RefreshCw,
  Wallet,
  Sparkles,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { listingsService } from '../services/listingsService';
import type { UserProductPackageItem, ProductCategory } from '../types';
import type { FeaturePlan } from '@/features/auth/types';
import { useToast } from '@/core/context/ToastContext';
import { useLanguage } from '@/i18n';

interface MyPackagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPackagePurchased?: () => void;
}

export const MyPackagesModal: React.FC<MyPackagesModalProps> = ({
  isOpen,
  onClose,
  onPackagePurchased,
}) => {
  const { toast } = useToast();
  const { isRtl } = useLanguage();

  const [activeTab, setActiveTab] = useState<'active' | 'all' | 'buy'>('active');
  const [activePackages, setActivePackages] = useState<UserProductPackageItem[]>([]);
  const [allPackages, setAllPackages] = useState<UserProductPackageItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // بيانات شراء باقة لقسم
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [packagePlans, setPackagePlans] = useState<FeaturePlan[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | ''>('');
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [isPurchasing, setIsPurchasing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInsufficientBalance, setIsInsufficientBalance] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [activeRes, allRes, catsRes, openCatsRes, closedCatsRes, plansRes] = await Promise.all([
        listingsService.getMyActivePackages().catch(() => ({ success: false, data: [] as UserProductPackageItem[] })),
        listingsService.getMyPackages().catch(() => ({ success: false, data: [] as UserProductPackageItem[] })),
        listingsService.getCategories().catch(() => ({ success: false, data: [] as ProductCategory[] })),
        listingsService.getCategoriesOpeningClosing(true).catch(() => ({ success: false, data: [] })),
        listingsService.getCategoriesOpeningClosing(false).catch(() => ({ success: false, data: [] })),
        listingsService.getCategoryPackagesPlans().catch(() => ({ success: false, data: [] as FeaturePlan[] })),
      ]);

      // بناء قائمة الباقات الفعالة
      let resolvedActive = Array.isArray(activeRes.data) ? activeRes.data : [];
      if (resolvedActive.length === 0 && Array.isArray(openCatsRes.data) && openCatsRes.data.length > 0) {
        resolvedActive = openCatsRes.data.map((c) => ({
          id: c.id,
          categoryId: c.id,
          categoryName: c.name,
          planId: c.planId,
          planName: c.planName,
          totalProducts: c.totalProducts || c.remainingProducts || 1,
          usedProducts: c.usedProducts || 0,
          remainingProducts: c.remainingProducts !== undefined ? c.remainingProducts : 1,
          endDate: c.packageEndDate,
          isActive: true,
          status: 'Active',
        }));
      }
      setActivePackages(resolvedActive);

      const resolvedAll =
        Array.isArray(allRes.data) && allRes.data.length > 0 ? allRes.data : resolvedActive;
      setAllPackages(resolvedAll);

      // توحيد قائمة الأقسام
      const catMap = new Map<number, ProductCategory>();
      if (Array.isArray(catsRes.data)) {
        catsRes.data.forEach((c) => catMap.set(Number(c.id), { id: Number(c.id), name: c.name }));
      }
      if (Array.isArray(openCatsRes.data)) {
        openCatsRes.data.forEach((c) => catMap.set(Number(c.id), { id: Number(c.id), name: c.name }));
      }
      if (Array.isArray(closedCatsRes.data)) {
        closedCatsRes.data.forEach((c) => catMap.set(Number(c.id), { id: Number(c.id), name: c.name }));
      }
      const unifiedCats = Array.from(catMap.values());
      setCategories(unifiedCats);
      if (unifiedCats.length > 0 && !selectedCategoryId) {
        setSelectedCategoryId(unifiedCats[0].id);
      }

      if (plansRes.success && Array.isArray(plansRes.data)) {
        const activePlans = plansRes.data.filter((p) => p.isActive);
        const list = activePlans.length > 0 ? activePlans : plansRes.data;
        setPackagePlans(list);
        if (list.length > 0 && !selectedPlanId) {
          setSelectedPlanId(list[0].id);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [selectedCategoryId, selectedPlanId]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  if (!isOpen) return null;

  const openWalletModal = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('horses:open_wallet'));
    }
  };

  const handlePurchasePackage = async () => {
    if (!selectedCategoryId || !selectedPlanId) {
      setErrorMessage(isRtl ? 'يرجى اختيار القسم والباقة المطلوبة' : 'Please select category and package plan');
      return;
    }

    setIsPurchasing(true);
    setErrorMessage(null);
    setIsInsufficientBalance(false);

    try {
      const res = await listingsService.purchaseCategoryPackage(Number(selectedPlanId), Number(selectedCategoryId));
      if (res.success) {
        toast.success(
          isRtl ? 'تم شراء وتفعيل باقة القسم بنجاح من المحفظة!' : 'Category package purchased successfully!',
          isRtl ? 'تم التفعيل' : 'Package Activated'
        );
        await loadData();
        setActiveTab('active');
        if (onPackagePurchased) onPackagePurchased();
      } else {
        setIsInsufficientBalance(true);
        const rawMsg = res.message || '';
        const isTechnicalMsg =
          !rawMsg ||
          /failed to fetch|load failed|network|http error|status|500|فشل في الاتصال/i.test(rawMsg);

        setErrorMessage(
          isTechnicalMsg
            ? isRtl
              ? 'تعذر شراء وتفعيل الباقة، يرجى التحقق من رصيدك في المحفظة.'
              : 'Could not purchase package. Please check your wallet balance.'
            : isRtl
            ? `${rawMsg} — يرجى التحقق من رصيدك في المحفظة.`
            : `${rawMsg} — Please check your wallet balance.`
        );
      }
    } catch {
      setIsInsufficientBalance(true);
      setErrorMessage(
        isRtl
          ? 'تعذر شراء وتفعيل الباقة، يرجى التحقق من رصيدك في المحفظة.'
          : 'Could not purchase package. Please check your wallet balance.'
      );
    } finally {
      setIsPurchasing(false);
    }
  };

  const displayedPackages = activeTab === 'active' ? activePackages : allPackages;

  const getDurationLabel = (val: number, type: number) => {
    const unit =
      type === 4
        ? isRtl
          ? 'شهر'
          : 'month(s)'
        : type === 3
        ? isRtl
          ? 'أسبوع'
          : 'week(s)'
        : isRtl
        ? 'يوم'
        : 'day(s)';
    return `${val} ${unit}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-2xl bg-[#0D1610] border border-zinc-800 rounded-3xl shadow-2xl p-6 sm:p-7 text-white max-h-[90vh] overflow-y-auto custom-scrollbar">
        {/* رأس النافذة */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/30 text-[#34D399]">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {isRtl ? 'باقات المنتجات حسب القسم (باقاتي)' : 'My Category Product Packages'}
              </h2>
              <p className="text-xs text-zinc-400">
                {isRtl
                  ? 'تابع رصيد باقاتك الفعالة لكل قسم أو اشترِ باقة جديدة من المحفظة'
                  : 'Track your active category packages or purchase a new package'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* التبويبات */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2 bg-zinc-900/90 p-1 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('active')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'active'
                  ? 'bg-[#34D399] text-black shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {isRtl ? `الباقات الفعالة (${activePackages.length})` : `Active (${activePackages.length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#34D399] text-black shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {isRtl ? `كل باقاتي (${allPackages.length})` : `All Packages (${allPackages.length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('buy')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'buy'
                  ? 'bg-emerald-400 text-black shadow'
                  : 'text-[#34D399] hover:text-emerald-300'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>{isRtl ? '+ شراء باقة لقسم' : '+ Buy Package'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#34D399]' : ''}`} />
            <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>

        {errorMessage && (
          <div className="mb-5 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-red-300 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            {isInsufficientBalance && (
              <button
                type="button"
                onClick={openWalletModal}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>{isRtl ? 'شحن المحفظة' : 'Top-up Wallet'}</span>
              </button>
            )}
          </div>
        )}

        {/* محتوى التبويب */}
        {activeTab === 'buy' ? (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                {isRtl ? '1. اختر القسم المراد شراء باقة له:' : '1. Select Category:'}
              </label>
              <div className="relative">
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(Number(e.target.value))}
                  className={`w-full appearance-none ${
                    isRtl ? 'pl-10 pr-4' : 'pr-10 pl-4'
                  } py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none cursor-pointer`}
                >
                  <option value="" disabled>
                    {isRtl ? 'اختر القسم' : 'Select Category'}
                  </option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                    isRtl ? 'left-3.5' : 'right-3.5'
                  } w-4 h-4 text-zinc-400`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                {isRtl
                  ? '2. اختر باقة المنتجات (ProductPackage — الاسم، السعر، عدد المنتجات، والمدة):'
                  : '2. Select Product Package Plan:'}
              </label>
              {packagePlans.length === 0 ? (
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 text-center">
                  {isRtl ? 'لا توجد باقات أقسام متاحة حالياً' : 'No package plans available'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {packagePlans.map((plan) => {
                    const isSelected = selectedPlanId === plan.id;
                    return (
                      <div
                        key={plan.id}
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#34D399]/15 border-[#34D399] shadow-lg shadow-[#34D399]/10'
                            : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-sm font-bold text-white">
                              {plan.name || plan.featureName}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#34D399]/20 text-[#6EE7B7] text-[11px] font-bold">
                              {plan.quantity_Limit} {isRtl ? 'منتجات' : 'Products'}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-zinc-500" />
                            <span>
                              {isRtl ? 'المدة:' : 'Duration:'}{' '}
                              {plan.is_Lifetime
                                ? isRtl
                                  ? 'مفتوحة'
                                  : 'Lifetime'
                                : getDurationLabel(plan.duration_Value, plan.duration_Type)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-zinc-800 flex items-center justify-between">
                          <span className="text-sm font-black text-[#6EE7B7]">
                            {plan.price > 0
                              ? `${plan.price} ${isRtl ? 'د.ك' : 'KWD'}`
                              : isRtl
                              ? 'مجاناً'
                              : 'Free'}
                          </span>
                          {isSelected && (
                            <span className="text-xs text-[#34D399] font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isRtl ? 'محددة' : 'Selected'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={openWalletModal}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                <span>{isRtl ? 'المحفظة وشحن الرصيد' : 'Wallet & Top-up'}</span>
              </button>

              <button
                type="button"
                onClick={handlePurchasePackage}
                disabled={isPurchasing || !selectedCategoryId || !selectedPlanId}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#6EE7B7] text-black text-xs sm:text-sm font-bold hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {isPurchasing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isRtl ? 'جاري الشراء...' : 'Purchasing...'}</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4" />
                    <span>{isRtl ? 'شراء الباقة من المحفظة' : 'Purchase from Wallet'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="py-12 text-center text-xs text-zinc-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-[#34D399]" />
            <span>{isRtl ? 'جاري تحميل باقاتك...' : 'Loading your packages...'}</span>
          </div>
        ) : displayedPackages.length === 0 ? (
          <div className="p-8 rounded-2xl bg-zinc-900/50 border border-zinc-800 text-center space-y-3">
            <Layers className="w-10 h-10 text-zinc-600 mx-auto" />
            <div className="text-sm font-bold text-white">
              {activeTab === 'active'
                ? isRtl
                  ? 'لا توجد باقات أقسام فعالة حالياً'
                  : 'No active category packages'
                : isRtl
                ? 'لم تقم بشراء أي باقة منتجات بعد'
                : 'No product packages found'}
            </div>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              {isRtl
                ? 'يمكنك شراء باقة لأي قسم لنشر عدة منتجات فيه بسهولة، أو النشر كإعلان مفرد عند إضافة المنتج.'
                : 'You can purchase a package for any category to publish multiple products easily.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('buy')}
              className="px-5 py-2.5 rounded-xl bg-[#34D399] text-black text-xs font-bold hover:brightness-110 transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{isRtl ? 'اشترِ باقة لقسم الآن' : 'Buy a Category Package'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {displayedPackages.map((pkg, idx) => {
              const isPkgActive = pkg.isActive && pkg.remainingProducts > 0;
              return (
                <div
                  key={`${pkg.id}-${pkg.categoryId}-${idx}`}
                  className={`p-4 rounded-2xl border transition-all ${
                    isPkgActive
                      ? 'bg-zinc-900/80 border-[#34D399]/40'
                      : 'bg-zinc-900/30 border-zinc-800 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[11px] text-[#34D399] font-semibold block">
                        {pkg.planName || (isRtl ? 'باقة قسم المنتجات' : 'Category Package')}
                      </span>
                      <h4 className="text-sm font-bold text-white">{pkg.categoryName}</h4>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        isPkgActive
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {isPkgActive
                        ? isRtl
                          ? 'فعالة'
                          : 'Active'
                        : pkg.remainingProducts <= 0
                        ? isRtl
                          ? 'مستهلكة'
                          : 'Consumed'
                        : isRtl
                        ? 'منتهية'
                        : 'Expired'}
                    </span>
                  </div>

                  {/* إحصائيات الباقة: العدد الكلي، المستخدم، المتبقي */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-black/40 border border-zinc-800/80 text-center mb-3">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'العدد الكلي' : 'Total'}
                      </span>
                      <span className="text-xs font-bold text-white">{pkg.totalProducts}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'المستخدم' : 'Used'}
                      </span>
                      <span className="text-xs font-bold text-emerald-300">{pkg.usedProducts}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'المتبقي' : 'Remaining'}
                      </span>
                      <span className="text-xs font-black text-emerald-400">
                        {pkg.remainingProducts}
                      </span>
                    </div>
                  </div>

                  {pkg.endDate && (
                    <div className="text-[11px] text-zinc-400 flex items-center justify-between">
                      <span>{isRtl ? 'تاريخ الانتهاء:' : 'Expires:'}</span>
                      <span className="font-mono text-zinc-300">
                        {new Date(pkg.endDate).toLocaleDateString(isRtl ? 'ar-KW' : 'en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
