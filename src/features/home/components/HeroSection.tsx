import React from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useLanguage } from '@/i18n';
import { useTheme } from '@/core/hooks/useTheme';

export const HeroSection = () => {
  const { t, locale, isRtl } = useLanguage();
  const { isDark } = useTheme();
  const gradAngle = isRtl ? '270deg' : '90deg';

  return (
    <section id="home" className="relative w-full min-h-[720px] lg:min-h-[860px] flex items-center overflow-hidden pt-28 pb-32 lg:pt-32 lg:pb-40">
      {/* صورة الغنم الأسود الفاخر (الغنم على اليسار، والمساحة المظلمة على اليمين) */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/Sheep/hero.png"
          alt={t.hero.title}
          fill
          priority
          className={`object-cover ${isRtl ? 'object-left lg:object-left-center' : 'object-right lg:object-right-center'}`}
          quality={100}
        />
        {/* التدرج اللوني المتكيف مع الوضع النهاري والليلي واتجاه اللغة */}
        <div
          className="absolute inset-0 transition-all duration-300"
          style={{
            background: isDark
              ? `linear-gradient(${gradAngle}, rgba(7, 13, 9, 0.94) 0%, rgba(7, 13, 9, 0.78) 45%, rgba(7, 13, 9, 0.18) 100%)`
              : `linear-gradient(${gradAngle}, rgba(244, 248, 245, 0.96) 0%, rgba(244, 248, 245, 0.86) 48%, rgba(244, 248, 245, 0.22) 100%)`,
          }}
        />
      </div>

      {/* المحتوى النصي على الجانب الأيمن (Start في RTL) */}
      <div className="relative z-10 max-w-[1620px] mx-auto w-full px-6 sm:px-12 lg:px-16 flex flex-col justify-center items-start text-start">
        <div className="max-w-2xl flex flex-col gap-6 items-start text-start">
          
          {/* العناوين الرئيسية */}
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-bold text-black tracking-tight leading-[1.2]">
              {t.hero.title}
            </h1>
            <div className="text-3xl sm:text-4xl lg:text-[48px] font-black tracking-wide flex items-center gap-2.5">
              <span className="text-black">{t.hero.tagline1}</span>
              <span className="text-black">.</span>
              <span className="text-black">{t.hero.tagline2}</span>
              <span className="text-black">.</span>
              <span className="text-black">{t.hero.tagline3}</span>
            </div>
          </div>

          {/* الوصف */}
          <p className="text-lg sm:text-xl lg:text-[22px] text-black font-normal leading-[1.6] max-w-xl">
            {t.hero.description}
          </p>

          {/* أزرار التصفح وتحميل التطبيق */}
          <div className="pt-3 flex flex-wrap items-center gap-3.5">
            <a
              href="#download-app"
              className="inline-flex items-center justify-center px-8 py-3.5 rounded-[12px] font-bold text-base sm:text-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-95 shadow-lg cursor-pointer bg-[#FACC15] text-black hover:bg-[#FDE047] border border-[#496050]/30"
            >
              {locale === 'ar' ? 'تحميل التطبيق' : 'Download App'}
            </a>
            <Link
              href="/products"
              className="inline-flex items-center justify-center px-8 py-3.5 rounded-[12px] font-bold text-base sm:text-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-95 shadow-lg cursor-pointer bg-white/95 text-black hover:bg-[#EAF2EC] border border-[#7D9B86] backdrop-blur-sm"
            >
              {locale === 'ar' ? 'تصفح السوق' : 'Browse Market'}
            </Link>
            <a
              href="#about"
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-[12px] font-semibold text-base transition-all duration-200 text-black hover:text-black"
            >
              {t.hero.learnMore}
            </a>
          </div>

        </div>
      </div>
    </section>
  );
};
