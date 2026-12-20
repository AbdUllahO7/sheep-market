import React from 'react';
import Link from "@/compat/Link";
import { Sparkles, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { TopBar } from '@/features/home/components/TopBar';
import { Navbar } from '@/features/home/components/Navbar';
import { HeroSection } from '@/features/home/components/HeroSection';
import { AudienceBar } from '@/features/home/components/AudienceBar';
import { HomeCategoriesSection } from '@/features/home/components/HomeCategoriesSection';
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
  const { isAuthenticated, hasActiveSubscription, user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F4F8F5] text-black flex flex-col overflow-x-hidden selection:bg-[#D3E2D8] selection:text-black" dir={isRtl ? "rtl" : "ltr"}>
      {/* شريط تنبيه الاشتراك للمستخدم المعتمد الذي لم يشترك بعد */}
      {isAuthenticated && !hasActiveSubscription && (
        <div className="bg-gradient-to-r from-[#E1EBE4] via-[#D3E2D8] to-[#E1EBE4] border-b border-[#D3E2D8]/20 py-2.5 px-4 text-center text-xs sm:text-sm text-black flex items-center justify-center gap-3 relative z-50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-black animate-pulse" />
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
        <div className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/90 transition-all duration-300">
          <Navbar />
        </div>

        {/* القسم الرئيسي (Hero Section) */}
        <HeroSection />

        {/* 3. شريط الفئات العائم (منصة مخصصة لكل الفئات) */}
        <div className="pb-10 bg-[#F4F8F5]">
          <AudienceBar />
        </div>

        {/* 3.5 قسم التصنيفات السريعة (المنتجات / المزادات) */}
        <div className="bg-[#F4F8F5]">
          <HomeCategoriesSection />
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
  return <HomeContent />;
}
