import React, { useState, useEffect } from "react";
import Image from "@/compat/Image";
import Link from "@/compat/Link";
import { usePathname } from "@/compat/navigation";
import { Menu, X, User as UserIcon, LogOut, Sparkles, ShieldCheck, Gavel, Wallet, Trash2, Globe } from "lucide-react";
import { useLanguage } from "@/i18n";
import { useTheme } from "@/core/hooks/useTheme";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useCountry, getCountryFlagEmoji } from "@/core/context/CountryContext";
import { WalletModal } from "@/features/wallet/components/WalletModal";
import { DeleteAccountModal } from "@/features/auth/components/DeleteAccountModal";

interface NavbarProps {
  onOpenSubscription?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenSubscription }) => {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(
    pathname?.startsWith("/products")
      ? "products"
      : pathname?.startsWith("/auctions")
      ? "auctions"
      : "home"
  );
  const { t, isRtl, locale } = useLanguage();
  const { isDark } = useTheme();
  const { user, isAuthenticated, hasActiveSubscription, logout } = useAuth();
  const { activeCountry, openCountryModal } = useCountry();

  const navLinks = [
    { id: "home", label: t.navbar.home, href: "/#home" },
    { id: "products", label: locale === "ar" ? "السوق" : "Market", href: "/products" },
    { id: "auctions", label: locale === "ar" ? "المزادات" : "Auctions", href: "/auctions" },
    { id: "about", label: t.navbar.about, href: "/#about" },
    { id: "services", label: t.navbar.services, href: "/#services" },
    { id: "blog", label: t.navbar.blog, href: "/#blog" },
    { id: "contact", label: t.navbar.contactUs, href: "/#contact" },
  ];

  useEffect(() => {
    const handleInsufficientBalance = () => {
      setIsWalletModalOpen(true);
    };
    window.addEventListener("horses:insufficient_balance", handleInsufficientBalance);
    window.addEventListener("horses:open_wallet", handleInsufficientBalance);
    return () => {
      window.removeEventListener("horses:insufficient_balance", handleInsufficientBalance);
      window.removeEventListener("horses:open_wallet", handleInsufficientBalance);
    };
  }, []);

  useEffect(() => {
    if (pathname?.startsWith("/products")) {
      setActiveSection("products");
      return;
    }
    if (pathname?.startsWith("/auctions")) {
      setActiveSection("auctions");
      return;
    }

    if (pathname !== "/") {
      setActiveSection("");
      return;
    }

    const handleScroll = () => {
      const sections = ["home", "products", "about", "services", "auctions", "reviews", "blog", "contact"];
      const scrollPosition = window.scrollY + 200;

      for (const sectionId of sections) {
        const element = document.getElementById(sectionId);
        if (element) {
          const top = element.offsetTop;
          const height = element.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(sectionId);
            break;
          }
        }
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [pathname]);

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "Customer":
        return t.navbar.roles?.customer || (isRtl ? "مشتري" : "Buyer");
      case "StoreOwner":
        return t.navbar.roles?.storeOwner || (isRtl ? "صاحب متجر" : "Store");
      case "StableOwner":
        return t.navbar.roles?.stableOwner || (isRtl ? "صاحب إسطبل" : "Stable");
      case "Advertiser":
        return t.navbar.roles?.advertiser || (isRtl ? "معلن" : "Advertiser");
      default:
        return t.navbar.roles?.member || (isRtl ? "عضو معتمد" : "Member");
    }
  };

  return (
    <nav className="w-full relative z-40 px-3 sm:px-6 md:px-8 lg:px-10 pt-3 pb-2">
      <div
        className="max-w-[1440px] mx-auto rounded-2xl bg-white/95 backdrop-blur-md px-4 sm:px-5 lg:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3 xl:gap-6 border shadow-2xl transition-all duration-300"
        style={{
          borderColor: "rgba(209, 209, 209, 0.25)",
          boxShadow: "0 8px 30px rgba(30,44,34,0.12)",
        }}
      >
        {/* الشعار */}
        <div className="flex items-center flex-shrink-0">
          <Link href="/" className="flex items-center cursor-pointer">
            <div className="relative h-9 w-24 sm:h-11 sm:w-32">
              <Image
                src={isDark ? "/Sheep/logo-white.png" : "/Sheep/logo.png"}
                alt="سوق الغنم"
                fill
                priority
                className={`object-contain ${isRtl ? "object-right" : "object-left"}`}
              />
            </div>
          </Link>
        </div>

        {/* روابط التنقل في المنتصف */}
        <div className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-6 flex-shrink-0">
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <Link
                key={link.id}
                href={link.href}
                className={`relative py-1 text-xs xl:text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
                  isActive ? "text-black font-bold" : "text-black hover:text-black"
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    className="absolute -bottom-2 left-0 right-0 h-0.5 rounded-full bg-[#D3E2D8]"
                    style={{
                      boxShadow: "0 0 8px rgba(209, 209, 209, 0.8)",
                    }}
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* الجانب الأيسر: زر الباقة وحساب المستخدم والمحفظة */}
        <div className="hidden md:flex items-center gap-2 xl:gap-2.5 flex-shrink-0">
          {/* شارة الدولة (تفتح نافذة الاختيار للزائر، وتعرض دولة الحساب للمسجل) */}
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) openCountryModal();
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border border-[#333333] bg-[#141414] text-[#D1D1D1] flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              !isAuthenticated ? "hover:border-amber-400/60 hover:text-white cursor-pointer" : "cursor-default opacity-90"
            }`}
            title={
              isAuthenticated
                ? (isRtl ? "دولة الحساب" : "Account Country")
                : (isRtl ? "تغيير دولة التصفح" : "Change Browsing Country")
            }
          >
            <span className="text-sm leading-none">{getCountryFlagEmoji(activeCountry.isoCode)}</span>
            <span className="hidden xl:inline">{isRtl ? activeCountry.nameAr : activeCountry.nameEn}</span>
            {!isAuthenticated && <Globe className="w-3 h-3 text-amber-400" />}
          </button>

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2 xl:gap-2.5 flex-shrink-0">
              {/* زر المحفظة السريعة */}
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(true)}
                className="px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-bold text-black hover:text-black bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#B8CEC0] hover:border-[#496050] transition-all flex items-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap flex-shrink-0"
                title={t.navbar.walletTitle || (isRtl ? "المحفظة والرصيد" : "Wallet")}
              >
                <Wallet className="w-3.5 h-3.5 text-black flex-shrink-0" />
                <span className="whitespace-nowrap">{t.navbar.wallet || (isRtl ? "المحفظة" : "Wallet")}</span>
              </button>

              {/* زر تفعيل الاشتراك إذا لم يشترك (ينقل لصفحة الدفع المستقلة) */}
              {!hasActiveSubscription && (
                <Link
                  href="/auth/subscription-payment"
                  className="px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] border border-[#D3E2D8]/40 hover:border-[#496050] shadow-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap flex-shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-black animate-pulse flex-shrink-0" />
                  <span className="whitespace-nowrap">{t.navbar.activatePlan || (isRtl ? "تفعيل الاشتراك" : "Activate Plan")}</span>
                </Link>
              )}

              {/* شارة المستخدم والدور ورابط صفحة حالة التوثيق */}
              <Link
                href="/auth/pending-approval"
                className="flex items-center gap-2 px-2.5 xl:px-3 py-1.5 rounded-xl bg-[#EAF2EC] hover:bg-[#D3E2D8] border border-[#C5D9CC] transition-colors cursor-pointer flex-shrink-0 max-w-[130px] xl:max-w-[170px]"
                title={isRtl ? "حالة توثيق الحساب والاشتراك" : "Account Verification & Subscription Status"}
              >
                <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-full bg-[#E1EBE4] border border-[#D3E2D8] flex items-center justify-center text-black text-xs font-bold flex-shrink-0">
                  {user.fullName ? user.fullName[0] : "خ"}
                </div>
                <div className={`flex flex-col min-w-0 ${isRtl ? "text-start" : "text-left"}`}>
                  <span className="text-xs font-bold text-black leading-tight truncate block">
                    {user.fullName}
                  </span>
                  <span className="text-[10px] text-black font-semibold whitespace-nowrap block truncate">
                    {getRoleBadge(user.role)}
                  </span>
                </div>
              </Link>

              {/* زر الخروج */}
              <button
                type="button"
                onClick={() => logout()}
                className="p-1.5 xl:p-2 rounded-xl text-black hover:text-black hover:bg-red-500/10 transition-colors cursor-pointer flex-shrink-0"
                title={t.navbar.logout || (isRtl ? "تسجيل الخروج" : "Logout")}
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* زر حذف الحساب نهائياً */}
              <button
                type="button"
                onClick={() => setIsDeleteAccountOpen(true)}
                className="p-1.5 xl:p-2 rounded-xl text-black hover:text-black hover:bg-red-500/10 transition-colors cursor-pointer flex-shrink-0"
                title={isRtl ? "حذف الحساب نهائياً" : "Delete Account"}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-shrink-0">
              <Link
                href="/auth/login"
                className="px-3 xl:px-4 py-2 rounded-xl text-xs font-bold text-black hover:bg-[#D3E2D8] transition-colors whitespace-nowrap"
              >
                {t.navbar.login || (isRtl ? "تسجيل الدخول" : "Login")}
              </Link>
              <Link
                href="/auth/register"
                className="px-3 xl:px-4 py-2 rounded-xl text-xs font-bold text-black bg-[#FACC15] hover:bg-[#FDE047] transition-all shadow-md whitespace-nowrap"
              >
                {t.navbar.register || (isRtl ? "حساب جديد" : "Register")}
              </Link>
            </div>
          )}
        </div>

        {/* زر القائمة للشاشات الصغيرة */}
        <div className="lg:hidden flex items-center">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl text-black hover:text-black hover:bg-[#D3E2D8] transition-colors"
            aria-label="Toggle Menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* قائمة الجوال المنسدلة */}
      {isMobileMenuOpen && (
        <div className="lg:hidden mt-2 max-w-7xl mx-auto rounded-2xl bg-white border border-[#D3E2D8] p-4 flex flex-col gap-3 shadow-2xl">
          {navLinks.map((link) => (
            <Link
              key={link.id}
              href={link.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2 px-3 rounded-lg text-sm font-semibold text-black hover:text-black hover:bg-[#E1EBE4] transition-colors"
            >
              {link.label}
            </Link>
          ))}

          {isAuthenticated && user ? (
            <div className="pt-2 border-t border-[#D3E2D8] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsWalletModalOpen(true);
                }}
                className="py-2 px-3 rounded-lg text-sm font-semibold text-black bg-[#E1EBE4] hover:bg-[#D3E2D8] border border-[#C5D9CC] flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-black" />
                  <span>{t.navbar.walletTitle || (isRtl ? "المحفظة والرصيد" : "My Wallet")}</span>
                </div>
              </button>

              <Link
                href="/auth/pending-approval"
                onClick={() => setIsMobileMenuOpen(false)}
                className="py-2 px-3 rounded-lg text-sm font-semibold text-black hover:text-black bg-[#E1EBE4] hover:bg-[#D3E2D8] border border-[#C5D9CC] flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-black" />
                  <span>{isRtl ? "حالة التوثيق ومستندات الحساب" : "Verification Status & Documents"}</span>
                </div>
              </Link>

              {!hasActiveSubscription && (
                <Link
                  href="/auth/subscription-payment"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-4 rounded-xl text-xs font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] border border-emerald-400/40 flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>{t.navbar.activatePlan || (isRtl ? "استكمال الدفع وتفعيل الاشتراك" : "Complete Payment & Activate")}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  logout();
                }}
                className="py-2 px-3 rounded-lg text-sm font-semibold text-black hover:bg-red-500/10 flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.navbar.logout || (isRtl ? "تسجيل الخروج" : "Logout")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsDeleteAccountOpen(true);
                }}
                className="py-2 px-3 rounded-lg text-xs font-semibold text-black hover:text-black hover:bg-red-500/10 flex items-center gap-2 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isRtl ? "حذف الحساب نهائياً" : "Delete Account"}</span>
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#D3E2D8] flex items-center gap-2">
              <Link
                href="/auth/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex-1 py-2.5 px-3 rounded-xl text-center text-xs font-bold text-black bg-[#E1EBE4] hover:bg-[#D3E2D8] transition-colors"
              >
                {t.navbar.login || (isRtl ? "تسجيل الدخول" : "Login")}
              </Link>
              <Link
                href="/auth/register"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex-1 py-2.5 px-3 rounded-xl text-center text-xs font-bold text-black bg-[#FACC15] hover:bg-[#FDE047] transition-colors"
              >
                {t.navbar.register || (isRtl ? "حساب جديد" : "Register")}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* نافذة المحفظة الإلكترونية */}
      <WalletModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
      />

      {/* نافذة حذف الحساب */}
      <DeleteAccountModal
        isOpen={isDeleteAccountOpen}
        onClose={() => setIsDeleteAccountOpen(false)}
      />
    </nav>
  );
};
