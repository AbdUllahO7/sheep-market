import React, { useState, useEffect } from 'react';
import { Sparkles, X, Clock, Eye } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { adsService, formatAdImageUrl } from '../services/adsService';
import type { AdItem } from '../types';

interface RandomAdBannerProps {
  onAdClick?: (ad: AdItem) => void;
  className?: string;
}

export const RandomAdBanner: React.FC<RandomAdBannerProps> = ({ onAdClick, className = '' }) => {
  const { isRtl, locale } = useLanguage();
  const [ad, setAd] = useState<AdItem | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState<string>('');

  useEffect(() => {
    let isMounted = true;

    adsService
      .getRandomAd()
      .then((res) => {
        if (!isMounted) return;
        const rawData = res.data as any;
        const rawImage =
          rawData?.image || rawData?.image_Name || rawData?.imageName || rawData?.imageUrl || rawData?.path;

        if (res.success && rawData && rawImage) {
          const normalizedAd: AdItem = {
            ...rawData,
            image: rawImage,
            title: rawData.title || (locale === 'ar' ? 'إعلان مميز' : 'Featured Ad'),
          };
          setAd(normalizedAd);
          setImgSrc(formatAdImageUrl(rawImage));

          if (normalizedAd.time_Show && normalizedAd.time_Show > 0) {
            setTimeLeft(normalizedAd.time_Show);
          } else {
            setTimeLeft(0);
          }
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [locale]);

  // عداد تنازلي للإخفاء التلقائي فقط إذا حُدد وقت (time_Show > 0)
  useEffect(() => {
    if (!ad || timeLeft <= 0 || !isVisible) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsVisible(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [ad, timeLeft, isVisible]);

  if (!ad || !isVisible) return null;

  const currentImageSrc = imgSrc || formatAdImageUrl(ad.image);

  const handleImageError = () => {
    if (currentImageSrc !== '/Sheep/hero.png') {
      setImgSrc('/Sheep/hero.png');
    }
  };

  const handleOpenAd = () => {
    setIsModalOpen(true);
    if (onAdClick) {
      onAdClick(ad);
    }
  };

  return (
    <>
      {/* البانر الإعلاني الرئيسي مع إظهار الصورة بوضوح */}
      <div
        className={`relative w-full rounded-2xl overflow-hidden border border-emerald-500/30 bg-[#111C15] shadow-xl transition-all duration-300 group ${className}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* صورة الإعلان البارزة */}
        <div
          onClick={handleOpenAd}
          className="relative w-full h-44 sm:h-56 md:h-64 bg-zinc-950 overflow-hidden cursor-pointer"
        >
          <img
            src={currentImageSrc}
            alt={ad.title}
            onError={handleImageError}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/20" />

          {/* الشارات العلوية وزر الإغلاق */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/70 backdrop-blur-md text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>{locale === 'ar' ? 'إعلان ترويجي' : 'Sponsored'}</span>
              </span>
              {timeLeft > 0 && (
                <span className="px-2 py-1 rounded-full text-[11px] bg-black/70 backdrop-blur-md text-zinc-300 border border-zinc-700 flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-emerald-400" />
                  <span>{timeLeft}s</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsVisible(false);
              }}
              className="p-1.5 rounded-full bg-black/70 hover:bg-black text-zinc-300 hover:text-white border border-zinc-700 transition-colors cursor-pointer"
              title={locale === 'ar' ? 'إغلاق الإعلان' : 'Dismiss'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* الشريط السفلي فوق الصورة */}
          <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-base sm:text-lg font-bold text-white group-hover:text-emerald-300 transition-colors truncate">
                {ad.title}
              </h4>
              <p className="text-xs text-zinc-300/90 mt-0.5 truncate">
                {locale === 'ar'
                  ? 'انقر لعرض صورة الإعلان بالحجم الكامل'
                  : 'Click to view full size image'}
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAd();
              }}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold flex items-center gap-1.5 transition-all shadow-lg cursor-pointer shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'عرض الإعلان' : 'View Ad'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* نافذة عرض الإعلان بالحجم الكامل (Lightbox Modal) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setIsModalOpen(false)}
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <div
            className="relative w-full max-w-3xl bg-[#0D1610] border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl p-5 sm:p-6 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* رأس النافذة */}
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white truncate">
                  {ad.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* صورة الإعلان بالحجم الكامل */}
            <div className="relative w-full h-80 sm:h-[460px] rounded-2xl overflow-hidden bg-black/60 border border-zinc-800/80 mb-4 flex items-center justify-center">
              <img
                src={currentImageSrc}
                alt={ad.title}
                onError={handleImageError}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-400 pt-2 border-t border-zinc-800">
              <span className="font-mono">#{ad.id}</span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold transition-colors cursor-pointer"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
