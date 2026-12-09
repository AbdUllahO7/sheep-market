import React from 'react';
import { TopBar } from '@/features/home/components/TopBar';
import { Navbar } from '@/features/home/components/Navbar';
import { Footer } from '@/features/home/components/Footer';
import { ProductsSection } from '@/features/listings';
import { BackToTop } from '@/core/components/BackToTop';
import { useLanguage } from '@/i18n';

export default function ProductsPage() {
  const { isRtl } = useLanguage();

  return (
    <div
      className="min-h-screen bg-[#070D09] text-white flex flex-col overflow-x-hidden selection:bg-[#496050] selection:text-white"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* 1. الشريط العلوي */}
      <TopBar />

      {/* 2. شريط التنقل المثبت */}
      <div className="sticky top-0 z-40 w-full backdrop-blur-xl bg-black/75 transition-all duration-300 border-b border-zinc-900">
        <Navbar />
      </div>

      {/* 3. قسم المنتجات وسوق الغنم الرئيسي */}
      <main className="flex-1 py-10">
        <ProductsSection />
      </main>

      {/* 4. تذييل الصفحة وزر العودة للأعلى */}
      <Footer />
      <BackToTop />
    </div>
  );
}
