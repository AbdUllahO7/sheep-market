import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Search,
  Filter,
  Clock,
  Layout,
  RefreshCw,
  Power,
  PowerOff,
  Trash2,
  ExternalLink,
  Megaphone,
} from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useAuth } from '@/features/auth/context/AuthContext';
import { adsService, formatAdImageUrl } from '../services/adsService';
import { type AdItem, AdsStatus, AdsType } from '../types';
import { AddAdModal } from './AddAdModal';
import { AdDetailsModal } from './AdDetailsModal';
import { RandomAdBanner } from './RandomAdBanner';

interface AdsSectionProps {
  showTitle?: boolean;
  className?: string;
}

export const AdsSection: React.FC<AdsSectionProps> = ({ showTitle = true, className = '' }) => {
  const { isRtl, locale } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const isSellerRole = Boolean(
    isAuthenticated && (user?.role === 'StoreOwner' || user?.role === 'StableOwner')
  );

  const [ads, setAds] = useState<AdItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<number | null>(null); // null = الكل, 1 = بانر, 2 = تفاعلي
  const [statusFilter, setStatusFilter] = useState<number | null>(null); // null = الكل, 1 = نشط, 2 = متوقف

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedAd, setSelectedAd] = useState<AdItem | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounce البحث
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

  const loadAds = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adsService.getAllAds({
        Search: debouncedSearch || undefined,
        Type: typeFilter !== null ? typeFilter : undefined,
        Status: statusFilter !== null ? statusFilter : undefined,
      });

      if (res.success && Array.isArray(res.data)) {
        setAds(res.data);
      } else {
        setAds([]);
      }
    } catch {
      setAds([]);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, typeFilter, statusFilter]);

  useEffect(() => {
    loadAds();
  }, [loadAds]);

  const handleOpenDetails = (ad: AdItem) => {
    setSelectedAd(ad);
    setIsDetailsModalOpen(true);
  };

  return (
    <section id="ads" className={`relative py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full ${className}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* بانر الإعلان العشوائي الذكي الترويجي في أعلى القسم */}
      <div className="mb-10">
        <RandomAdBanner onAdClick={handleOpenDetails} />
      </div>

      {/* رأس القسم */}
      {showTitle && (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-3 shadow-sm">
              <Megaphone className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'سوق الغنم الإعلاني' : 'Sheep Market Advertising Hub'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              {locale === 'ar' ? 'الإعلانات والعروض الترويجية' : 'Featured Ads & Promotions'}
            </h2>
            <p className="text-zinc-400 text-xs sm:text-sm mt-2 max-w-2xl leading-relaxed">
              {locale === 'ar'
                ? 'استكشف أحدث البانرات الإعلانية والعروض الحصرية للأغنام والمواشي ومستلزماتها، أو أضف إعلانك الخاص للوصول إلى آلاف المهتمين'
                : 'Explore the latest promotional banners and exclusive horse offers, or publish your own ad to reach thousands of enthusiasts'}
            </p>
          </div>

          {/* زر إضافة إعلان جديد */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadAds}
              disabled={isLoading}
              className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 transition-all cursor-pointer disabled:opacity-50"
              title={locale === 'ar' ? 'تحديث الإعلانات' : 'Refresh Ads'}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>

            {isSellerRole && (
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-black text-xs sm:text-sm font-black flex items-center gap-2 shadow-[0_4px_20px_rgba(52,211,153,0.25)] transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{locale === 'ar' ? 'إضافة إعلان جديد' : 'Create New Ad'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* شريط الفلاتر والبحث */}
      <div className="p-4 sm:p-5 rounded-3xl bg-zinc-950/80 border border-zinc-800/80 mb-8 backdrop-blur-md shadow-xl flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* شريط البحث */}
        <div className="relative w-full lg:w-80">
          <Search className={`absolute top-1/2 -translate-y-1/2 ${isRtl ? 'right-3.5' : 'left-3.5'} w-4 h-4 text-zinc-500`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={locale === 'ar' ? 'ابحث في عناوين الإعلانات...' : 'Search ad titles...'}
            className={`w-full py-2.5 ${isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'} rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-400 transition-all`}
          />
        </div>

        {/* أزرار التصفية حسب النوع وحسب الحالة */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* فلتر النوع */}
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setTypeFilter(null)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                typeFilter === null ? 'bg-emerald-400 text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'كافة الأنواع' : 'All Types'}
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter(AdsType.Banner)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                typeFilter === AdsType.Banner ? 'bg-emerald-400 text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'بانرات' : 'Banners'}
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter(AdsType.Popup)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                typeFilter === AdsType.Popup ? 'bg-emerald-400 text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'تفاعلية' : 'Interactive'}
            </button>
          </div>

          {/* فلتر الحالة */}
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter(null)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === null ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'الكل' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(AdsStatus.Active)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === AdsStatus.Active ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'النشطة' : 'Active'}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(AdsStatus.Inactive)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === AdsStatus.Inactive ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {locale === 'ar' ? 'المتوقفة' : 'Inactive'}
            </button>
          </div>
        </div>
      </div>

      {/* قائمة شبكة الإعلانات */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-3xl bg-zinc-900/60 border border-zinc-800 animate-pulse p-4 flex flex-col justify-between">
              <div className="w-full h-36 bg-zinc-800/80 rounded-2xl mb-4" />
              <div className="space-y-2">
                <div className="h-4 bg-zinc-800 rounded-md w-3/4" />
                <div className="h-3 bg-zinc-800 rounded-md w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : ads.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-zinc-950/40 border border-zinc-900 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
            <Megaphone className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white mb-1">
            {locale === 'ar' ? 'لا توجد إعلانات حالياً' : 'No Advertisements Found'}
          </h3>
          <p className="text-xs text-zinc-400 max-w-sm mb-6 leading-relaxed">
            {locale === 'ar'
              ? 'لم يتم العثور على إعلانات مطابقة لمعايير البحث الحالية. يمكنك البدء بإنشاء أول إعلان الآن.'
              : 'No ads found matching the current search criteria. You can create your first ad now.'}
          </p>
          {isSellerRole && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{locale === 'ar' ? 'إضافة إعلان جديد' : 'Create New Ad'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {ads.map((ad) => {
            const isActive = ad.status === AdsStatus.Active || ad.status === 1;
            return (
              <div
                key={ad.id}
                onClick={() => handleOpenDetails(ad)}
                className="group relative rounded-3xl bg-zinc-950/80 border border-zinc-800 hover:border-emerald-400/50 p-4 transition-all duration-300 hover:shadow-[0_12px_40px_rgba(0,0,0,0.8)] cursor-pointer flex flex-col justify-between overflow-hidden"
              >
                {/* توهج خفيف عند التحويم */}
                <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-emerald-500/5 group-hover:bg-emerald-500/10 blur-2xl transition-all" />

                <div>
                  {/* صورة الإعلان */}
                  <div className="relative w-full h-44 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 mb-4">
                    <img
                      src={formatAdImageUrl(ad.image)}
                      alt={ad.title}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = '1';
                          target.src = '/Sheep/hero.png';
                        }
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* الشارات */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-md ${
                          isActive
                            ? 'bg-emerald-500/90 text-white'
                            : 'bg-zinc-800/90 text-zinc-300 border border-zinc-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-200' : 'bg-zinc-400'}`} />
                        <span>{isActive ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'متوقف' : 'Inactive')}</span>
                      </span>

                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/70 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{ad.time_Show}s</span>
                      </span>
                    </div>

                    <div className="absolute bottom-2.5 right-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/70 text-white border border-white/20 backdrop-blur-sm">
                        {ad.type === AdsType.Banner || ad.type === 1
                          ? locale === 'ar'
                            ? 'بانر رئيسي'
                            : 'Banner'
                          : locale === 'ar'
                          ? 'إعلان تفاعلي'
                          : 'Interactive'}
                      </span>
                    </div>
                  </div>

                  {/* عنوان ومعلومات الإعلان */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-1">
                      <span>ID: #{ad.id}</span>
                    </div>
                    <h3 className="text-base font-bold text-white group-hover:text-emerald-300 transition-colors line-clamp-2 leading-snug">
                      {ad.title}
                    </h3>
                  </div>
                </div>

                {/* تذييل البطاقة وزر العرض */}
                <div className="pt-4 mt-4 border-t border-zinc-900 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 group-hover:text-zinc-400 transition-colors">
                    {locale === 'ar' ? 'مدة الظهور:' : 'Duration:'} <strong className="text-zinc-300 font-mono">{ad.time_Show}s</strong>
                  </span>

                  <span className="text-emerald-400 font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>{locale === 'ar' ? 'التفاصيل والإدارة' : 'Manage'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* المودالات التفاعلية */}
      <AddAdModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={loadAds}
      />

      <AdDetailsModal
        ad={selectedAd}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedAd(null);
        }}
        onUpdated={loadAds}
      />
    </section>
  );
};
