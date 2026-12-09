import React from 'react';
import Link from "@/compat/Link";
import { Sparkles, ArrowLeft } from 'lucide-react';
import { AuthGuard } from '@/features/auth/components/AuthGuard';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { TopBar } from '@/features/home/components/TopBar';
import { Navbar } from '@/features/home/components/Navbar';
import { HeroSection } from '@/features/home/components/HeroSection';
import { AudienceBar } from '@/features/home/components/AudienceBar';
import { AboutSection } from '@/features/home/components/AboutSection';
import { ServicesSection } from '@/features/home/components/ServicesSection';
import { WhyUsSection } from '@/features/home/components/WhyUsSection';
import { AuctionsSection } from '@/features/auctions/components/AuctionsSection';
import { AppDownloadSection } from '@/features/home/components/AppDownloadSection';
import { RandomAdBanner } from '@/features/ads';
import { CustomerReviewsSection } from '@/features/home/components/CustomerReviewsSection';
import { BlogSection } from '@/features/home/components/BlogSection';
import { ContactSection } from '@/features/home/components/ContactSection';
import { Footer } from '@/features/home/components/Footer';

function HomeContent() {
  const { t, isRtl } = useLanguage();
  const { hasActiveSubscription, user } = useAuth();

  return (
    <div className="min-h-screen bg-[#070D09] text-white flex flex-col overflow-x-hidden selection:bg-[#496050] selection:text-white" dir={isRtl ? "rtl" : "ltr"}>
      {/* شريط تنبيه الاشتراك للمستخدم المعتمد الذي لم يشترك بعد */}
      {!hasActiveSubscription && (
        <div className="bg-gradient-to-r from-[#19291E] via-[#1E2C22] to-[#19291E] border-b border-[#D3E2D8]/20 py-2.5 px-4 text-center text-xs sm:text-sm text-[#D3E2D8] flex items-center justify-center gap-3 relative z-50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-300 animate-pulse" />
            <span>
              {t.homePage.welcomePrefix} {user?.fullName || t.homePage.defaultUser}{t.homePage.subscriptionBannerMessage}
            </span>
          </div>
          <Link
            href="/auth/subscription-payment"
            className="px-3 py-1 rounded-lg text-xs font-bold text-black bg-white hover:bg-[#D3E2D8] transition-all flex items-center gap-1 shadow-md cursor-pointer"
          >
            <span>{t.homePage.viewPlan}</span>
            <ArrowLeft className={`w-3.5 h-3.5 ${isRtl ? "" : "rotate-180"}`} />
          </Link>
        </div>
      )}

      {/* 1. الشريط العلوي المعتمد (TopBar) */}
      <TopBar />

      {/* 2. الحاوية المشتركة للهيرو وشريط التنقل العائم فوق الصورة تماماً كما في فيجما */}
      <div className="relative w-full">
        {/* شريط التنقل الزجاجي الذكي المثبت (Sticky Glassmorphic Header) */}
        <div className="sticky top-0 z-40 w-full backdrop-blur-xl bg-black/75 transition-all duration-300">
          <Navbar />
        </div>

        {/* القسم الرئيسي (Hero Section) */}
        <HeroSection />

        {/* 3. شريط الفئات العائم (منصة مخصصة لكل الفئات) */}
        <div className="pb-16 bg-[#070D09]">
          <AudienceBar />
        </div>
      </div>

      {/* 4. قسم من نحن (About Us Section) */}
      <AboutSection />

      {/* 5. قسم خدماتنا (Services Section) */}
      <ServicesSection />

      {/* 6. قسم لماذا تختارنا (Why Us Section) */}
      <WhyUsSection />

      {/* بانر الإعلان الترويجي الذكي في حال وجود إعلان نشط (GET /api/Ads/GetRandomAd) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full my-4">
        <RandomAdBanner />
      </div>

      {/* 7. قسم المزادات المباشرة (Auctions Section) */}
      <AuctionsSection />

      {/* 8. قسم تحميل التطبيق (App Download Section) */}
      <AppDownloadSection />

      {/* 8. قسم آراء العملاء (Customer Reviews Section) */}
      <CustomerReviewsSection />

      {/* 9. قسم المدونة (Blog Section) */}
      <BlogSection />

      {/* 10. قسم تواصل معنا (Contact Us Section) */}
      <ContactSection />

      {/* 11. تذييل الصفحة (Footer) */}
      <Footer />
    </div>
  );
}

export default function HomePage() {
  return (
    <AuthGuard>
      <HomeContent />
    </AuthGuard>
  );
}
