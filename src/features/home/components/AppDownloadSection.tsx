import React from 'react';
import Image from "@/compat/Image";
import { useLanguage } from '@/i18n';

export const AppDownloadSection = () => {
  const { t } = useLanguage();

  return (
    <section id="download-app" className="w-full py-16 sm:py-20 lg:py-28 px-4 sm:px-8 md:px-12 bg-[#070D09] text-white relative overflow-hidden">
      <div className="max-w-[1618px] mx-auto">
        
        {/* بطاقة البانر الرئيسية المتجاوبة بالكامل 100% مع الحفاظ على كود فيجما على الشاشات الكبيرة */}
        <div
          className="relative w-full rounded-[28px] sm:rounded-[36px] overflow-hidden border border-[#059669]/40 shadow-2xl bg-[#080808] flex flex-col lg:flex-row lg:items-center select-none lg:aspect-[1618/666] lg:min-h-[580px]"
          style={{
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9)',
          }}
        >
          {/* خلفية الشاشات الكبيرة (Desktop Background) */}
          <div className="hidden lg:block absolute inset-0 w-full h-full">
            <Image
              src="/Sheep/downloadOurApp.png"
              alt="تطبيق سوق الغنم"
              fill
              priority
              className="object-cover object-center"
            />
          </div>

          {/* شعارات الهواتف على الشاشات الكبيرة بإحداثيات فيجما الدقيقة */}
          {/* الهاتف الأسود بالخلف */}
          <div
            className="hidden lg:flex absolute left-[57.5%] top-[31.4%] w-[6.6%] h-[19%] z-10 pointer-events-none items-center justify-center"
            style={{ transform: 'rotate(-18.96deg)' }}
          >
            <div className="relative w-full h-full">
              <Image
                src="/Sheep/logo-white.png"
                alt="شعار سوق الغنم الأبيض"
                fill
                className="object-contain drop-shadow-md"
              />
            </div>
          </div>

          {/* الهاتف الفضي بالأمام */}
          <div className="hidden lg:flex absolute left-[67.6%] top-[34.7%] w-[11.6%] h-[33.8%] z-10 pointer-events-none items-center justify-center">
            <div className="relative w-full h-full">
              <Image
                src="/Sheep/logo.png"
                alt="شعار سوق الغنم الداكن"
                fill
                className="object-contain drop-shadow-md"
              />
            </div>
          </div>

          {/* 1. جانب النصوص وأزرار المتاجر (Group 13 & Group 39) */}
          <div
            className="relative lg:absolute left-0 lg:left-[13.6%] top-auto lg:top-[20.7%] z-20 p-6 sm:p-10 lg:p-0 max-w-full lg:max-w-[452px] flex flex-col items-center lg:items-start text-center lg:text-right gap-3 sm:gap-4 w-full"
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
            <p className="text-base sm:text-xl lg:text-[30px] text-[#D9D9D9] font-normal leading-[1.4] sm:leading-[1.6] lg:leading-[61px] text-center lg:text-right w-full max-w-[420px]">
              {t.appDownload.description}
            </p>

            {/* أزرار التحميل (Group 39: 175px × 50px) */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 sm:gap-4 pt-2">
              {/* زر Google Play */}
              <a
                href="#"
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
                href="#"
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

          {/* 2. صورة الموك أب على شاشات الجوال والشاشات الصغيرة (< lg) */}
          <div className="lg:hidden relative w-full h-[280px] sm:h-[360px] overflow-hidden select-none">
            <Image
              src="/Sheep/downloadOurApp.png"
              alt="تطبيق سوق الغنم"
              fill
              className="object-cover object-right"
            />
            {/* شعارات الهواتف في الموبايل */}
            <div
              className="absolute left-[58%] top-[31%] w-[10%] h-[24%] z-10 pointer-events-none flex items-center justify-center"
              style={{ transform: 'rotate(-18.96deg)' }}
            >
              <div className="relative w-full h-full">
                <Image
                  src="/Sheep/logo-white.png"
                  alt="شعار سوق الغنم الأبيض"
                  fill
                  className="object-contain"
                />
              </div>
            </div>

            <div className="absolute left-[70%] top-[34%] w-[16%] h-[40%] z-10 pointer-events-none flex items-center justify-center">
              <div className="relative w-full h-full">
                <Image
                  src="/Sheep/logo.png"
                  alt="شعار سوق الغنم الداكن"
                  fill
                  className="object-contain"
                />
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
