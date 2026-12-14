import React, { useState } from 'react';
import { ChevronDown, Globe, Moon, Sun } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { useTheme } from '@/core/hooks/useTheme';

export const AuthLanguageSwitch: React.FC = () => {
  const { locale, setLocale } = useLanguage();
  const { isDark, toggleColorMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="inline-flex items-center gap-2 z-30">
      <button
        type="button"
        onClick={toggleColorMode}
        className="p-2 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#D3E2D8]/30 hover:border-[#496050] text-black transition-all cursor-pointer shadow-sm flex items-center justify-center"
        title={isDark ? (locale === 'ar' ? 'الوضع النهاري' : 'Light Mode') : (locale === 'ar' ? 'الوضع الليلي' : 'Dark Mode')}
        aria-label={isDark ? (locale === 'ar' ? 'الوضع النهاري' : 'Light Mode') : (locale === 'ar' ? 'الوضع الليلي' : 'Dark Mode')}
      >
        {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
      </button>

      <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#D3E2D8]/30 hover:border-[#496050] text-xs font-semibold text-black transition-all cursor-pointer shadow-sm"
        title="تغيير اللغة / Change Language"
      >
        <Globe className="w-3.5 h-3.5 text-black" />
        <span>{locale === 'ar' ? 'العربية' : 'English'}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-black transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            locale === 'ar' ? 'left-0' : 'right-0'
          } mt-2 w-32 rounded-xl bg-white border border-[#D3E2D8] shadow-2xl p-1 z-50 flex flex-col gap-0.5 animate-fade-in`}
        >
          <button
            type="button"
            onClick={() => {
              setLocale('ar');
              setIsOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
              locale === 'ar' ? 'bg-[#D3E2D8] text-black' : 'text-black hover:bg-[#E1EBE4]'
            }`}
          >
            <span>العربية</span>
            {locale === 'ar' && <span className="text-black">✓</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setLocale('en');
              setIsOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
              locale === 'en' ? 'bg-[#D3E2D8] text-black' : 'text-black hover:bg-[#E1EBE4]'
            }`}
          >
            <span>English</span>
            {locale === 'en' && <span className="text-black">✓</span>}
          </button>
        </div>
      )}
      </div>
    </div>
  );
};
