import React, { useState } from 'react';
import { Mail, Phone, Moon, Sun, ChevronDown, Globe } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useTheme } from '@/core/hooks/useTheme';
import { FacebookIcon, SnapchatIcon, InstagramIcon } from '@/assets/icons/FigmaIcons';

export const TopBar = () => {
  const { t, locale, setLocale } = useLanguage();
  const { isDark, toggleColorMode } = useTheme();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  return (
    <div
      dir="ltr"
      className="w-full bg-[#F4F8F5] text-black text-xs sm:text-sm h-12 sm:h-14 relative z-50 flex items-center justify-between overflow-visible border-b border-[#D3E2D8] select-none"
    >
      {/* 1. الجانب الأيسر: محدد اللغة، الوضع الليلي، البريد، والهاتف بألوان هوية سوق الغنم */}
      <div className="flex items-center gap-3 sm:gap-5 pl-4 sm:pl-8 md:pl-12">
        
        {/* محدد اللغة */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-1.5 cursor-pointer hover:bg-[#D3E2D8] transition-colors bg-[#EAF2EC] px-2.5 py-1 rounded-md border border-[#7D9B86]/40"
            title="اختيار اللغة / Language Selector"
          >
            <Globe className="w-3.5 h-3.5 text-black" />
            <span className="text-xs font-semibold text-black">{locale === 'ar' ? 'العربية' : 'EN'}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-black transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* القائمة المنسدلة لاختيار اللغة */}
          {isDropdownOpen && (
            <div
              className="absolute left-0 top-full mt-1.5 w-28 bg-white border border-[#496050] rounded-xl shadow-2xl py-1.5 z-50 flex flex-col gap-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setLocale('ar');
                  setIsDropdownOpen(false);
                }}
                className={`w-full px-3 py-1.5 flex items-center justify-between text-xs font-bold transition-colors ${
                  locale === 'ar' ? 'bg-[#D3E2D8] text-black' : 'text-black hover:bg-[#E1EBE4]'
                }`}
              >
                <span>العربية</span>
                {locale === 'ar' && <span className="text-xs">✓</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocale('en');
                  setIsDropdownOpen(false);
                }}
                className={`w-full px-3 py-1.5 flex items-center justify-between text-xs font-bold transition-colors ${
                  locale === 'en' ? 'bg-[#D3E2D8] text-black' : 'text-black hover:bg-[#E1EBE4]'
                }`}
              >
                <span>English</span>
                {locale === 'en' && <span className="text-xs">✓</span>}
              </button>
            </div>
          )}
        </div>

        {/* زر التبديل بين الوضع الليلي والنهاري */}
        <button
          type="button"
          onClick={toggleColorMode}
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#D3E2D8] transition-colors text-black cursor-pointer"
          aria-label={
            isDark
              ? locale === 'ar'
                ? 'التبديل للوضع النهاري'
                : 'Switch to Light Mode'
              : locale === 'ar'
              ? 'التبديل للوضع الليلي'
              : 'Switch to Dark Mode'
          }
          title={
            isDark
              ? locale === 'ar'
                ? 'الوضع النهاري'
                : 'Light Mode'
              : locale === 'ar'
              ? 'الوضع الليلي'
              : 'Dark Mode'
          }
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* البريد الإلكتروني */}
        <a
          href={`mailto:${t.topBar.email}`}
          className="hidden md:flex items-center gap-2 text-black hover:text-black transition-colors"
        >
          <Mail className="w-4 h-4 text-black" />
          <span className="font-mono text-xs">{t.topBar.email}</span>
        </a>

        {/* الفاصل الرأسي */}
        <div className="hidden md:block w-px h-4 bg-[#D3E2D8]" />

        {/* رقم الهاتف */}
        <a
          href={`tel:${t.topBar.phone}`}
          className="flex items-center gap-2 text-black hover:text-black transition-colors"
          dir="ltr"
        >
          <Phone className="w-4 h-4 text-black" />
          <span className="font-mono text-xs tracking-wider">{t.topBar.phone}</span>
        </a>
      </div>

      {/* 2. الجانب الأيمن: الشريط المائل بألوان الهوية الرسمية (#496050 إلى #7D9B86) */}
      <div className="relative h-full flex items-center">
        <div
          className="h-full flex items-center pl-10 sm:pl-16 pr-4 sm:pr-8 md:pr-12"
          style={{
            background: isDark
              ? 'linear-gradient(90deg, #496050 0%, #7D9B86 100%)'
              : 'linear-gradient(90deg, #A7C4B0 0%, #D3E2D8 100%)',
            clipPath: 'polygon(45px 0, 100% 0, 100% 100%, 0 100%)',
          }}
        >
          <div className="flex items-center gap-3 sm:gap-4">
            {/* 1. Facebook */}
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              className="p-1 rounded-md hover:scale-110 text-black hover:text-black transition-all"
              aria-label="Facebook"
            >
              <FacebookIcon size={22} color="currentColor" />
            </a>

            {/* 2. Snapchat */}
            <a
              href="https://snapchat.com"
              target="_blank"
              rel="noreferrer"
              className="p-1 rounded-md hover:scale-110 text-black hover:text-black transition-all"
              aria-label="Snapchat"
            >
              <SnapchatIcon size={22} color="currentColor" />
            </a>

            {/* 3. Instagram */}
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="p-1 rounded-md hover:scale-110 text-black hover:text-black transition-all"
              aria-label="Instagram"
            >
              <InstagramIcon size={24} color="currentColor" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
