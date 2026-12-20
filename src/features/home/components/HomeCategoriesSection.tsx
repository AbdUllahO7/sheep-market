import React, { useCallback, useEffect, useState } from 'react';
import Link from '@/compat/Link';
import { ShoppingBag, Gavel, Tag, ArrowLeft, LogIn, RefreshCw } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useAuth } from '@/features/auth/context/AuthContext';
import { listingsService, formatCategoryIconUrl } from '@/features/listings/services/listingsService';
import type { ProductCategory } from '@/features/listings/types';

type TargetMode = 'products' | 'auctions';

const CATEGORIES_CACHE_KEY = 'home_categories_cache_v1';

const CategoryIconCircle: React.FC<{ icon?: string; name: string }> = ({ icon, name }) => {
  const [failed, setFailed] = useState(false);
  const src = formatCategoryIconUrl(icon);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <span
      className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full bg-[#EAF2EC] border-2 border-[#C5D9CC] shadow-sm flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-105 group-hover:border-[#34D399] group-hover:shadow-[0_0_0_3px_rgba(52,211,153,0.3)]"
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          className="w-12 h-12 sm:w-14 sm:h-14 object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <Tag className="w-10 h-10 sm:w-12 sm:h-12 text-black" strokeWidth={1.75} />
      )}
    </span>
  );
};

export const HomeCategoriesSection: React.FC = () => {
  const { isRtl } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [targetMode, setTargetMode] = useState<TargetMode>('products');
  const [categories, setCategories] = useState<ProductCategory[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(CATEGORIES_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isLoading, setIsLoading] = useState(true);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await listingsService.getCategories();
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setCategories(res.data);
        setRequiresAuth(false);
        try {
          localStorage.setItem(CATEGORIES_CACHE_KEY, JSON.stringify(res.data));
        } catch {
          // ignore storage quota errors
        }
      } else if (res.statusCode === 401) {
        setRequiresAuth(true);
      }
    } catch {
      // keep cached categories if any
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, isAuthenticated]);

  const basePath = targetMode === 'products' ? '/products' : '/auctions';

  return (
    <section
      id="home-categories"
      className="w-full max-w-[1620px] mx-auto px-4 sm:px-8 pb-14"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="bg-white border border-[#D3E2D8] rounded-[26px] p-5 sm:p-8 shadow-lg">
        {/* الرأس + تبويب التبديل بين المنتجات والمزادات */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-black">
              {isRtl ? 'تصفح حسب التصنيف' : 'Browse by Category'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 mt-1">
              {isRtl
                ? 'اختر الوجهة ثم اضغط على التصنيف للانتقال مباشرة مع تطبيق الفلتر'
                : 'Choose a destination then click a category to jump straight with the filter applied'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* تبويب المنتجات | المزادات */}
            <div
              role="tablist"
              aria-label={isRtl ? 'وجهة التصنيفات' : 'Categories target'}
              className="inline-flex items-center p-1 rounded-xl bg-[#EAF2EC] border border-[#D3E2D8]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={targetMode === 'products'}
                onClick={() => setTargetMode('products')}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  targetMode === 'products'
                    ? 'bg-[#34D399] text-black shadow-sm'
                    : 'text-zinc-700 hover:text-black'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isRtl ? 'المنتجات' : 'Products'}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={targetMode === 'auctions'}
                onClick={() => setTargetMode('auctions')}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  targetMode === 'auctions'
                    ? 'bg-[#34D399] text-black shadow-sm'
                    : 'text-zinc-700 hover:text-black'
                }`}
              >
                <Gavel className="w-4 h-4" />
                <span>{isRtl ? 'المزادات' : 'Auctions'}</span>
              </button>
            </div>

            <Link
              href={basePath}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-black hover:bg-[#EAF2EC] bg-[#F4F8F5] border border-[#D3E2D8] transition-colors"
            >
              <span>{isRtl ? 'عرض الكل' : 'View All'}</span>
              <ArrowLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
            </Link>
          </div>
        </div>

        {/* شبكة التصنيفات */}
        {isLoading && categories.length === 0 ? (
          <div className="flex overflow-x-auto sm:grid sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-5 pb-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="flex flex-col items-center gap-2.5 shrink-0 animate-pulse">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#EAF2EC]" />
                <div className="h-3.5 w-16 rounded bg-[#EAF2EC]" />
              </div>
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="flex overflow-x-auto sm:flex-wrap sm:justify-center gap-5 sm:gap-6 pb-2 custom-scrollbar">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`${basePath}?categoryId=${cat.id}`}
                className="group flex flex-col items-center gap-2.5 shrink-0 w-[92px] sm:w-[126px] cursor-pointer focus:outline-none"
              >
                <CategoryIconCircle icon={cat.icon} name={cat.name} />
                <span className="text-xs sm:text-sm font-bold text-center leading-tight text-black group-hover:text-emerald-700 transition-colors line-clamp-2">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-6 px-4 rounded-2xl bg-[#F4F8F5] border border-[#D3E2D8] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-start">
              <p className="text-sm font-bold text-black">
                {requiresAuth && !isAuthenticated
                  ? isRtl
                    ? 'سجّل الدخول لعرض التصنيفات المتاحة'
                    : 'Sign in to view available categories'
                  : isRtl
                  ? 'تعذر تحميل التصنيفات حالياً'
                  : 'Unable to load categories right now'}
              </p>
              <p className="text-xs text-zinc-600 mt-1">
                {isRtl
                  ? 'يمكنك تصفح المنتجات أو المزادات مباشرة من الأزرار التالية'
                  : 'You can browse products or auctions directly using the buttons'}
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {requiresAuth && !isAuthenticated ? (
                <Link
                  href="/auth/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#34D399] text-black hover:opacity-90 transition-opacity"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'تسجيل الدخول' : 'Sign In'}</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={loadCategories}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#EAF2EC] text-black hover:bg-[#D3E2D8] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              )}
              <Link
                href={basePath}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-[#D3E2D8] text-black hover:bg-[#EAF2EC] transition-colors"
              >
                <span>{targetMode === 'products' ? (isRtl ? 'تصفح المنتجات' : 'Browse Products') : (isRtl ? 'تصفح المزادات' : 'Browse Auctions')}</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
