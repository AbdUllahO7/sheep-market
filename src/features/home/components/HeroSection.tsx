import React from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useLanguage } from '@/i18n';

export const HeroSection = () => {
  const { t, locale } = useLanguage();

  return (
    <section id="home" className="relative w-full min-h-[720px] lg:min-h-[860px] flex items-center overflow-hidden pt-28 pb-32 lg:pt-32 lg:pb-40">
      {/* صورة الغنم الأسود الفاخر (الغنم على اليسار، والمساحة المظلمة على اليمين) */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/Sheep/hero.png"
          alt={t.hero.title}
          fill
          priority
          className="object-cover object-left lg:object-left-center"
          quality={100}
        />
        {/* التدرج اللوني الفحمي الداكن للنصوص على الجانب الأيمن */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(270deg, rgba(43, 43, 43, 0.95) 0%, rgba(43, 43, 43, 0.75) 45%, rgba(43, 43, 43, 0.15) 100%)',
          }}
        />
      </div>

      {/* المحتوى النصي على الجانب الأيمن (Start في RTL) */}
      <div className="relative z-10 max-w-[1620px] mx-auto w-full px-6 sm:px-12 lg:px-16 flex flex-col justify-center items-start text-right">
        <div className="max-w-2xl flex flex-col gap-6 items-start text-right">
          
          {/* العناوين الرئيسية */}
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-bold text-white tracking-tight leading-[1.2]">
              {t.hero.title}
            </h1>
            <div className="text-3xl sm:text-4xl lg:text-[48px] font-black tracking-wide flex items-center gap-2.5">
              <span className="text-[#D3E2D8]">{t.hero.tagline1}</span>
              <span className="text-white">.</span>
              <span className="text-white">{t.hero.tagline2}</span>
              <span className="text-white">.</span>
              <span className="text-[#D3E2D8]">{t.hero.tagline3}</span>
            </div>
          </div>

          {/* الوصف */}
          <p className="text-lg sm:text-xl lg:text-[22px] text-[#F4F8F5] font-normal leading-[1.6] max-w-xl">
            {t.hero.description}
          </p>

          {/* أزرار التصفح وتحميل التطبيق */}
          <div className="pt-3 flex flex-wrap items-center gap-3.5">
            <a
              href="#download-app"
              className="inline-flex items-center justify-center px-8 py-3.5 rounded-[12px] font-bold text-base sm:text-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-95 shadow-xl cursor-pointer bg-[#F4F8F5] text-[#1E2C22] hover:bg-white border border-[#D3E2D8]"
            >
              {locale === 'ar' ? 'تحميل التطبيق' : 'Download App'}
            </a>
            <Link
              href="/products"
              className="inline-flex items-center justify-center px-8 py-3.5 rounded-[12px] font-bold text-base sm:text-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-95 shadow-xl cursor-pointer bg-black/60 text-white hover:bg-black/80 border border-white/30 backdrop-blur-sm"
            >
              {locale === 'ar' ? 'تصفح السوق' : 'Browse Market'}
            </Link>
            <a
              href="#about"
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-[12px] font-semibold text-base transition-all duration-200 text-[#D3E2D8] hover:text-white"
            >
              {t.hero.learnMore}
            </a>
          </div>

        </div>
      </div>
    </section>
  );
};
