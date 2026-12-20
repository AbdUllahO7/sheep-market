import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "@/compat/navigation";
import { Search, Plus, Gavel, RefreshCw, X, Sparkles, Globe } from "lucide-react";
import { TopBar } from "@/features/home/components/TopBar";
import { Navbar } from "@/features/home/components/Navbar";
import { Footer } from "@/features/home/components/Footer";
import { SectionDivider } from "@/features/home/components/SectionDivider";
import { AuctionCard } from "@/features/auctions/components/AuctionCard";
import { AuctionCardSkeleton } from "@/features/auctions/components/AuctionCardSkeleton";
import { BidModal } from "@/features/auctions/components/BidModal";
import { CreateAuctionModal } from "@/features/auctions/components/CreateAuctionModal";
import { RandomAdBanner } from "@/features/ads";
import { BackToTop } from "@/core/components/BackToTop";
import { auctionsService } from "@/features/auctions/services/auctionsService";
import { listingsService } from "@/features/listings/services/listingsService";
import type { ProductCategory } from "@/features/listings/types";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useCountry, getCountryFlagEmoji } from "@/core/context/CountryContext";
import { useToast } from "@/core/context/ToastContext";
import { useLanguage } from "@/i18n";
import type { AuctionItem } from "@/features/auctions/types";

function normalizeArabicText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F]/g, "")
    .trim();
}

function matchesCategoryFrontend(auction: AuctionItem, categoryName: string): boolean {
  const haystack = normalizeArabicText(`${auction.title || ""} ${auction.description || ""}`);
  const normalizedCat = normalizeArabicText(categoryName);
  if (!normalizedCat) return true;
  if (haystack.includes(normalizedCat)) return true;

  const tokens = normalizedCat
    .split(/\s+/)
    .map((w) => (w.startsWith("ال") && w.length > 3 ? w.slice(2) : w))
    .filter((w) => w.length >= 2);

  return tokens.some((token) => haystack.includes(token));
}

/**
 * 3.4 تصفّح المزادات
 * - فلترة المشتري: Search مع تأخير 500ms, Status (null=الكل, 2=نشط, 3=منتهي) + فلترة التصنيف من الواجهة
 * - زر إنشاء مزاد يظهر لأصحاب المتاجر والإسطبلات فقط (StoreOwner / StableOwner)
 */
export default function AuctionsPage() {
  const { user, isAuthenticated, hasActiveSubscription, openSubscriptionModal } = useAuth();
  const { countries, activeCountryId, browsingCountryId, setBrowsingCountryId, getCountryById } = useCountry();
  const { t, isRtl, locale } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryIdParam = searchParams.get("categoryId");
  const parsedCategoryId =
    categoryIdParam && !Number.isNaN(Number(categoryIdParam)) ? Number(categoryIdParam) : null;

  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [allAuctions, setAllAuctions] = useState<AuctionItem[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(parsedCategoryId);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<number | null>(null); // null=الكل, 2=نشط, 3=منتهي
  const [activeBidAuction, setActiveBidAuction] = useState<AuctionItem | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isSellerRole = user?.role === "StoreOwner" || user?.role === "StableOwner";

  const handleCreateAuctionClick = () => {
    if (!isAuthenticated) {
      toast.error(
        locale === 'ar' ? 'يرجى تسجيل الدخول أولاً لإضافة مزاد' : 'Please log in to create an auction',
        locale === 'ar' ? 'تسجيل الدخول مطلوب' : 'Login Required'
      );
      router.push('/auth/login');
      return;
    }
    if (!hasActiveSubscription) {
      toast.error(
        locale === 'ar'
          ? 'يجب أن يكون لديك اشتراك باقة فعال لتتمكن من إنشاء مزاد'
          : 'You must have an active subscription plan to create an auction',
        locale === 'ar' ? 'اشتراك باقة مطلوب' : 'Subscription Required'
      );
      openSubscriptionModal();
      return;
    }
    setIsCreateModalOpen(true);
  };

  useEffect(() => {
    setSelectedCategoryId(parsedCategoryId);
  }, [parsedCategoryId]);

  useEffect(() => {
    listingsService
      .getCategories()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleCategorySelect = (categoryId: number | null) => {
    setSelectedCategoryId(categoryId);
    const nextParams = new URLSearchParams(searchParams.toString());
    if (categoryId !== null) {
      nextParams.set("categoryId", String(categoryId));
    } else {
      nextParams.delete("categoryId");
    }
    const query = nextParams.toString();
    router.replace(query ? `/auctions?${query}` : "/auctions");
  };

  // Debounce البحث لمدة 500ms حسب التوثيق
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

  const handleStatusChange = (newStatus: number | null) => {
    setStatusFilter(newStatus);
    // تصفية فورية من الذاكرة لتجنب الوميض وظهور "لا توجد نتائج" مؤقتاً
    if (allAuctions.length > 0 && !debouncedSearch.trim()) {
      if (newStatus === null) {
        setAuctions(allAuctions);
      } else if (newStatus === 2) {
        setAuctions(allAuctions.filter((a) => Number(a.status) === 2));
      } else if (newStatus === 3 || newStatus === 4) {
        setAuctions(allAuctions.filter((a) => Number(a.status) === 3 || Number(a.status) === 4));
      }
    }
  };

  const fetchAuctions = () => {
    setIsLoading(true);
    auctionsService.getAuctions({
      PageNumber: 1,
      PageSize: 40,
      Search: debouncedSearch.trim() || undefined,
      Status: statusFilter,
      countryId: browsingCountryId,
    })
      .then((res) => {
        if (res.success && res.data) {
          setAuctions(res.data);
          if (statusFilter === null && !debouncedSearch.trim()) {
            setAllAuctions(res.data);
          }
        }
      })
      .catch((err) => console.warn("Error fetching auctions:", err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchAuctions();
  }, [debouncedSearch, statusFilter, browsingCountryId]);

  const handleBidSuccess = (newBid: number) => {
    if (!activeBidAuction) return;
    setAuctions((prev) =>
      prev.map((auc) =>
        auc.id === activeBidAuction.id
          ? {
              ...auc,
              currentPrice: newBid,
              currentBid: newBid,
              bidsCount: auc.bidsCount + 1,
            }
          : auc
      )
    );
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setStatusFilter(null);
    handleCategorySelect(null);
    if (allAuctions.length > 0) {
      setAuctions(allAuctions);
    }
  };

  const selectedCategory = useMemo(
    () => categories.find((c) => Number(c.id) === Number(selectedCategoryId)) || null,
    [categories, selectedCategoryId]
  );

  const displayedAuctions = useMemo(() => {
    if (selectedCategoryId === null || !selectedCategory) return auctions;
    return auctions.filter((auc) => matchesCategoryFrontend(auc, selectedCategory.name));
  }, [auctions, selectedCategoryId, selectedCategory]);

  const hasActiveFilters =
    debouncedSearch.trim().length > 0 || statusFilter !== null || selectedCategoryId !== null;

  // إحصائيات التبويبات الديناميكية
  const totalAllCount = allAuctions.length;
  const totalActiveCount = allAuctions.filter((a) => Number(a.status) === 2).length;
  const totalEndedCount = allAuctions.filter((a) => Number(a.status) === 3 || Number(a.status) === 4).length;

  return (
    <div className="min-h-screen bg-[#F4F8F5] text-black flex flex-col overflow-x-hidden selection:bg-[#D3E2D8] selection:text-black" dir={isRtl ? "rtl" : "ltr"}>
      {/* 1. الشريط العلوي وشريط التنقل الزجاجي المثبت */}
      <TopBar />
      <div className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/90 border-b border-[#D3E2D8] transition-colors duration-300 shadow-[0_4px_30px_rgba(30,44,34,0.12)]">
        <div className="max-w-[1620px] mx-auto px-4 sm:px-8 py-3">
          <Navbar />
        </div>
      </div>

      {/* 2. رأس صفحة المزادات بتأثيرات الإضاءة الفخمة */}
      <div className="relative py-16 lg:py-24 px-4 sm:px-8 bg-gradient-to-b from-[#E1EBE4] via-[#ECF3EE] to-[#F4F8F5] border-b border-[#D3E2D8] overflow-hidden">
        {/* توهج إشعاعي خلفي ناعم */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-emerald-500/5 blur-[120px] pointer-events-none rounded-full" />

        <div className="relative max-w-[1620px] mx-auto flex flex-col items-center text-center gap-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold bg-[#E1EBE4] text-black border border-[#D3E2D8] shadow-lg backdrop-blur-md">
            <Gavel className="w-4 h-4 text-black" />
            <span>{t.auctionsPage.officialBadge}</span>
            <Sparkles className="w-3.5 h-3.5 text-black" />
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-black tracking-tight">
            {t.auctionsPage.title}
          </h1>

          <SectionDivider />

          <p className="text-sm sm:text-base text-black max-w-2xl mt-1 leading-relaxed">
            {t.auctionsPage.subtitle}
          </p>

          {/* شريط البحث وزر إضافة مزاد */}
          <div className="w-full max-w-2xl mt-6 flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.auctionsPage.searchPlaceholder}
                className="w-full px-10 py-3.5 rounded-2xl bg-[#EAF2EC] border border-[#B8CEC0] text-black text-sm placeholder:text-black/55 focus:outline-none focus:border-emerald-400/80 focus:shadow-[0_0_20px_rgba(52,211,153,0.15)] transition-all"
              />
              <Search className={`w-4 h-4 text-black absolute ${isRtl ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2 pointer-events-none`} />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className={`absolute ${isRtl ? "left-3.5" : "right-3.5"} top-1/2 -translate-y-1/2 p-1 text-black hover:text-black transition-colors cursor-pointer`}
                  title={t.auctionsPage.clearSearch}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* زر إنشاء مزاد يظهر للبائعين فقط */}
            {isSellerRole && (
              <button
                type="button"
                onClick={handleCreateAuctionClick}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl text-sm font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-105 active:scale-95 transition-all shadow-[0_4px_20px_rgba(30,44,34,0.08)] flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.auctionsPage.createAuction}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. تصنيفات التبويب وشبكة المزادات */}
      <main className="max-w-[1620px] mx-auto w-full px-4 sm:px-8 py-12 flex-1">
        {/* بانر الإعلان الترويجي العشوائي (GET /api/Ads/GetRandomAd) */}
        <div className="mb-8">
          <RandomAdBanner />
        </div>

        {/* بانر تصفح دولة ثانية */}
        {browsingCountryId !== activeCountryId && (
          <div className="mb-6 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {isRtl
                  ? `أنت تتصفح مزادات ${getCountryById(browsingCountryId)?.nameAr || ""}`
                  : `You are browsing auctions in ${getCountryById(browsingCountryId)?.nameEn || ""}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBrowsingCountryId(activeCountryId)}
              className="text-xs font-bold text-amber-700 hover:underline cursor-pointer shrink-0"
            >
              {isRtl ? "العودة لدولتي" : "Back to my country"}
            </button>
          </div>
        )}

        {/* أزرار التصفية والتبويبات الأفقية القابلة للسحب */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b border-[#D3E2D8] pb-4">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#D3E2D8] shrink-0">
            <span className="text-base leading-none">
              {getCountryFlagEmoji(getCountryById(browsingCountryId)?.isoCode)}
            </span>
            <select
              value={browsingCountryId}
              onChange={(e) => setBrowsingCountryId(Number(e.target.value))}
              className="bg-transparent text-xs sm:text-sm font-semibold text-black focus:outline-none cursor-pointer"
              aria-label={isRtl ? "اختر الدولة" : "Select country"}
            >
              {countries.map((c) => (
                <option key={c.id} value={c.id} className="bg-white text-black">
                  {isRtl ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto overflow-x-auto no-scrollbar py-1">
            <div className="flex items-center gap-2 min-w-max">
              {/* تبويب: كافة المزادات مع عداد */}
              <button
                type="button"
                onClick={() => handleStatusChange(null)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  statusFilter === null
                    ? "bg-white text-black shadow-md scale-102"
                    : "bg-white text-black hover:bg-[#D3E2D8]"
                }`}
              >
                <span>{t.auctionsPage.allAuctionsTab}</span>
                {totalAllCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold transition-colors ${
                      statusFilter === null ? "bg-[#EAF2EC]/15 text-black" : "bg-[#E1EBE4] text-black"
                    }`}
                  >
                    {totalAllCount}
                  </span>
                )}
              </button>

              {/* تبويب: المباشرة الآن مع عداد */}
              <button
                type="button"
                onClick={() => handleStatusChange(2)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  statusFilter === 2
                    ? "bg-[#FACC15] text-black shadow-md scale-102"
                    : "bg-white text-black hover:bg-[#D3E2D8]"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                <span>{t.auctionsPage.activeAuctionsTab}</span>
                {totalActiveCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold transition-colors ${
                      statusFilter === 2 ? "bg-[#EAF2EC]/20 text-black" : "bg-emerald-500/20 text-black"
                    }`}
                  >
                    {totalActiveCount}
                  </span>
                )}
              </button>

              {/* تبويب: المزادات المنتهية مع عداد */}
              <button
                type="button"
                onClick={() => handleStatusChange(3)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  statusFilter === 3
                    ? "bg-white text-black shadow-md scale-102"
                    : "bg-white text-black hover:bg-[#D3E2D8]"
                }`}
              >
                <span>{t.auctionsPage.endedAuctionsTab}</span>
                {totalEndedCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold transition-colors ${
                      statusFilter === 3 ? "bg-[#EAF2EC]/15 text-black" : "bg-[#E1EBE4] text-black"
                    }`}
                  >
                    {totalEndedCount}
                  </span>
                )}
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-black hover:text-black bg-[#FACC15]/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                  title={t.auctionsPage.clearFiltersTitle}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.auctionsPage.clearFilters}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm text-black rtl:mr-auto ltr:ml-auto sm:mr-0 sm:ml-0">
            {!isLoading && (
              <span className="bg-white px-3 py-1.5 rounded-lg border border-[#D3E2D8] text-black font-mono">
                {displayedAuctions.length > 0 ? `${t.auctionsPage.resultsPrefix} ${displayedAuctions.length} ${t.auctionsPage.auctionUnit}` : t.auctionsPage.noResults}
              </span>
            )}

            <button
              type="button"
              onClick={fetchAuctions}
              className="p-2.5 rounded-xl bg-white hover:bg-[#D3E2D8] border border-[#D3E2D8] text-black hover:text-black transition-colors cursor-pointer"
              title={t.auctionsPage.refreshList}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-black" : ""}`} />
            </button>
          </div>
        </div>

        {/* تصنيفات المزادات (فلترة في الواجهة) */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 custom-scrollbar">
            <button
              type="button"
              onClick={() => handleCategorySelect(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                selectedCategoryId === null
                  ? "bg-[#EAF2EC] text-black border border-[#34D399]/60 font-bold"
                  : "text-black hover:bg-white"
              }`}
            >
              {isRtl ? "كل التصنيفات" : "All Categories"}
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCategorySelect(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategoryId === c.id
                    ? "bg-[#EAF2EC] text-black border border-[#34D399]/60 font-bold"
                    : "text-black hover:bg-white"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* شبكة كروت المزادات أو الهيكل العظمي (Skeleton Loading) */}
        {isLoading && displayedAuctions.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3, 4, 5, 6].map((key) => (
              <AuctionCardSkeleton key={key} />
            ))}
          </div>
        ) : displayedAuctions.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-[#EAF2EC] border border-[#C5D9CC] flex items-center justify-center shadow-lg">
              <Gavel className="w-8 h-8 text-black" />
            </div>
            <h3 className="text-lg font-bold text-black">{t.auctionsPage.noMatchingTitle}</h3>
            <p className="text-xs text-black max-w-sm">
              {hasActiveFilters
                ? t.auctionsPage.noMatchingFilteredDesc
                : t.auctionsPage.noMatchingEmptyDesc}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-2 px-4 py-2 rounded-xl text-xs font-bold text-black bg-white hover:bg-[#D3E2D8] transition-all cursor-pointer"
              >
                {t.auctionsPage.resetFiltersBtn}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {displayedAuctions.map((auction) => (
              <AuctionCard
                key={auction.id}
                auction={auction}
                searchHighlight={debouncedSearch}
                onBidClick={(auc) => setActiveBidAuction(auc)}
                onViewDetails={(auc) => setActiveBidAuction(auc)}
              />
            ))}
          </div>
        )}
      </main>

      {/* 4. نوافذ المزايدة وإنشاء المزاد */}
      <BidModal
        isOpen={!!activeBidAuction}
        onClose={() => setActiveBidAuction(null)}
        auction={activeBidAuction}
        onBidSuccess={handleBidSuccess}
        onAuctionAccepted={fetchAuctions}
      />

      <CreateAuctionModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={fetchAuctions}
      />

      {/* 5. زر الصعود لأعلى الصفحة */}
      <BackToTop />

      {/* 6. الفوتر */}
      <Footer />
    </div>
  );
}
