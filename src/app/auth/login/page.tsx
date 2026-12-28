import React, { useState } from 'react';
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { useRouter } from "@/compat/navigation";
import { Lock, Phone, Eye, EyeOff, ArrowLeft, ArrowRight, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useCountry, getCountryFlagEmoji, type CountryData } from '@/core/context/CountryContext';
import { useLanguage } from '@/i18n';
import { AuthLanguageSwitch } from '@/features/auth/components/AuthLanguageSwitch';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading: authLoading } = useAuth();
  const { countries, guestCountryId } = useCountry();
  const { t, isRtl, locale } = useLanguage();

  const [selectedCountryId, setSelectedCountryId] = useState<number>(guestCountryId || 1);
  const selectedCountry: CountryData =
    countries.find((c) => Number(c.id) === Number(selectedCountryId)) || countries[0];
  const [phoneNumberOnly, setPhoneNumberOnly] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!phoneNumberOnly.trim()) {
      setErrorMessage(locale === 'ar' ? 'يرجى إدخال رقم الهاتف' : 'Please enter your phone number');
      return;
    }

    if (!password) {
      setErrorMessage(locale === 'ar' ? 'يرجى إدخال كلمة المرور' : 'Please enter your password');
      return;
    }

    let cleanPhone = phoneNumberOnly.trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');
    if (cleanPhone.startsWith('0') && cleanPhone.length > selectedCountry.phoneLength) {
      cleanPhone = cleanPhone.substring(1);
    }
    const fullPhoneNumber = `${selectedCountry.phoneCode}${cleanPhone}`;

    setIsSubmitting(true);
    const res = await login(fullPhoneNumber, password);
    setIsSubmitting(false);

    if (res.status === 'pending_otp') {
      sessionStorage.setItem('pending_verify_phone', fullPhoneNumber);
      sessionStorage.setItem('pending_verify_password', password);
      router.push('/auth/register?step=2');
      return;
    }

    if (!res.success) {
      setErrorMessage(
        res.message || (locale === 'ar' ? 'بيانات الدخول غير صحيحة، يرجى المحاولة مرة أخرى' : 'Invalid credentials, please try again')
      );
      return;
    }

    // دخول مباشر للصفحة الرئيسية دون اشتراط اشتراك أو توثيق مسبق
    router.push('/');
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F4F8F5] text-black flex flex-col justify-between relative overflow-hidden font-sans selection:bg-[#D3E2D8] selection:text-black"
    >
      {/* خلفيات ضوئية فخمة لعلامة سوق الغنم */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#EAF2EC] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-[#D3E2D8]/60 rounded-full blur-3xl pointer-events-none" />

      {/* الرأس: شعار سوق الغنم + محدد اللغة + رابط التسجيل */}
      <header className="relative z-20 w-full py-6 px-6 sm:px-12 flex items-center justify-between border-b border-[#D3E2D8] bg-[#F4F8F5]/90 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <div className="relative h-12 w-36 sm:w-44">
            <Image
              src="/Sheep/logo.png"
              alt="سوق الغنم"
              fill
              priority
              className={`object-contain ${isRtl ? 'object-right' : 'object-left'}`}
            />
          </div>
        </Link>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* محدد اللغة التفاعلي */}
          <AuthLanguageSwitch />

          <Link
            href="/auth/register"
            className="text-xs sm:text-sm font-bold text-black bg-[#E1EBE4] hover:bg-[#C5D9CC] border border-[#A7C4B0] px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shadow-sm"
          >
            <span>{t.auth.register}</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* الحاوية المركزية لتسجيل الدخول */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div
          className="w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-2xl border border-[#B8CEC0] p-6 sm:p-10 shadow-2xl transition-all duration-300"
          style={{
            boxShadow: '0 25px 60px rgba(30,44,34,0.12), 0 0 30px rgba(30,44,34,0.08)',
          }}
        >
          {/* العنوان الترحيبي */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#E1EBE4] border border-[#A7C4B0] text-black mb-3">
              <ShieldCheck className="w-4 h-4 text-black" />
              <span>{t.auth.officialPlatform}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-black tracking-wide">
              {t.auth.loginTitle}
            </h1>
            <p className="text-xs sm:text-sm text-black font-medium mt-2 leading-relaxed">
              {t.auth.loginSubtitle}
            </p>
          </div>

          {/* تنبيه الخطأ */}
          {errorMessage && (
            <div className="mb-6 p-3.5 rounded-2xl bg-red-100 border border-red-500/50 text-black text-xs sm:text-sm font-medium flex items-start gap-2.5 animate-fade-in shadow-lg">
              <AlertCircle className="w-5 h-5 text-black shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* نموذج الدخول */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* حقل رقم الهاتف مع كود الدولة الخليجية */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-black mb-2">
                {t.auth.phoneNumber}
              </label>
              <div className="relative flex items-center rounded-2xl bg-[#EAF2EC] border border-[#B8CEC0] focus-within:border-[#496050] focus-within:ring-2 focus-within:ring-white/20 transition-all overflow-hidden shadow-inner">
                {/* قائمة اختيار الدولة */}
                <div
                  className={`flex items-center gap-1.5 px-3.5 py-3.5 ${
                    isRtl ? 'border-l' : 'border-r'
                  } border-[#B8CEC0] bg-[#D3E2D8] shrink-0`}
                >
                  <span className="text-base">{getCountryFlagEmoji(selectedCountry.isoCode)}</span>
                  <select
                    value={selectedCountry.id}
                    onChange={(e) => setSelectedCountryId(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-black focus:outline-none cursor-pointer pr-1"
                  >
                    {countries.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#E1EBE4] text-black py-1 font-sans">
                        {c.phoneCode} ({locale === 'ar' ? c.nameAr : c.nameEn})
                      </option>
                    ))}
                  </select>
                </div>

                {/* حقل الإدخال */}
                <div className="relative flex-1 flex items-center">
                  <input
                    type="tel"
                    dir="ltr"
                    value={phoneNumberOnly}
                    onChange={(e) => setPhoneNumberOnly(e.target.value.replace(/\D/g, ''))}
                    placeholder="50000000"
                    className="w-full bg-transparent px-4 py-3.5 text-sm font-semibold text-black placeholder:text-black/55 focus:outline-none text-left"
                    autoComplete="tel"
                  />
                  <Phone className={`w-4 h-4 text-black ${isRtl ? 'ml-3.5' : 'mr-3.5'} shrink-0`} />
                </div>
              </div>
            </div>

            {/* حقل كلمة المرور */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-semibold text-black hover:text-black underline underline-offset-2 transition-colors"
                >
                  {t.auth.forgotPassword}
                </Link>
                <label className="text-xs sm:text-sm font-bold text-black">
                  {t.auth.password}
                </label>
              </div>
              <div className="relative flex items-center rounded-2xl bg-[#EAF2EC] border border-[#B8CEC0] focus-within:border-[#496050] focus-within:ring-2 focus-within:ring-white/20 transition-all shadow-inner">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-3.5 text-black hover:text-black transition-colors"
                  aria-label="Toggle password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-black" />}
                </button>
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent px-3 py-3.5 text-sm font-semibold text-black placeholder:text-black/55 focus:outline-none text-left"
                  autoComplete="current-password"
                />
                <Lock className={`w-4 h-4 text-black ${isRtl ? 'ml-3.5' : 'mr-3.5'} shrink-0`} />
              </div>
            </div>

            {/* زر تسجيل الدخول */}
            <button
              type="submit"
              disabled={isSubmitting || authLoading}
              className="w-full py-4 px-4 rounded-2xl text-sm font-black text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] border border-[#7D9B86] hover:border-[#496050] shadow-2xl hover:shadow-[0_0_25px_rgba(30,44,34,0.08)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2 tracking-wide"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-[#B8CEC0] border-t-white animate-spin"></div>
                  <span className="font-bold">{locale === 'ar' ? 'جاري تسجيل الدخول...' : 'Signing in...'}</span>
                </>
              ) : (
                <>
                  <span>{t.auth.login}</span>
                  <ArrowIcon className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* التوجيه للتسجيل */}
          <div className="mt-8 pt-6 border-t border-[#D3E2D8] text-center">
            <p className="text-xs sm:text-sm text-black font-medium">
              {t.auth.noAccount}{' '}
              <Link
                href="/auth/register"
                className="font-bold text-black underline underline-offset-4 hover:text-black transition-colors ml-1 mr-1"
              >
                {t.auth.registerNewAccount}
              </Link>
            </p>
          </div>
        </div>
      </main>

      {/* التذييل */}
      <footer className="relative z-10 w-full py-4 text-center text-xs text-black border-t border-[#D3E2D8] bg-white/90">
        {t.footer.rights}
      </footer>
    </div>
  );
}
