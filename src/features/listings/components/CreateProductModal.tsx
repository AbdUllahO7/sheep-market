import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from "@/compat/Image";
import {
  X,
  Plus,
  Upload,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
  ShoppingCart,
  RefreshCw,
  Package,
  Wallet,
  Clock,
  Tag,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { listingsService } from '../services/listingsService';
import type {
  CategoryOpeningClosingItem,
  UserProductPackageItem,
  ProductBreed,
  CreateProductPayload,
} from '../types';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useToast } from '@/core/context/ToastContext';
import { useLanguage } from '@/i18n';
import type { FeaturePlan } from '@/features/auth/types';

interface CreateProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onOpenMyPackages?: () => void;
}

type PublishMode = 'package' | 'buy_package' | 'single_ad';

export const CreateProductModal: React.FC<CreateProductModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenMyPackages,
}) => {
  const { toast } = useToast();
  const { isRtl } = useLanguage();
  const { isAuthenticated, user } = useAuth();

  // العميل (Customer) لا يرى الباقات أبداً: إعلان مفرد فقط (الباقات للمتجر والإسطبل فقط)
  const isCustomerOnly = user?.role !== 'StoreOwner' && user?.role !== 'StableOwner';

  // 1. حقول المنتج الأساسية
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [breedId, setBreedId] = useState<number | ''>('');
  const [fixedPrice, setFixedPrice] = useState<number | ''>('');
  const [weight, setWeight] = useState<number | ''>('');
  const [age, setAge] = useState<number | ''>('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  // 2. البيانات المحملة من السيرفر
  const [allCategories, setAllCategories] = useState<CategoryOpeningClosingItem[]>([]);
  const [activePackagesMap, setActivePackagesMap] = useState<Record<number, UserProductPackageItem>>({});
  const activePackagesMapRef = useRef<Record<number, UserProductPackageItem>>({});
  const userChoseSingleAdRef = useRef<boolean>(false);
  const [breeds, setBreeds] = useState<ProductBreed[]>([]);
  const [categoryPackagePlans, setCategoryPackagePlans] = useState<FeaturePlan[]>([]); // featureType = 4 (ProductPackage)
  const [singleAdPlans, setSingleAdPlans] = useState<FeaturePlan[]>([]); // featureType = 2 (ProductAdvertisement)
  const [isLoadingPrerequisites, setIsLoadingPrerequisites] = useState(true);

  // 3. حالة باقة القسم المختار وطريقة النشر (مطابق لـ SheepMarket-Product-Packages.pdf)
  const [currentCategoryPackage, setCurrentCategoryPackage] = useState<UserProductPackageItem | null>(null);
  const [isCheckingCategoryPackage, setIsCheckingCategoryPackage] = useState(false);
  const [publishMode, setPublishMode] = useState<PublishMode>('package');
  const [selectedPackagePlanId, setSelectedPackagePlanId] = useState<number | null>(null); // لشراء باقة قسم (featureType = 4)
  const [selectedSingleAdPlanId, setSelectedSingleAdPlanId] = useState<number | null>(null); // لإعلان مفرد (featureType = 2)
  const [isPurchasingPackage, setIsPurchasingPackage] = useState(false);

  // 4. حالة الإرسال والأخطاء (403, 409, 407)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInsufficientBalance, setIsInsufficientBalance] = useState(false);

  const openWalletModal = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('horses:open_wallet'));
    }
  };

  // تحميل كافة الأقسام والباقات والسلالات والخطط
  const loadPrerequisites = useCallback(async (keepSelectedCatId?: number) => {
    setIsLoadingPrerequisites(true);
    try {
      const [openCatsRes, closedCatsRes, allCatsRes, activePkgsRes, breedsRes, pkgPlansRes, adPlansRes] =
        await Promise.all([
          isCustomerOnly
            ? Promise.resolve({ success: false, data: [] as CategoryOpeningClosingItem[] })
            : listingsService.getCategoriesOpeningClosing(true, { pageNumber: 1, pageSize: 100 }).catch(() => ({
                success: false,
                data: [] as CategoryOpeningClosingItem[],
              })),
          isCustomerOnly
            ? Promise.resolve({ success: false, data: [] as CategoryOpeningClosingItem[] })
            : listingsService.getCategoriesOpeningClosing(false, { pageNumber: 1, pageSize: 100 }).catch(() => ({
                success: false,
                data: [] as CategoryOpeningClosingItem[],
              })),
          listingsService.getCategories().catch(() => ({
            success: false,
            data: [],
          })),
          isCustomerOnly
            ? Promise.resolve({ success: false, data: [] as UserProductPackageItem[] })
            : listingsService.getMyActivePackages().catch(() => ({
                success: false,
                data: [] as UserProductPackageItem[],
              })),
          listingsService.getBreeds().catch(() => ({
            success: false,
            data: [] as ProductBreed[],
          })),
          isCustomerOnly
            ? Promise.resolve({ success: false, data: [] as FeaturePlan[] })
            : listingsService.getCategoryPackagesPlans().catch(() => ({
                success: false,
                data: [] as FeaturePlan[],
              })),
          listingsService.getProductFeaturePlans().catch(() => ({
            success: false,
            data: [] as FeaturePlan[],
          })),
        ]);

      // 1. بناء خريطة الباقات الفعالة حسب القسم
      const pkgMap: Record<number, UserProductPackageItem> = {};
      if (Array.isArray(activePkgsRes.data)) {
        activePkgsRes.data.forEach((p) => {
          const cId = Number(p.categoryId);
          if (cId && p.isActive && p.remainingProducts > 0) {
            pkgMap[cId] = p;
          }
        });
      }

      // دمج بيانات التصنيفات المفتوحة (HasActivePackage = true) في خريطة الباقات الفعالة
      if (Array.isArray(openCatsRes.data)) {
        openCatsRes.data.forEach((c) => {
          const cId = Number(c.id);
          if (cId && !pkgMap[cId]) {
            const rem = c.remainingProducts !== undefined ? Number(c.remainingProducts) : 1;
            const used = c.usedProducts || 0;
            const tot = c.totalProducts && c.totalProducts > 0 ? c.totalProducts : rem + used;
            pkgMap[cId] = {
              id: cId,
              categoryId: cId,
              categoryName: c.name,
              planId: c.planId,
              planName: c.planName,
              totalProducts: tot,
              usedProducts: used,
              remainingProducts: rem,
              endDate: c.packageEndDate,
              isActive: rem > 0,
              status: rem > 0 ? 'Active' : 'Consumed',
            };
          } else if (cId && pkgMap[cId]) {
            // ضمان عدم ظهور العدد الكلي 0 إذا كان المتبقي > 0
            const existing = pkgMap[cId];
            if (!existing.totalProducts || existing.totalProducts <= 0) {
              existing.totalProducts = existing.remainingProducts + (existing.usedProducts || 0);
            }
          }
        });
      }
      activePackagesMapRef.current = pkgMap;
      setActivePackagesMap(pkgMap);

      // 2. توحيد جميع الأقسام (المفتوحة والمغلقة والعامة)
      const catMap = new Map<number, CategoryOpeningClosingItem>();

      if (Array.isArray(openCatsRes.data)) {
        openCatsRes.data.forEach((c) => {
          const cId = Number(c.id);
          const pkg = pkgMap[cId];
          catMap.set(cId, {
            ...c,
            id: cId,
            hasActivePackage: true,
            remainingProducts: pkg?.remainingProducts ?? c.remainingProducts ?? 1,
            totalProducts: pkg?.totalProducts ?? c.totalProducts,
            usedProducts: pkg?.usedProducts ?? c.usedProducts,
            packageEndDate: pkg?.endDate ?? c.packageEndDate,
          });
        });
      }

      if (Array.isArray(closedCatsRes.data)) {
        closedCatsRes.data.forEach((c) => {
          const cId = Number(c.id);
          if (!catMap.has(cId)) {
            const pkg = pkgMap[cId];
            catMap.set(cId, {
              ...c,
              id: cId,
              hasActivePackage: Boolean(pkg && pkg.isActive && pkg.remainingProducts > 0),
              remainingProducts: pkg?.remainingProducts ?? 0,
            });
          }
        });
      }

      if (Array.isArray(allCatsRes.data)) {
        allCatsRes.data.forEach((c) => {
          const cId = Number(c.id);
          if (!catMap.has(cId)) {
            const pkg = pkgMap[cId];
            catMap.set(cId, {
              id: cId,
              name: c.name,
              hasActivePackage: Boolean(pkg && pkg.isActive && pkg.remainingProducts > 0),
              remainingProducts: pkg?.remainingProducts ?? 0,
            });
          }
        });
      }

      const unifiedCategories = Array.from(catMap.values()).sort((a, b) => {
        if (a.hasActivePackage && !b.hasActivePackage) return -1;
        if (!a.hasActivePackage && b.hasActivePackage) return 1;
        return 0;
      });
      setAllCategories(unifiedCategories);

      // تحديد القسم الافتراضي بدون إعادة تشغيل الدالة عند تغير categoryId
      if (keepSelectedCatId) {
        setCategoryId(keepSelectedCatId);
      } else {
        setCategoryId((prev) => (prev ? prev : unifiedCategories.length > 0 ? unifiedCategories[0].id : ''));
      }

      // 3. السلالات
      if (breedsRes.success && Array.isArray(breedsRes.data)) {
        const breedList = breedsRes.data;
        setBreeds(breedList);
        if (breedList.length > 0) {
          setBreedId((prev) => (prev ? prev : breedList[0].id));
        }
      }

      // 4. باقات الأقسام (ProductPackage - featureType = 4)
      if (pkgPlansRes.success && Array.isArray(pkgPlansRes.data)) {
        const activePkgPlans = pkgPlansRes.data.filter((p) => p.isActive);
        const list = activePkgPlans.length > 0 ? activePkgPlans : pkgPlansRes.data;
        setCategoryPackagePlans(list);
        if (list.length > 0) {
          setSelectedPackagePlanId((prev) => prev || list[0].id);
        }
      }

      // 5. باقات الإعلان المفرد (ProductAdvertisement - featureType = 2)
      if (adPlansRes.success && Array.isArray(adPlansRes.data)) {
        const activeAdPlans = adPlansRes.data.filter((p) => p.isActive);
        const list = activeAdPlans.length > 0 ? activeAdPlans : adPlansRes.data;
        setSingleAdPlans(list);
        if (list.length > 0) {
          setSelectedSingleAdPlanId((prev) => prev || list[0].id);
        }
      }
    } finally {
      setIsLoadingPrerequisites(false);
    }
  }, [isCustomerOnly]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setIsInsufficientBalance(false);
    userChoseSingleAdRef.current = isCustomerOnly;
    if (isCustomerOnly) {
      setPublishMode('single_ad');
    }
    loadPrerequisites();
  }, [isOpen, isCustomerOnly, loadPrerequisites]);

  // خطوة 4 من SheepMarket-Product-Packages.pdf:
  // لما يختار القسم بشاشة إضافة المنتج، نفحص تفاصيل الباقة الفعالة لهذا القسم مرة واحدة فقط لكل قسم
  const checkSelectedCategoryPackage = useCallback(
    async (selectedCatId: number) => {
      if (isCustomerOnly) {
        setCurrentCategoryPackage(null);
        setPublishMode('single_ad');
        return;
      }

      // فحص فوري من الخريطة المحلية أولاً لاستجابة لحظية
      const localPkg = activePackagesMapRef.current[selectedCatId];
      if (localPkg && localPkg.isActive && localPkg.remainingProducts > 0) {
        setCurrentCategoryPackage(localPkg);
        if (!userChoseSingleAdRef.current) {
          setPublishMode('package');
        }
      } else {
        setCurrentCategoryPackage(null);
        if (!userChoseSingleAdRef.current) {
          setPublishMode('buy_package');
        }
      }

      // تأكيد أحدث حالة للباقة من السيرفر
      setIsCheckingCategoryPackage(true);
      try {
        const res = await listingsService.getPackageDetails(selectedCatId);
        if (res.success && res.data && res.data.isActive && res.data.remainingProducts > 0) {
          const pkgData: UserProductPackageItem = {
            ...res.data,
            totalProducts:
              res.data.totalProducts && res.data.totalProducts > 0
                ? res.data.totalProducts
                : res.data.remainingProducts + (res.data.usedProducts || 0),
          };
          setCurrentCategoryPackage(pkgData);
          activePackagesMapRef.current = { ...activePackagesMapRef.current, [selectedCatId]: pkgData };
          setActivePackagesMap((prev) => ({ ...prev, [selectedCatId]: pkgData }));
          if (!userChoseSingleAdRef.current) {
            setPublishMode('package');
          }
        } else {
          setCurrentCategoryPackage(null);
          setPublishMode((prev) => (prev === 'single_ad' || userChoseSingleAdRef.current ? 'single_ad' : 'buy_package'));
        }
      } catch {
        // نبقي على النتيجة المحلية في حال تعذر الاتصال
      } finally {
        setIsCheckingCategoryPackage(false);
      }
    },
    [isCustomerOnly]
  );

  useEffect(() => {
    if (isOpen && categoryId) {
      checkSelectedCategoryPackage(Number(categoryId));
    }
  }, [isOpen, categoryId, checkSelectedCategoryPackage]);

  // شراء باقة للقسم المختار (POST /api/ProductPackages/PurchasePackage)
  const handlePurchasePackageForCategory = async () => {
    if (!categoryId || !selectedPackagePlanId) {
      setErrorMessage(
        isRtl ? 'يرجى اختيار القسم وخطة الباقة المطلوبة أولاً' : 'Please select a category and package plan'
      );
      return;
    }

    setIsPurchasingPackage(true);
    setErrorMessage(null);
    setIsInsufficientBalance(false);

    try {
      const targetCatId = Number(categoryId);
      const res = await listingsService.purchaseCategoryPackage(Number(selectedPackagePlanId), targetCatId);

      if (res.success) {
        const selectedCatName =
          allCategories.find((c) => Number(c.id) === targetCatId)?.name || `#${targetCatId}`;
        const chosenPlan = categoryPackagePlans.find((p) => p.id === selectedPackagePlanId);

        toast.success(
          isRtl
            ? `تم شراء وتفعيل باقة قسم (${selectedCatName}) بنجاح! يمكنك الآن نشر المنتج من الباقة مباشرة.`
            : `Package for (${selectedCatName}) activated! You can now publish from your package.`,
          isRtl ? 'تم تفعيل باقة القسم' : 'Category Package Activated'
        );

        // تحديث حالة الباقة الفعالة فوراً وتحويل الوضع إلى "نشر من الباقة" بدون Plan_Id
        const optimisticPkg: UserProductPackageItem = {
          id: targetCatId,
          categoryId: targetCatId,
          categoryName: selectedCatName,
          planId: chosenPlan?.id,
          planName: chosenPlan?.name || chosenPlan?.featureName,
          totalProducts: chosenPlan?.quantity_Limit || 1,
          usedProducts: 0,
          remainingProducts: chosenPlan?.quantity_Limit || 1,
          isActive: true,
          status: 'Active',
        };
        setCurrentCategoryPackage(optimisticPkg);
        setActivePackagesMap((prev) => ({ ...prev, [targetCatId]: optimisticPkg }));
        setPublishMode('package');

        await loadPrerequisites(targetCatId);
      } else {
        setIsInsufficientBalance(true);
        const rawMsg = res.message || '';
        const isTechnicalMsg =
          !rawMsg ||
          /failed to fetch|load failed|network|http error|status|500|فشل في الاتصال/i.test(rawMsg);

        setErrorMessage(
          isTechnicalMsg
            ? isRtl
              ? 'تعذر شراء وتفعيل الباقة لهذا القسم، يرجى التحقق من رصيدك في المحفظة.'
              : 'Could not purchase and activate the package. Please check your wallet balance.'
            : isRtl
            ? `${rawMsg} — يرجى التحقق من رصيدك في المحفظة.`
            : `${rawMsg} — Please check your wallet balance.`
        );
      }
    } catch {
      setIsInsufficientBalance(true);
      setErrorMessage(
        isRtl
          ? 'تعذر شراء وتفعيل الباقة لهذا القسم، يرجى التحقق من رصيدك في المحفظة.'
          : 'Could not purchase and activate the package. Please check your wallet balance.'
      );
    } finally {
      setIsPurchasingPackage(false);
    }
  };

  if (!isOpen) return null;

  // إدارة اختيار الصور (بحد أقصى 6 صور)
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const newFiles = Array.from(e.target.files);

    if (images.length + newFiles.length > 6) {
      toast.error(
        isRtl ? 'يمكنك رفع حتى 6 صور فقط لكل منتج.' : 'You can upload up to 6 images only.',
        isRtl ? 'الحد الأقصى للصور' : 'Image limit reached'
      );
      return;
    }

    setImages((prev) => [...prev, ...newFiles]);
    const newPreviews = newFiles.map((file) => URL.createObjectURL(file));
    setPreviews((prev) => [...prev, ...newPreviews]);
  };

  const handleRemoveImage = (index: number) => {
    URL.revokeObjectURL(previews[index]);
    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setFixedPrice('');
    setWeight('');
    setAge('');
    setAddress('');
    setImages([]);
    setPreviews([]);
    setErrorMessage(null);
    setIsInsufficientBalance(false);
    setUploadProgress(0);
  };

  const handleClose = () => {
    previews.forEach((url) => URL.revokeObjectURL(url));
    resetForm();
    onClose();
  };

  const getDurationLabel = (val: number, type: number) => {
    const unit =
      type === 4
        ? isRtl
          ? 'أشهر'
          : 'months'
        : type === 3
        ? isRtl
          ? 'أسابيع'
          : 'weeks'
        : isRtl
        ? 'أيام'
        : 'days';
    return `${val} ${unit}`;
  };

  // إرسال نموذج إضافة المنتج (مطابق تماماً لـ SheepMarket-Product-Packages.pdf)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsInsufficientBalance(false);

    if (!isAuthenticated) {
      toast.error(
        isRtl ? 'يرجى تسجيل الدخول أولاً' : 'Please login first',
        isRtl ? 'تسجيل الدخول مطلوب' : 'Login Required'
      );
      return;
    }

    if (!name.trim()) {
      setErrorMessage(isRtl ? 'يرجى كتابة اسم المنتج / الغنم' : 'Product name is required');
      return;
    }

    if (!categoryId) {
      setErrorMessage(isRtl ? 'يرجى اختيار القسم' : 'Please select a category');
      return;
    }

    if (!breedId) {
      setErrorMessage(isRtl ? 'يرجى اختيار السلالة' : 'Breed is required');
      return;
    }

    if (fixedPrice === '' || Number(fixedPrice) <= 0) {
      setErrorMessage(isRtl ? 'يرجى تحديد سعر بيع صحيح' : 'Valid fixed price is required');
      return;
    }

    if (weight === '' || Number(weight) <= 0) {
      setErrorMessage(isRtl ? 'يرجى تحديد وزن الغنم (كجم)' : 'Valid weight is required');
      return;
    }

    if (age === '' || Number(age) < 0) {
      setErrorMessage(isRtl ? 'يرجى تحديد عمر الغنم' : 'Valid age is required');
      return;
    }

    if (!address.trim()) {
      setErrorMessage(isRtl ? 'يرجى تحديد الموقع أو المدينة' : 'Address/Location is required');
      return;
    }

    // التحقق من طريقة النشر حسب حالة باقة القسم
    if (publishMode === 'buy_package') {
      setErrorMessage(
        isRtl
          ? 'يرجى الضغط على زر "شراء وتفعيل الباقة لهذا القسم" أولاً، أو التبديل إلى خيار "إعلان مفرد".'
          : 'Please purchase the category package first, or switch to "Single Ad".'
      );
      return;
    }

    if (publishMode === 'single_ad' && !selectedSingleAdPlanId) {
      setErrorMessage(
        isRtl ? 'يرجى اختيار خطة الإعلان المفرد (ProductAdvertisement)' : 'Please select a single ad plan'
      );
      return;
    }

    if (images.length === 0) {
      setErrorMessage(
        isRtl ? 'يرجى إرفاق صورة واحدة على الأقل للغنم / المنتج' : 'Please upload at least one image'
      );
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(0);

    // مطابق لـ SheepMarket-Product-Packages.pdf:
    // - في حال "نشر من الباقة (متبقي X)" (publishMode === 'package'): نرسل Products/Create بدون Plan_Id
    // - في حال "إعلان مفرد" (publishMode === 'single_ad'): نرسل Products/Create مع Plan_Id من نوع ProductAdvertisement
    const payload: CreateProductPayload = {
      name: name.trim(),
      description: description.trim(),
      plan_Id: publishMode === 'single_ad' ? Number(selectedSingleAdPlanId) : null,
      fixed_Price: Number(fixedPrice),
      category_Id: Number(categoryId),
      wight: Number(weight),
      age: Number(age),
      address: address.trim(),
      breed_Id: Number(breedId),
      images,
    };

    try {
      const res = await listingsService.createProduct(payload, (percent) => {
        setUploadProgress(percent);
      });

      if (res.success) {
        toast.success(
          publishMode === 'package'
            ? isRtl
              ? 'تم نشر منتجك بنجاح من رصيد باقة القسم الفعالة!'
              : 'Product published from your active category package!'
            : isRtl
            ? 'تم نشر منتجك كإعلان مفرد في السوق بنجاح!'
            : 'Product published as a single ad!',
          isRtl ? 'تم نشر المنتج بنجاح' : 'Product Published'
        );
        handleClose();
        if (onSuccess) onSuccess();
      } else {
        const code = res.statusCode;
        const rawMsg = res.message || '';
        const is403 = code === 403 || rawMsg.includes('لا توجد باقة');
        const is409 = code === 409 || rawMsg.includes('استهلكت') || rawMsg.includes('انتهت');

        if (is403 && !isCustomerOnly) {
          setCurrentCategoryPackage(null);
          if (categoryId) {
            setActivePackagesMap((prev) => {
              const copy = { ...prev };
              delete copy[Number(categoryId)];
              return copy;
            });
          }
          setPublishMode('buy_package');
        } else if (is409 && !isCustomerOnly) {
          setCurrentCategoryPackage(null);
          if (categoryId) {
            await loadPrerequisites(Number(categoryId));
            await checkSelectedCategoryPackage(Number(categoryId));
          }
          setPublishMode('buy_package');
        }

        setIsInsufficientBalance(true);
        setErrorMessage(
          isRtl
            ? 'تعذر إضافة المنتج، يرجى التحقق من رصيدك في المحفظة.'
            : 'Could not add product. Please check your wallet balance.'
        );
      }
    } catch {
      setIsInsufficientBalance(true);
      setErrorMessage(
        isRtl
          ? 'تعذر إضافة المنتج، يرجى التحقق من رصيدك في المحفظة.'
          : 'Could not add product. Please check your wallet balance.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActivePkgWithBalance = Boolean(
    !isCustomerOnly &&
      currentCategoryPackage &&
      currentCategoryPackage.isActive &&
      currentCategoryPackage.remainingProducts > 0
  );

  const selectedCategoryObj = allCategories.find((c) => Number(c.id) === Number(categoryId));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-2xl bg-[#0D1610] border border-zinc-800 rounded-3xl shadow-2xl p-6 sm:p-8 my-8 text-white max-h-[92vh] overflow-y-auto custom-scrollbar">
        {/* شريط الرأس */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800/80">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="p-1.5 rounded-xl bg-[#34D399]/10 text-[#34D399] border border-[#34D399]/20">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs uppercase font-semibold tracking-wider text-[#34D399]">
                {isRtl ? 'سوق الغنم والمنتجات' : 'Sheep & Livestock Market'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {isRtl ? 'إضافة غنم / منتج جديد' : 'Add New Horse / Product'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {!isCustomerOnly && onOpenMyPackages && (
              <button
                type="button"
                onClick={onOpenMyPackages}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[#34D399] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                <span>{isRtl ? 'باقاتي' : 'My Packages'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* رسالة الخطأ + زر شحن المحفظة عند الكود 407 */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-red-300 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
            {isInsufficientBalance && (
              <button
                type="button"
                onClick={openWalletModal}
                className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
              >
                <Wallet className="w-4 h-4" />
                <span>{isRtl ? 'شحن المحفظة' : 'Top-up Wallet'}</span>
              </button>
            )}
          </div>
        )}

        {/* النموذج الرئيسي */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. اختيار القسم (Category) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                {isRtl ? 'القسم (التصنيف) *' : 'Category *'}
              </label>
              {isCheckingCategoryPackage && (
                <span className="text-[11px] text-[#34D399] flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>{isRtl ? 'جاري فحص باقة القسم...' : 'Checking package...'}</span>
                </span>
              )}
            </div>

            {isLoadingPrerequisites ? (
              <div className="py-3 px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#34D399]" />
                <span>{isRtl ? 'جاري تحميل الأقسام وحالة الباقات...' : 'Loading categories...'}</span>
              </div>
            ) : (
              <div className="relative">
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setErrorMessage(null);
                    userChoseSingleAdRef.current = false;
                    setCategoryId(Number(e.target.value));
                  }}
                  className={`w-full appearance-none ${
                    isRtl ? 'pl-10 pr-4' : 'pr-10 pl-4'
                  } py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all cursor-pointer`}
                  required
                >
                  <option value="" disabled>
                    {isRtl ? 'اختر القسم' : 'Select Category'}
                  </option>
                  {allCategories.map((c) => {
                    const pkg = activePackagesMap[Number(c.id)];
                    const hasPkg = Boolean(pkg && pkg.isActive && pkg.remainingProducts > 0);
                    return (
                      <option key={c.id} value={c.id}>
                        {hasPkg
                          ? `✓ ${c.name} — (${isRtl ? `باقة فعالة: متبقي ${pkg.remainingProducts}` : `Active: ${pkg.remainingProducts} left`})`
                          : `${c.name}${!isCustomerOnly ? (isRtl ? ' — (بدون باقة فعالة)' : ' — (No active package)') : ''}`}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                    isRtl ? 'left-3.5' : 'right-3.5'
                  } w-4 h-4 text-zinc-400`}
                />
              </div>
            )}
          </div>

          {/* 2. خيارات النشر حسب حالة باقة القسم (مطابق للقسم 4 من SheepMarket-Product-Packages.pdf) */}
          {categoryId && !isLoadingPrerequisites && (
            <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-4">
              {hasActivePkgWithBalance && currentCategoryPackage ? (
                /* الحالة أ: في باقة فعالة فيها رصيد -> خيار "نشر من الباقة (متبقي X)" فقط -> Products/Create بدون Plan_Id */
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-white">
                          {isRtl
                            ? `نشر من الباقة (متبقي ${currentCategoryPackage.remainingProducts})`
                            : `Publish from Package (${currentCategoryPackage.remainingProducts} remaining)`}
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          {isRtl
                            ? `لديك باقة فعالة لقسم (${selectedCategoryObj?.name || currentCategoryPackage.categoryName}) — النشر يتم مباشرة من رصيد الباقة بدون رسوم إضافية.`
                            : 'Active package found for this category — publishing deducts from your package balance.'}
                        </p>
                      </div>
                    </div>

                    <span className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-black text-xs font-bold shrink-0 self-start sm:self-auto">
                      {isRtl
                        ? `نشر من الباقة (متبقي ${currentCategoryPackage.remainingProducts})`
                        : `From Package (${currentCategoryPackage.remainingProducts})`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-black/40 border border-emerald-500/20 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'العدد الكلي' : 'Total Limit'}
                      </span>
                      <span className="font-bold text-white">{currentCategoryPackage.totalProducts}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'المستخدم' : 'Used'}
                      </span>
                      <span className="font-bold text-emerald-300">{currentCategoryPackage.usedProducts}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">
                        {isRtl ? 'المتبقي في الباقة' : 'Remaining'}
                      </span>
                      <span className="font-black text-emerald-400">
                        {currentCategoryPackage.remainingProducts}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* الحالة ب: ما في باقة فعالة لهذا القسم -> خياران: "اشترِ باقة لهالقسم" أو "إعلان مفرد" (أو إعلان مفرد فقط للعميل) */
                <div className="space-y-3">
                  {!isCustomerOnly && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-[#34D399]" />
                          <span>
                            {isRtl
                              ? `لا توجد باقة فعالة لقسم (${selectedCategoryObj?.name || ''})`
                              : `No active package for (${selectedCategoryObj?.name || ''})`}
                          </span>
                        </h4>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {isRtl
                            ? 'اختر إما شراء باقة منتجات لهذا القسم أو نشر هذا المنتج كإعلان مفرد:'
                            : 'Choose either to buy a package for this category or publish as a single ad:'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 bg-black/60 p-1 rounded-xl border border-zinc-800 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            userChoseSingleAdRef.current = false;
                            setPublishMode('buy_package');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            publishMode === 'buy_package'
                              ? 'bg-[#34D399] text-black shadow'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'اشترِ باقة لهالقسم' : 'Buy Category Package'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            userChoseSingleAdRef.current = true;
                            setPublishMode('single_ad');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            publishMode === 'single_ad'
                              ? 'bg-[#34D399] text-black shadow'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'إعلان مفرد' : 'Single Ad'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* محتوى خيار 1: اشترِ باقة لهالقسم (FeaturePlanType.productPackage = 4) */}
                  {publishMode === 'buy_package' && !isCustomerOnly && (
                    <div className="space-y-3 animate-in fade-in duration-150">
                      <div className="text-xs font-semibold text-zinc-300">
                        {isRtl
                          ? `اختر باقة المنتجات لقسم (${selectedCategoryObj?.name || ''}) — الدفع من المحفظة:`
                          : 'Select a Product Package plan (paid from wallet):'}
                      </div>

                      {categoryPackagePlans.length === 0 ? (
                        <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-emerald-300">
                          {isRtl
                            ? 'لا توجد باقات أقسام متاحة حالياً، يمكنك التبديل إلى "إعلان مفرد".'
                            : 'No category package plans available. Switch to "Single Ad".'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {categoryPackagePlans.map((plan) => {
                            const isSelected = selectedPackagePlanId === plan.id;
                            return (
                              <div
                                key={plan.id}
                                onClick={() => setSelectedPackagePlanId(plan.id)}
                                className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                                  isSelected
                                    ? 'bg-[#34D399]/15 border-[#34D399] shadow-md'
                                    : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="text-xs font-bold text-white">
                                      {plan.name || plan.featureName}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-[#34D399]/20 text-[#6EE7B7] text-[10px] font-bold">
                                      {isRtl
                                        ? `${plan.quantity_Limit} منتجات`
                                        : `${plan.quantity_Limit} Products`}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-zinc-500" />
                                    <span>
                                      {plan.is_Lifetime
                                        ? isRtl
                                          ? 'مدة مفتوحة'
                                          : 'Lifetime'
                                        : getDurationLabel(plan.duration_Value, plan.duration_Type)}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex items-center justify-between">
                                  <span className="text-xs font-black text-[#6EE7B7]">
                                    {plan.price > 0
                                      ? `${plan.price} ${isRtl ? 'د.ك' : 'KWD'}`
                                      : isRtl
                                      ? 'مجاناً'
                                      : 'Free'}
                                  </span>
                                  {isSelected && (
                                    <span className="text-[10px] text-[#34D399] font-bold flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3" />
                                      {isRtl ? 'محددة' : 'Selected'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={openWalletModal}
                          className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'شحن المحفظة' : 'Top-up Wallet'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePurchasePackageForCategory}
                          disabled={isPurchasingPackage || !selectedPackagePlanId}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 hover:brightness-110 text-black text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                        >
                          {isPurchasingPackage ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>{isRtl ? 'جاري شراء الباقة...' : 'Purchasing...'}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>
                                {isRtl ? 'شراء وتفعيل الباقة لهذا القسم' : 'Buy & Activate Package'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* محتوى خيار 2: إعلان مفرد (ProductAdvertisement - featureType = 2) مع Plan_Id */}
              {publishMode === 'single_ad' && (
                <div className="space-y-2.5 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-300">
                      {isRtl
                        ? 'اختر خطة الإعلان المفرد (ProductAdvertisement):'
                        : 'Select Single Product Ad Plan:'}
                    </span>
                    <button
                      type="button"
                      onClick={openWalletModal}
                      className="text-[11px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Wallet className="w-3 h-3" />
                      <span>{isRtl ? 'شحن المحفظة' : 'Top-up Wallet'}</span>
                    </button>
                  </div>

                  {singleAdPlans.length === 0 ? (
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-emerald-400">
                      {isRtl ? 'لا توجد خطط إعلان مفرد متاحة حالياً.' : 'No single ad plans available.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {singleAdPlans.map((p) => {
                        const isSelected = selectedSingleAdPlanId === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => setSelectedSingleAdPlanId(p.id)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                              isSelected
                                ? 'bg-[#34D399]/15 border-[#34D399] shadow-md'
                                : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold text-white truncate mb-1">
                                {p.name || p.featureName}
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                {getDurationLabel(p.duration_Value, p.duration_Type)}
                              </div>
                            </div>
                            <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex items-center justify-between">
                              <span className="text-xs font-bold text-[#6EE7B7]">
                                {p.price > 0
                                  ? `${p.price} ${isRtl ? 'د.ك' : 'KWD'}`
                                  : isRtl
                                  ? 'مجاناً'
                                  : 'Free'}
                              </span>
                              {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. اسم الغنم / المنتج */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isRtl ? 'اسم الغنم / المنتج *' : 'Horse / Product Name *'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isRtl ? 'مثال: الغنم العربية الأصيلة كحيلة' : 'e.g. Pure Arabian Mare'}
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] focus:ring-1 focus:ring-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600"
              required
            />
          </div>

          {/* 4. السلالة */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isRtl ? 'السلالة *' : 'Breed *'}
            </label>
            <div className="relative">
              <select
                value={breedId}
                onChange={(e) => setBreedId(Number(e.target.value))}
                className={`w-full appearance-none ${
                  isRtl ? 'pl-10 pr-4' : 'pr-10 pl-4'
                } py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all cursor-pointer`}
                required
              >
                <option value="" disabled>
                  {isRtl ? 'اختر السلالة' : 'Select Breed'}
                </option>
                {breeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name === 'string' ? (isRtl ? 'عربي أصيل' : 'Pure Arabian') : b.name}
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

          {/* 5. السعر، الوزن، العمر */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                {isRtl ? 'السعر الثابت *' : 'Fixed Price *'}
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={fixedPrice}
                onChange={(e) => setFixedPrice(e.target.value ? Number(e.target.value) : '')}
                placeholder="2500"
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                {isRtl ? 'الوزن (كجم) *' : 'Weight (kg) *'}
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={weight}
                onChange={(e) => setWeight(e.target.value ? Number(e.target.value) : '')}
                placeholder="420"
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                {isRtl ? 'العمر (سنوات) *' : 'Age (years) *'}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={age}
                onChange={(e) => setAge(e.target.value ? Number(e.target.value) : '')}
                placeholder="4"
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600"
                required
              />
            </div>
          </div>

          {/* 6. الموقع / المدينة */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isRtl ? 'الموقع / المدينة *' : 'Address / City *'}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={isRtl ? 'مثال: الكويت' : 'e.g. Kuwait City'}
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600"
              required
            />
          </div>

          {/* 7. الوصف والتفاصيل */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              {isRtl ? 'الوصف والتفاصيل *' : 'Description & Details *'}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isRtl
                  ? 'اكتب تفاصيل كاملة عن الغنم، النسب، السجلات، الصحة، وغيرها...'
                  : 'Provide comprehensive details about pedigree, health, and achievements...'
              }
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-[#34D399] text-white text-sm outline-none transition-all placeholder:text-zinc-600 resize-none"
              required
            />
          </div>

          {/* 8. رفع الصور (حتى 6 صور) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                {isRtl ? 'صور الغنم / المنتج (حتى 6 صور) *' : 'Product Images (up to 6) *'}
              </label>
              <span className="text-[11px] text-zinc-500">{images.length} / 6</span>
            </div>

            {previews.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                {previews.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900 group"
                  >
                    <Image src={src} alt={`Preview ${idx + 1}`} fill className="object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] text-[#34D399] font-medium">
                        {isRtl ? 'الرئيسية' : 'Cover'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {images.length < 6 && (
              <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-zinc-800 hover:border-[#34D399]/50 bg-zinc-900/40 hover:bg-zinc-900/70 transition-all cursor-pointer">
                <Upload className="w-6 h-6 text-[#34D399] mb-1.5" />
                <span className="text-xs font-semibold text-white">
                  {isRtl ? 'انقر لاختيار صور الغنم' : 'Click to select images'}
                </span>
                <span className="text-[11px] text-zinc-500 mt-0.5">
                  PNG, JPG, WEBP {isRtl ? 'حتى 10MB للصورة' : 'up to 10MB'}
                </span>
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

          {/* شريط تقدم الرفع */}
          {isSubmitting && uploadProgress > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>{isRtl ? 'جاري رفع البيانات والصور...' : 'Uploading...'}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-[#34D399] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* أزرار الإجراءات */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-zinc-800 text-zinc-300 hover:bg-zinc-900 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !categoryId || publishMode === 'buy_package'}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#6EE7B7] text-black text-sm font-bold hover:brightness-110 transition-all shadow-lg shadow-[#34D399]/15 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>{isRtl ? 'جاري النشر...' : 'Publishing...'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>
                    {publishMode === 'package' && currentCategoryPackage
                      ? isRtl
                        ? `نشر من الباقة (متبقي ${currentCategoryPackage.remainingProducts})`
                        : `Publish from Package (${currentCategoryPackage.remainingProducts})`
                      : isRtl
                      ? 'نشر كإعلان مفرد الآن'
                      : 'Publish Single Ad'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
