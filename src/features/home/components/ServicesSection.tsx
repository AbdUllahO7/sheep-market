import React from 'react';
import Link from "@/compat/Link";
import Image from "@/compat/Image";
import { useLanguage } from '@/i18n';
import { SectionDivider } from './SectionDivider';
import { useServices } from '../hooks/useServices';

export const ServicesSection = () => {
  const { t } = useLanguage();
  const { services, isLoading } = useServices();

  return (
    <section id="services" className="w-full py-20 lg:py-28 px-4 sm:px-8 md:px-12 bg-[#070D09] text-white relative overflow-hidden">
      <div className="max-w-[1550px] mx-auto flex flex-col gap-14 lg:gap-18">
        
        {/* 1. رأس القسم المركزي (خدماتنا & كل ما تحتاجه في مكان واحد لإدارة وبيع وشراء الغنم) */}
        <div className="flex flex-col items-center justify-center text-center gap-3">
          <span className="text-xl sm:text-2xl lg:text-3xl font-normal text-white">
            {t.servicesSection.badge}
          </span>
          
          {/* الخط الزخرفي مع المعين المركزي المعتمد من فيجما */}
          <SectionDivider />

          <h2 className="text-2xl sm:text-3xl lg:text-[40px] font-bold text-white leading-tight max-w-3xl">
            {t.servicesSection.heading}
          </h2>
        </div>

        {/* 2. شبكة كروت الخدمات الأربعة مع خلفية الدائرة المضيئة للأيقونات */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-8">
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="relative bg-[#111C15] border border-[#24362A] rounded-[28px] p-6 pt-16 flex flex-col items-center text-center animate-pulse"
                >
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full bg-[#1E2C22] border-[6px] border-[#070D09]" />
                  <div className="h-6 w-3/4 bg-[#1E2C22] rounded mt-2 mb-4" />
                  <div className="h-4 w-full bg-[#1E2C22]/60 rounded mb-2" />
                  <div className="h-4 w-5/6 bg-[#1E2C22]/60 rounded" />
                </div>
              ))
            : services.map((service) => (
                <div
                  key={service.id}
                  className="relative bg-[#111C15] border border-[#24362A] hover:border-[#7D9B86]/70 rounded-[28px] p-6 pt-16 flex flex-col items-center text-center transition-all duration-300 transform hover:-translate-y-2 shadow-2xl group"
                  style={{
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.7)',
                  }}
                >
                  {/* الدائرة العائمة العلوية مع خلفية متدرجة تبرز الأيقونة بوضوح */}
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full border-[6px] border-[#070D09] bg-gradient-to-b from-[#FFFFFF] via-[#F4F8F5] to-[#D3E2D8] p-3.5 shadow-2xl group-hover:scale-110 group-hover:from-white group-hover:to-[#E1EBE4] transition-all duration-300 flex items-center justify-center">
                    <div className="relative w-full h-full flex items-center justify-center">
                      <Image
                        src={service.iconSrc || '/Sheep/sheep-home.svg'}
                        alt={service.title}
                        fill
                        className="object-contain p-0.5"
                      />
                    </div>
                  </div>

                  {/* عنوان الخدمة من الـ API */}
                  <h3 className="text-xl sm:text-2xl font-bold text-white pt-2 leading-snug group-hover:text-white transition-colors">
                    {service.title}
                  </h3>

                  {/* وصف الخدمة من الـ API */}
                  <p className="text-sm sm:text-base text-[#D3E2D8] font-normal leading-relaxed pt-3 max-w-[260px]">
                    {service.description}
                  </p>

                  {/* التمييز المطلوب: البث المباشر حصرياً للتطبيق، والمزادات مرتبطة بالصفحة */}
                  {service.id === "streaming" && (
                    <a
                      href="#download-app"
                      className="mt-3.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-400/10 text-emerald-300 border border-emerald-400/20 hover:bg-emerald-400/20 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <span>📱 متاح حصرياً عبر تطبيق الجوال</span>
                    </a>
                  )}

                  {service.id === "auctions" && (
                    <Link
                      href="/auctions"
                      className="mt-3.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/20 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <span>⚡ دخول المزادات المباشرة</span>
                    </Link>
                  )}
                </div>
              ))}
        </div>

        {/* 3. مؤشر الكاروسيل السفلي (Pill Indicator) */}
        <div className="flex items-center justify-center gap-2 pt-2">
          <div className="w-8 h-1.5 rounded-full bg-[#D3E2D8]" />
          <div className="w-1.5 h-1.5 rounded-full bg-[#496050]" />
          <div className="w-1.5 h-1.5 rounded-full bg-[#496050]" />
        </div>

      </div>
    </section>
  );
};
