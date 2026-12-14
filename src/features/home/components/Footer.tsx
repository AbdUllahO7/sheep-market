import React from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useLanguage } from '@/i18n';
import { useTheme } from '@/core/hooks/useTheme';

export const Footer = () => {
  const { t, isRtl } = useLanguage();
  const { isDark } = useTheme();

  return (
    <footer className="w-full relative bg-[#F4F8F5] text-black pt-24 sm:pt-28 pb-12 overflow-hidden  min-h-[480px] flex flex-col justify-between">
      {/* 1. صورة الخلفية التراثية المعتمدة (footer-bg.png) مع طبقة تباين للوضع النهاري والليلي */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none">
        <Image
          src="/Sheep/footer-bg.png"
          alt="footer background"
          fill
          priority
          className={`object-cover object-top sm:object-[center_50%] transition-opacity duration-300 ${
            isDark ? 'brightness-110 contrast-105 opacity-100' : 'opacity-25'
          }`}
        />
        {!isDark && (
          <div className="absolute inset-0 bg-gradient-to-b from-[#F4F8F5]/90 via-[#F4F8F5]/85 to-[#E1EBE4]/92" />
        )}
      </div>

      {/* 2. محتوى الفوتر (أعمدة الفوتر الثلاثة) */}
      <div className="relative z-10 max-w-[1550px] w-full mx-auto px-4 sm:px-8 md:px-12 my-auto">
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-14 pb-14 border-b border-[#D3E2D8]"
        >
          {/* العمود الأول: الشعار + الوصف + أيقونات التواصل البيضاء (5 أعمدة) */}
          <div className="lg:col-span-5 flex flex-col items-start text-start gap-5">
            {/* الشعار المعتمد */}
            <div className="relative w-[130px] sm:w-[150px] h-[90px] sm:h-[105px]">
              <Image
                src={isDark ? "/Sheep/logo-white.png" : "/Sheep/logo.png"}
                alt="Sheep Market Logo"
                fill
                priority
                className={`object-contain ${isRtl ? 'object-right' : 'object-left'}`}
              />
            </div>

            {/* نص الوصف */}
            <p className="text-sm sm:text-base text-black leading-[26px] sm:leading-[28px] max-w-[380px] drop-shadow-md">
              {t.footer.description}
            </p>

            {/* أيقونات التواصل الاجتماعي البيضاء (Facebook & Instagram) */}
            <div className="flex items-center gap-4 mt-2">
              {/* فيسبوك */}
              <Link
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-[#E1EBE4] hover:bg-[#C5D9CC] border border-[#B8CEC0] flex items-center justify-center transition-all duration-300 hover:scale-110 backdrop-blur-sm"
                aria-label="Facebook"
              >
                <div className={`relative w-5 h-5 filter brightness-0 ${isDark ? 'invert' : ''}`}>
                  <Image
                    src="/icons/facebook.svg"
                    alt="facebook"
                    fill
                    className="object-contain"
                  />
                </div>
              </Link>

              {/* انستقرام */}
              <Link
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-[#E1EBE4] hover:bg-[#C5D9CC] border border-[#B8CEC0] flex items-center justify-center transition-all duration-300 hover:scale-110 backdrop-blur-sm"
                aria-label="Instagram"
              >
                <div className={`relative w-5 h-5 filter brightness-0 ${isDark ? 'invert' : ''}`}>
                  <Image
                    src="/icons/instagram.svg"
                    alt="instagram"
                    fill
                    className="object-contain"
                  />
                </div>
              </Link>
            </div>
          </div>

          {/* العمود الثاني: روابط سريعة (3 أعمدة) */}
          <div className="lg:col-span-3 flex flex-col justify-end text-start gap-4">
            {/* عنوان العمود مع الخط العمودي */}
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-[#059669]" />
              <h4 className="text-lg sm:text-xl font-bold text-black drop-shadow-sm">
                {t.footer.quickLinksTitle}
              </h4>
            </div>

            {/* قائمة الروابط */}
            <ul className="flex flex-col gap-3 mt-1 text-sm sm:text-base text-black font-medium">
              <li>
                <Link
                  href="#home"
                  className="hover:text-black transition-colors rtl:hover:-translate-x-1 ltr:hover:translate-x-1 inline-block duration-200"
                >
                  {t.navbar.home}
                </Link>
              </li>
              <li>
                <Link
                  href="#about"
                  className="hover:text-black transition-colors rtl:hover:-translate-x-1 ltr:hover:translate-x-1 inline-block duration-200"
                >
                  {t.navbar.about}
                </Link>
              </li>
              <li>
                <Link
                  href="#services"
                  className="hover:text-black transition-colors rtl:hover:-translate-x-1 ltr:hover:translate-x-1 inline-block duration-200"
                >
                  {t.navbar.services}
                </Link>
              </li>
              <li>
                <Link
                  href="#contact"
                  className="hover:text-black transition-colors rtl:hover:-translate-x-1 ltr:hover:translate-x-1 inline-block duration-200"
                >
                  {t.navbar.contactUs}
                </Link>
              </li>
            </ul>
          </div>

          {/* العمود الثالث: معلومات أخرى (4 أعمدة) */}
          <div className="lg:col-span-4 flex flex-col justify-end text-start gap-4">
            {/* عنوان العمود مع الخط العمودي */}
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-[#059669]" />
              <h4 className="text-lg sm:text-xl font-bold text-black drop-shadow-sm">
                {t.footer.otherInfoTitle}
              </h4>
            </div>

            {/* قائمة معلومات التواصل مع الأيقونات */}
            <ul className="flex flex-col gap-4 mt-1 text-sm sm:text-base text-black font-medium">
              {/* البريد الإلكتروني */}
              <li className="flex items-center gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                <a
                  href={`mailto:${t.topBar.email}`}
                  className="hover:text-black transition-colors dir-ltr font-sans"
                >
                  {t.topBar.email}
                </a>
              </li>

              {/* رقم الهاتف */}
              <li className="flex items-center gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <a
                  href={`tel:${t.topBar.phone}`}
                  className="hover:text-black transition-colors font-sans"
                  dir="ltr"
                >
                  {t.topBar.phone}
                </a>
              </li>

              {/* العنوان / الموقع */}
              <li className="flex items-center gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{t.footer.location}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* 3. شريط حقوق النشر السفلي */}
        <div className="pt-8 flex items-center justify-center text-center text-xs sm:text-sm text-black">
          <p>{t.footer.rights}</p>
        </div>
      </div>
    </footer>
  );
};
