import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Globe, Check, X } from 'lucide-react';
import { apiClient } from '@/core/services/apiClient';
import { API_ENDPOINTS } from '@/config/api.endpoints';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n';

export interface CountryData {
  id: number;
  nameAr: string;
  nameEn: string;
  isoCode: string;
  phoneCode: string;
  phoneLength: number;
  currencyCode: string;
  currencySymbolAr: string;
  rateFromKwd: number;
}

const DEFAULT_FALLBACK_COUNTRIES: CountryData[] = [
  { id: 1, nameAr: 'الكويت', nameEn: 'Kuwait', isoCode: 'KW', phoneCode: '+965', phoneLength: 8, currencyCode: 'KWD', currencySymbolAr: 'د.ك', rateFromKwd: 1 },
  { id: 2, nameAr: 'السعودية', nameEn: 'Saudi Arabia', isoCode: 'SA', phoneCode: '+966', phoneLength: 9, currencyCode: 'SAR', currencySymbolAr: 'ر.س', rateFromKwd: 12.2 },
  { id: 3, nameAr: 'البحرين', nameEn: 'Bahrain', isoCode: 'BH', phoneCode: '+973', phoneLength: 8, currencyCode: 'BHD', currencySymbolAr: 'د.ب', rateFromKwd: 1.226 },
  { id: 4, nameAr: 'قطر', nameEn: 'Qatar', isoCode: 'QA', phoneCode: '+974', phoneLength: 8, currencyCode: 'QAR', currencySymbolAr: 'ر.ق', rateFromKwd: 11.85 },
  { id: 5, nameAr: 'الإمارات', nameEn: 'UAE', isoCode: 'AE', phoneCode: '+971', phoneLength: 9, currencyCode: 'AED', currencySymbolAr: 'د.إ', rateFromKwd: 11.95 },
  { id: 6, nameAr: 'عُمان', nameEn: 'Oman', isoCode: 'OM', phoneCode: '+968', phoneLength: 8, currencyCode: 'OMR', currencySymbolAr: 'ر.ع', rateFromKwd: 1.25 },
  { id: 7, nameAr: 'العراق', nameEn: 'Iraq', isoCode: 'IQ', phoneCode: '+964', phoneLength: 10, currencyCode: 'IQD', currencySymbolAr: 'د.ع', rateFromKwd: 4260 },
  { id: 8, nameAr: 'سوريا', nameEn: 'Syria', isoCode: 'SY', phoneCode: '+963', phoneLength: 9, currencyCode: 'SYP', currencySymbolAr: 'ل.س', rateFromKwd: 42400 },
  { id: 9, nameAr: 'مصر', nameEn: 'Egypt', isoCode: 'EG', phoneCode: '+20', phoneLength: 10, currencyCode: 'EGP', currencySymbolAr: 'ج.م', rateFromKwd: 160 },
];

export function getCountryFlagEmoji(isoCode?: string): string {
  if (!isoCode || isoCode.length !== 2) return '🏳️';
  const codePoints = isoCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

interface CountryContextType {
  countries: CountryData[];
  isLoadingCountries: boolean;
  guestCountryId: number;
  setGuestCountryId: (id: number) => void;
  activeCountryId: number;
  activeCountry: CountryData;
  browsingCountryId: number;
  setBrowsingCountryId: (id: number) => void;
  isCountryModalOpen: boolean;
  openCountryModal: () => void;
  closeCountryModal: () => void;
  getCountryById: (id?: number | null) => CountryData | undefined;
  formatApproxCurrency: (kwdAmount: number, locale?: string) => string | null;
}

const CountryContext = createContext<CountryContextType | undefined>(undefined);

const GUEST_COUNTRY_STORAGE_KEY = 'guest_country_id';
const GUEST_COUNTRY_CONFIRMED_KEY = 'guest_country_selected';
const COUNTRIES_CACHE_KEY = 'countries_cache_v1';

export const CountryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { isRtl, locale } = useLanguage();

  const [countries, setCountries] = useState<CountryData[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(COUNTRIES_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return DEFAULT_FALLBACK_COUNTRIES;
  });

  const [isLoadingCountries, setIsLoadingCountries] = useState(true);
  const [guestCountryId, setGuestCountryIdState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem(GUEST_COUNTRY_STORAGE_KEY));
      if (!isNaN(saved) && saved > 0) return saved;
    }
    return 1; // الكويت افتراضياً
  });

  const [browsingCountryId, setBrowsingCountryId] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem(GUEST_COUNTRY_STORAGE_KEY));
      if (!isNaN(saved) && saved > 0) return saved;
    }
    return 1;
  });

  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);

  // جلب الدول من GET /api/Auth/GetCountries
  useEffect(() => {
    let mounted = true;
    const fetchCountries = async () => {
      try {
        const res = await apiClient.get<CountryData[]>(API_ENDPOINTS.AUTH.GET_COUNTRIES);
        if (!mounted) return;
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setCountries(res.data);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(COUNTRIES_CACHE_KEY, JSON.stringify(res.data));
            } catch {}
          }
        }
      } catch {
        // Fallback to cached/default
      } finally {
        if (mounted) setIsLoadingCountries(false);
      }
    };
    fetchCountries();
    return () => {
      mounted = false;
    };
  }, []);

  // عرض نافذة اختيار الدولة عند أول فتح للزائر
  useEffect(() => {
    if (authLoading || isAuthenticated) return;
    if (typeof window === 'undefined') return;
    const alreadySelected = localStorage.getItem(GUEST_COUNTRY_CONFIRMED_KEY);
    if (!alreadySelected) {
      // ضمان حفظ الكويت افتراضياً حتى لو أغلق النافذة
      if (!localStorage.getItem(GUEST_COUNTRY_STORAGE_KEY)) {
        localStorage.setItem(GUEST_COUNTRY_STORAGE_KEY, '1');
      }
      setIsCountryModalOpen(true);
    }
  }, [authLoading, isAuthenticated]);

  const setGuestCountryId = useCallback((id: number) => {
    setGuestCountryIdState(id);
    setBrowsingCountryId(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(GUEST_COUNTRY_STORAGE_KEY, String(id));
      localStorage.setItem(GUEST_COUNTRY_CONFIRMED_KEY, '1');
    }
  }, []);

  // مزامنة دولة التصفح الافتراضية عند تسجيل دخول المستخدم
  useEffect(() => {
    if (isAuthenticated && user?.countryId) {
      setBrowsingCountryId(Number(user.countryId));
    }
  }, [isAuthenticated, user?.countryId]);

  const activeCountryId = useMemo(() => {
    if (isAuthenticated && user?.countryId) {
      return Number(user.countryId);
    }
    return guestCountryId || 1;
  }, [isAuthenticated, user?.countryId, guestCountryId]);

  const getCountryById = useCallback(
    (id?: number | null): CountryData | undefined => {
      if (!id) return undefined;
      return countries.find((c) => Number(c.id) === Number(id));
    },
    [countries]
  );

  const activeCountry = useMemo(() => {
    return getCountryById(activeCountryId) || countries[0] || DEFAULT_FALLBACK_COUNTRIES[0];
  }, [getCountryById, activeCountryId, countries]);

  const formatApproxCurrency = useCallback(
    (kwdAmount: number, lang?: string): string | null => {
      if (!kwdAmount || isNaN(kwdAmount) || kwdAmount <= 0) return null;
      // نعرض السعر التقريبي فقط إذا كانت الدولة الحالية غير الكويت
      const targetCountry = getCountryById(activeCountryId);
      if (!targetCountry || targetCountry.id === 1 || !targetCountry.rateFromKwd || targetCountry.rateFromKwd === 1) {
        return null;
      }
      const converted = kwdAmount * targetCountry.rateFromKwd;
      const decimals = converted >= 100 ? 0 : 2;
      const formattedNum = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'en-US', {
        maximumFractionDigits: decimals,
      }).format(decimals === 0 ? Math.round(converted) : Number(converted.toFixed(decimals)));
      const symbol = (lang || locale) === 'ar' ? targetCountry.currencySymbolAr : targetCountry.currencyCode;
      return `≈ ${formattedNum} ${symbol}`;
    },
    [activeCountryId, getCountryById, locale]
  );

  const openCountryModal = useCallback(() => setIsCountryModalOpen(true), []);
  const closeCountryModal = useCallback(() => {
    if (typeof window !== 'undefined' && !localStorage.getItem(GUEST_COUNTRY_CONFIRMED_KEY)) {
      localStorage.setItem(GUEST_COUNTRY_STORAGE_KEY, String(guestCountryId || 1));
      localStorage.setItem(GUEST_COUNTRY_CONFIRMED_KEY, '1');
    }
    setIsCountryModalOpen(false);
  }, [guestCountryId]);

  return (
    <CountryContext.Provider
      value={{
        countries,
        isLoadingCountries,
        guestCountryId,
        setGuestCountryId,
        activeCountryId,
        activeCountry,
        browsingCountryId,
        setBrowsingCountryId,
        isCountryModalOpen,
        openCountryModal,
        closeCountryModal,
        getCountryById,
        formatApproxCurrency,
      }}
    >
      {children}

      {/* نافذة اختيار الدولة للزائر */}
      {isCountryModalOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-md rounded-3xl bg-[#111111] border border-zinc-700/80 shadow-2xl overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-[#161616]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30">
                  <Globe className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isRtl ? 'اختر دولة التصفح' : 'Select Browsing Country'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {isRtl ? 'لعرض الإعلانات والمزادات الخاصة بدولتك' : 'To show listings & auctions in your country'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCountryModal}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 max-h-[60vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {countries.map((country) => {
                const isSelected = Number(guestCountryId) === Number(country.id);
                return (
                  <button
                    key={country.id}
                    type="button"
                    onClick={() => {
                      setGuestCountryId(country.id);
                      setIsCountryModalOpen(false);
                    }}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border text-start transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 text-white shadow-md'
                        : 'bg-[#181818] border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:bg-[#202020]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl leading-none">{getCountryFlagEmoji(country.isoCode)}</span>
                      <div>
                        <div className="text-sm font-bold leading-tight">
                          {isRtl ? country.nameAr : country.nameEn}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {isRtl ? country.currencySymbolAr : country.currencyCode}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-[#161616] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setGuestCountryId(guestCountryId || 1);
                  setIsCountryModalOpen(false);
                }}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm transition-colors cursor-pointer"
              >
                {isRtl ? 'متابعة التصفح' : 'Continue Browsing'}
              </button>
            </div>
          </div>
        </div>
      )}
    </CountryContext.Provider>
  );
};

export const useCountry = (): CountryContextType => {
  const ctx = useContext(CountryContext);
  if (!ctx) {
    throw new Error('useCountry must be used within a CountryProvider');
  }
  return ctx;
};
