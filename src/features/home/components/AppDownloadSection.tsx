import React from 'react';
import Image from "@/compat/Image";
import { useLanguage } from '@/i18n';

export const AppDownloadSection = () => {
  const { t } = useLanguage();

  return (
    <section id="download-app" className="w-full py-16 sm:py-20 lg:py-28 px-4 sm:px-8 md:px-12 bg-[#070D09] text-white relative overflow-hidden">
      <div className="max-w-[1618px] mx-auto">
        
        {/* بطاقة البانر الرئيسية بنفس هيكلية وتصميم سوق الخيل */}
        <div
          dir="ltr"
          className="relative w-full rounded-[28px] sm:rounded-[36px] overflow-hidden border border-[#059669]/40 shadow-2xl bg-[#070D09] flex flex-col lg:flex-row lg:items-center select-none lg:min-h-[580px]"
          style={{
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9)',
          }}
        >
          {/* خلفية داكنة مع إضاءة خفيفة وصورة الغنم على اليمين */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 22% 50%, rgba(5, 150, 105, 0.14) 0%, rgba(7, 13, 9, 0.96) 58%, #070D09 100%)',
            }}
          />

          {/* صورة الغنم على الجانب الأيمن مع تدرج ناعم */}
          <div className="hidden lg:block absolute right-0 top-0 bottom-0 w-[34%] pointer-events-none">
            <Image
              src="/Sheep/hero.png"
              alt="تطبيق سوق الغنم"
              fill
              priority
              className="object-cover object-center opacity-75"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, #070D09 0%, rgba(7, 13, 9, 0.55) 45%, rgba(7, 13, 9, 0.15) 100%), linear-gradient(180deg, rgba(7, 13, 9, 0.4) 0%, transparent 25%, transparent 75%, #070D09 100%)',
              }}
            />
          </div>

          {/* الشريط المنحني السفلي باللون الأخضر الزمردي */}
          <svg
            viewBox="0 0 1618 140"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-16 sm:h-24 pointer-events-none z-10"
          >
            <defs>
              <linearGradient id="sheepWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#059669" stopOpacity="0.85" />
                <stop offset="45%" stopColor="#34D399" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M0,18 C360,115 740,132 1140,122 L1140,132 C740,144 360,126 0,34 Z"
              fill="url(#sheepWaveGrad)"
            />
          </svg>

          {/* 1. جانب النصوص وأزرار المتاجر على اليسار تماماً كما في سوق الخيل */}
          <div
            className="relative z-20 p-6 sm:p-10 lg:pl-[10%] lg:pr-6 lg:py-16 w-full lg:w-[48%] flex flex-col items-center lg:items-start text-center lg:text-right gap-3 sm:gap-4"
            dir="rtl"
          >
            {/* قم بتنزيل / تطبيقنا الان */}
            <div className="flex flex-col text-center lg:text-right w-full">
              <h2 className="text-3xl sm:text-4xl lg:text-[50px] font-normal text-white leading-tight font-sans">
                {t.appDownload.titleLine1}
              </h2>
              <span className="text-3xl sm:text-4xl lg:text-[50px] font-bold text-[#059669] leading-tight font-sans mt-0.5">
                {t.appDownload.titleLine2}
              </span>
            </div>

            {/* تجربة متكاملة لعالم الغنم بين يديك */}
            <p className="text-base sm:text-xl lg:text-[28px] text-[#D9D9D9] font-normal leading-[1.5] text-center lg:text-right w-full max-w-[440px]">
              {t.appDownload.description}
            </p>

            {/* أزرار التحميل (App Store + Google Play) */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 sm:gap-4 pt-2">
              {/* زر Google Play */}
              <a
                href="https://play.google.com/store/apps/details?id=com.onpoint.sheep"
                target="_blank"
                rel="noopener noreferrer"
                className="relative w-[145px] sm:w-[175px] h-[44px] sm:h-[50px] rounded-[6px] overflow-hidden shadow-lg hover:scale-105 transition-transform duration-300 block"
              >
                <Image
                  src="/Sheep/googlePlay.png"
                  alt={t.appDownload.googlePlayAlt}
                  fill
                  className="object-contain"
                />
              </a>

              {/* زر App Store */}
              <a
                href="https://apps.apple.com/us/app/%D8%B3%D9%88%D9%82-%D8%A7%D9%84%D8%BA%D9%86%D9%85-market-sheep/id6764796631"
                target="_blank"
                rel="noopener noreferrer"
                className="relative w-[145px] sm:w-[175px] h-[44px] sm:h-[50px] rounded-[6px] overflow-hidden shadow-lg hover:scale-105 transition-transform duration-300 block"
              >
                <Image
                  src="/Sheep/AppStore.png"
                  alt={t.appDownload.appStoreAlt}
                  fill
                  className="object-contain"
                />
              </a>
            </div>
          </div>

          {/* 2. موك أب الهاتفين المزدوج (الأسود المائل بالخلف + الفاتح بالأمام) */}
          <div className="relative z-20 w-full lg:w-[40%] h-[340px] sm:h-[420px] lg:h-[520px] flex items-center justify-center pb-8 lg:pb-0">
            <div className="relative w-[290px] sm:w-[340px] lg:w-[370px] h-[300px] sm:h-[360px] lg:h-[440px]">
              {/* الهاتف الأسود بالخلف */}
              <div
                className="absolute left-2 sm:left-4 top-2 w-[165px] sm:w-[195px] lg:w-[215px] h-[310px] sm:h-[365px] lg:h-[405px] rounded-[34px] bg-[#141715] border-[5px] border-[#2C332E] shadow-2xl flex flex-col items-center justify-center overflow-hidden"
                style={{ transform: 'rotate(-14deg)' }}
              >
                <div className="absolute top-3 w-16 h-4 rounded-full bg-black" />
                <div className="relative w-24 h-24 sm:w-28 sm:h-28">
                  <Image
                    src="/Sheep/logo-white.png"
                    alt="شعار سوق الغنم الأبيض"
                    fill
                    className="object-contain mix-blend-screen"
                  />
                </div>
              </div>

              {/* الهاتف الفاتح بالأمام */}
              <div
                className="absolute right-2 sm:right-4 top-8 sm:top-10 w-[165px] sm:w-[195px] lg:w-[215px] h-[310px] sm:h-[365px] lg:h-[405px] rounded-[34px] bg-[#F4F1EA] border-[5px] border-[#D6D3CB] shadow-[0_25px_50px_rgba(0,0,0,0.85)] flex flex-col items-center justify-center overflow-hidden"
                style={{ transform: 'rotate(5deg)' }}
              >
                <div className="absolute top-3 w-16 h-4 rounded-full bg-[#181818]" />
                <div className="relative w-24 h-24 sm:w-28 sm:h-28">
                  <Image
                    src="/Sheep/logo.png"
                    alt="شعار سوق الغنم الداكن"
                    fill
                    className="object-contain mix-blend-multiply"
                  />
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
