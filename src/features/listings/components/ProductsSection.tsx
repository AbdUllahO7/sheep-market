import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Search,
  Filter,
  Layers,
  Store,
  UserCheck,
  RefreshCw,
  ShoppingBag,
  Tag,
  ArrowUpDown,
  Lock,
  Package,
  Globe,
} from 'lucide-react';
import { listingsService } from '../services/listingsService';
import type { ProductItem, ProductCategory, ProductBreed } from '../types';
import { ProductCard } from './ProductCard';
import { CreateProductModal } from './CreateProductModal';
import { EditProductModal } from './EditProductModal';
import { ProductDetailsModal } from './ProductDetailsModal';
import { MyPackagesModal } from './MyPackagesModal';
import { RandomAdBanner } from '@/features/ads';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useCountry, getCountryFlagEmoji } from '@/core/context/CountryContext';
import { useLanguage } from '@/i18n';
import { useRouter, useSearchParams } from '@/compat/navigation';

interface ProductsSectionProps {
  showTitle?: boolean;
  className?: string;
}

export const ProductsSection: React.FC<ProductsSectionProps> = ({
  showTitle = true,
  className = '',
}) => {
  const { isRtl, locale } = useLanguage();
  const { isAuthenticated, user, hasActiveSubscription, openSubscriptionModal } = useAuth();
  const { countries, activeCountryId, browsingCountryId, setBrowsingCountryId, getCountryById } = useCountry();
  const searchParams = useSearchParams();
  const router = useRouter();
  const categoryIdParam = searchParams.get('categoryId');
  const parsedCategoryId =
    categoryIdParam && !Number.isNaN(Number(categoryIdParam)) ? Number(categoryIdParam) : null;
  // المتجر والإسطبل فقط يملكون باقات الأقسام (باقاتي)
  const canUsePackages = Boolean(
    isAuthenticated && (user?.role === 'StoreOwner' || user?.role === 'StableOwner')
  );
  // العميل (Customer) والمتجر والإسطبل يمكنهم نشر منتج (العميل ينشر كإعلان مفرد فقط بدون باقات)
  const canPublishProduct = Boolean(isAuthenticated);

  // Products State
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Categories & Breeds
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(parsedCategoryId);

  useEffect(() => {
    setSelectedCategoryId(parsedCategoryId);
  }, [parsedCategoryId]);

  const handleCategorySelect = (categoryId: number | null) => {
    setSelectedCategoryId(categoryId);
    const nextParams = new URLSearchParams(searchParams.toString());
    if (categoryId !== null) {
      nextParams.set('categoryId', String(categoryId));
    } else {
      nextParams.delete('categoryId');
    }
    const query = nextParams.toString();
    router.replace(query ? `/products?${query}` : '/products');
  };
  const [selectedOwnerType, setSelectedOwnerType] = useState<number | null>(null); // null=الكل, 1=أفراد, 2=متاجر وإسطبلات
  const [showOnlyMine, setShowOnlyMine] = useState(false);

  // Modals State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isMyPackagesModalOpen, setIsMyPackagesModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<ProductItem | null>(null);

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounce Search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 400);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

  // جلب التصنيفات
  useEffect(() => {
    listingsService.getCategories().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setCategories(res.data);
      }
    }).catch(() => {});
  }, []);

  // جلب المنتجات
  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const filterParams = {
        Search: debouncedSearch || undefined,
        Category_Id: selectedCategoryId !== null ? selectedCategoryId : undefined,
        OwnerType: selectedOwnerType !== null ? selectedOwnerType : undefined,
        countryId: showOnlyMine ? undefined : browsingCountryId,
      };

      let res;
      if (showOnlyMine && isAuthenticated) {
        res = await listingsService.getMyProducts(filterParams);
      } else {
        res = await listingsService.getProducts(filterParams);
      }

      if (res.success && res.data) {
        setProducts(res.data.items || []);
      } else {
        setProducts([]);
      }
    } catch {
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, selectedCategoryId, selectedOwnerType, showOnlyMine, isAuthenticated, browsingCountryId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleOpenDetails = (product: ProductItem) => {
    setSelectedProduct(product);
    setIsDetailsModalOpen(true);
  };

  const handleOpenEdit = (product: ProductItem) => {
    setProductToEdit(product);
    setIsEditModalOpen(true);
  };

  const handleCreateClick = () => {
    if (!isAuthenticated) {
      alert(isRtl ? 'يرجى تسجيل الدخول أولاً' : 'Please login first');
      return;
    }
    setIsCreateModalOpen(true);
  };

  return (
    <section
      id="products"
      className={`relative py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full ${className}`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* بانر الإعلان الترويجي العشوائي (GET /api/Ads/GetRandomAd) */}
      <div className="mb-8">
        <RandomAdBanner />
      </div>

      {/* 1. رأس الصفحة والعنوان */}
      {showTitle && (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#34D399]/10 border border-[#34D399]/30 text-black text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isRtl ? 'سوق الغنم والمنتجات المعتمد' : 'Verified Sheep & Livestock Market'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-black tracking-tight">
              {isRtl ? 'سوق الغنم والمنتجات' : 'Sheep & Livestock Market'}
            </h1>
            <p className="text-sm sm:text-base text-black mt-2 max-w-2xl leading-relaxed">
              {isRtl
                ? 'استعرض واشترِ أرقى سلالات الخيول العربية الأصيلة والمعدات من أشهر المرابط والمتاجر المعتمدة أو أضف غنمك للبيع مباشرة.'
                : 'Browse and buy noble horses and equipment from verified studs and stores, or list your own horse.'}
            </p>
          </div>

          {/* أزرار باقاتي (للمتجر والإسطبل فقط) وإضافة غنم / منتج جديد (للمتجر والإسطبل والعميل) */}
          {canPublishProduct && (
            <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
              {canUsePackages && (
                <button
                  type="button"
                  onClick={() => setIsMyPackagesModalOpen(true)}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white hover:bg-[#D3E2D8] border border-[#34D399]/40 text-black font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  <span>{isRtl ? 'باقاتي' : 'My Packages'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCreateClick}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-[#FACC15] to-[#FDE047] text-black font-bold text-sm hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-[#34D399]/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
                <span>{isRtl ? 'إضافة غنم / منتج جديد' : 'Add New Product'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. شريط البحث والفلترة */}
      {!showOnlyMine && browsingCountryId !== activeCountryId && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isRtl
                ? `أنت تتصفح إعلانات ${getCountryById(browsingCountryId)?.nameAr || ''}`
                : `You are browsing listings in ${getCountryById(browsingCountryId)?.nameEn || ''}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBrowsingCountryId(activeCountryId)}
            className="text-xs font-bold text-amber-700 hover:underline cursor-pointer shrink-0"
          >
            {isRtl ? 'العودة لدولتي' : 'Back to my country'}
          </button>
        </div>
      )}

      <div className="bg-white border border-[#D3E2D8] rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* فلتر الدولة */}
          {!showOnlyMine && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 border border-[#D3E2D8] shrink-0">
              <span className="text-base leading-none">
                {getCountryFlagEmoji(getCountryById(browsingCountryId)?.isoCode)}
              </span>
              <select
                value={browsingCountryId}
                onChange={(e) => setBrowsingCountryId(Number(e.target.value))}
                className="bg-transparent text-xs sm:text-sm font-semibold text-black focus:outline-none cursor-pointer"
                aria-label={isRtl ? 'اختر الدولة' : 'Select country'}
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white text-black">
                    {isRtl ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* حقل البحث */}
          <div className="relative flex-1">
            <Search className={`absolute top-1/2 -translate-y-1/2 ${isRtl ? 'right-3.5' : 'left-3.5'} w-4 h-4 text-black`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isRtl ? 'ابحث بالاسم، السلالة، الموقع...' : 'Search by name, breed, location...'}
              className={`w-full ${isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2.5 rounded-xl bg-white/95 border border-[#D3E2D8] focus:border-[#34D399] text-black text-sm outline-none transition-all placeholder:text-black/55`}
            />
          </div>

          {/* تصفية حسب نوع المالك */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedOwnerType(null)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedOwnerType === null
                  ? 'bg-[#FACC15] text-black'
                  : 'bg-white border border-[#D3E2D8] text-black hover:text-black'
              }`}
            >
              {isRtl ? 'جميع المعروض' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedOwnerType(2)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                selectedOwnerType === 2
                  ? 'bg-[#FACC15] text-black'
                  : 'bg-white border border-[#D3E2D8] text-black hover:text-black'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{isRtl ? 'متاجر وإسطبلات' : 'Stores & Studs'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedOwnerType(1)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                selectedOwnerType === 1
                  ? 'bg-[#FACC15] text-black'
                  : 'bg-white border border-[#D3E2D8] text-black hover:text-black'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{isRtl ? 'أفراد' : 'Individuals'}</span>
            </button>

            {/* زر فلترة منتجاتي للبائعين المسجلين */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setShowOnlyMine(!showOnlyMine)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  showOnlyMine
                    ? 'bg-[#FACC15] text-black font-bold'
                    : 'bg-white border border-[#D3E2D8] text-black hover:text-black'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{isRtl ? 'منتجاتي فقط' : 'My Products'}</span>
              </button>
            )}
          </div>
        </div>

        {/* تصنيفات الغنم والمنتجات (Pills) */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar pt-1">
            <button
              type="button"
              onClick={() => handleCategorySelect(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                selectedCategoryId === null
                  ? 'bg-[#EAF2EC] text-black border border-[#34D399]/40'
                  : 'text-black hover:text-black hover:bg-white'
              }`}
            >
              {isRtl ? 'كل التصنيفات' : 'All Categories'}
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCategorySelect(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  selectedCategoryId === c.id
                    ? 'bg-[#EAF2EC] text-black border border-[#34D399]/40'
                    : 'text-black hover:text-black hover:bg-white'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. شبكة عرض المنتجات */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-zinc-800/60 overflow-hidden animate-pulse h-80"
            >
              <div className="w-full h-48 bg-white" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-[#EAF2EC] rounded w-3/4" />
                <div className="h-3 bg-[#EAF2EC] rounded w-1/2" />
                <div className="h-4 bg-[#EAF2EC] rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-20 text-center bg-white border border-zinc-800/60 rounded-3xl p-8 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-white border border-[#D3E2D8] flex items-center justify-center mx-auto mb-4 text-black">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-black mb-2">
            {isRtl ? 'لا توجد منتجات مطابقة حالياً' : 'No products found'}
          </h3>
          <p className="text-xs sm:text-sm text-black mb-6 leading-relaxed">
            {isRtl
              ? 'لم يتم العثور على خيول أو منتجات تطابق معايير البحث الحالية. يمكنك إضافة غنم جديد للبيع الآن.'
              : 'No products matched your criteria. You can list a horse for sale now.'}
          </p>
          {canPublishProduct && (
            <button
              type="button"
              onClick={handleCreateClick}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#FDE047] text-black font-bold text-xs hover:brightness-110 transition-all inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{isRtl ? 'إضافة غنم / منتج للبيع' : 'List Product For Sale'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => {
            const currentUserId = user?.id || (user as any)?.userId;
            const ownerId = product.owner_Id || product.userId;
            const isOwner = Boolean(currentUserId && ownerId && String(currentUserId) === String(ownerId));
            return (
              <ProductCard
                key={product.id}
                product={product}
                isOwner={isOwner}
                onViewDetails={handleOpenDetails}
                onEdit={handleOpenEdit}
                onDelete={handleOpenDetails}
              />
            );
          })}
        </div>
      )}

      {/* 4. النوافذ المنبثقة (Modals) */}
      <CreateProductModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={loadProducts}
        onOpenMyPackages={() => {
          setIsCreateModalOpen(false);
          setIsMyPackagesModalOpen(true);
        }}
      />

      <MyPackagesModal
        isOpen={isMyPackagesModalOpen}
        onClose={() => setIsMyPackagesModalOpen(false)}
      />

      <EditProductModal
        isOpen={isEditModalOpen}
        product={productToEdit}
        onClose={() => {
          setIsEditModalOpen(false);
          setProductToEdit(null);
        }}
        onSuccess={loadProducts}
      />

      <ProductDetailsModal
        isOpen={isDetailsModalOpen}
        product={selectedProduct}
        isOwner={Boolean(
          (user?.id || (user as any)?.userId) &&
          (selectedProduct?.owner_Id || selectedProduct?.userId) &&
          String(user?.id || (user as any)?.userId) === String(selectedProduct?.owner_Id || selectedProduct?.userId)
        )}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedProduct(null);
        }}
        onEdit={(p) => {
          setIsDetailsModalOpen(false);
          handleOpenEdit(p);
        }}
        onDeleted={loadProducts}
      />
    </section>
  );
};
