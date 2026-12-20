import React, { useState, useEffect } from "react";
import Link from "@/compat/Link";
import { useRouter } from "@/compat/navigation";
import { Gavel, Plus, ArrowLeft, Sparkles, RefreshCw } from "lucide-react";
import { SectionDivider } from "@/features/home/components/SectionDivider";
import { AuctionCard } from "./AuctionCard";
import { AuctionCardSkeleton } from "./AuctionCardSkeleton";
import { BidModal } from "./BidModal";
import { CreateAuctionModal } from "./CreateAuctionModal";
import { auctionsService } from "../services/auctionsService";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useCountry } from "@/core/context/CountryContext";
import { useToast } from "@/core/context/ToastContext";
import { useLanguage } from "@/i18n";
import type { AuctionItem } from "../types";

export const AuctionsSection = () => {
  const { isAuthenticated, user, hasActiveSubscription, openSubscriptionModal } = useAuth();
  const { browsingCountryId } = useCountry();
  const { t, isRtl, locale } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeBidAuction, setActiveBidAuction] = useState<AuctionItem | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const handleCreateAuctionClick = () => {
    if (!isAuthenticated) {
      toast.error(
        locale === 'ar' ? 'يرجى تسجيل الدخول أولاً لإضافة مزاد' : 'Please log in to create an auction',
        locale === 'ar' ? 'تسجيل الدخول مطلوب' : 'Login Required'
      );
      router.push('/auth/login');
      return;
    }
    if (!hasActiveSubscription) {
      toast.error(
        locale === 'ar'
          ? 'يجب أن يكون لديك اشتراك باقة فعال لتتمكن من إنشاء مزاد'
          : 'You must have an active subscription plan to create an auction',
        locale === 'ar' ? 'اشتراك باقة مطلوب' : 'Subscription Required'
      );
      openSubscriptionModal();
      return;
    }
    setIsCreateModalOpen(true);
  };

  const fetchAuctions = () => {
    setIsLoading(true);
    auctionsService.getAuctions({ pageNumber: 1, pageSize: 6, isActive: true, countryId: browsingCountryId })
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setAuctions(res.data);
        } else {
          setAuctions([]);
        }
      })
      .catch((err) => {
        console.warn("Failed to fetch auctions:", err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchAuctions();
  }, [browsingCountryId]);

  const handleBidSuccess = (newBid: number) => {
    if (!activeBidAuction) return;
    const currentUserName = user?.fullName || (isRtl ? "أنت" : "You");
    setAuctions((prev) =>
      prev.map((auc) =>
        auc.id === activeBidAuction.id
          ? {
              ...auc,
              currentBid: newBid,
              bidsCount: auc.bidsCount + 1,
              bidsHistory: [
                {
                  id: Date.now(),
                  bidderName: currentUserName,
                  customerName: currentUserName,
                  amount: newBid,
                  time: isRtl ? "الآن" : "Just now",
                },
                ...(auc.bidsHistory || []),
              ],
            }
          : auc
      )
    );
  };

  const isSellerRole =
    user?.role === "StoreOwner" ||
    user?.role === "StableOwner";

  return (
    <section id="auctions" className="w-full py-20 lg:py-28 px-4 sm:px-8 md:px-12 bg-[#F4F8F5] text-black relative overflow-hidden" dir={isRtl ? "rtl" : "ltr"}>
      <div className="max-w-[1620px] mx-auto flex flex-col gap-12 sm:gap-16">
        
        {/* 1. رأس القسم المركزي المعتمد للهوية الرسمية */}
        <div className="flex flex-col items-center justify-center text-center gap-3">
          <span className="text-xl sm:text-2xl lg:text-[30px] font-normal text-black leading-[33px]">
            {t.auctionsSection.badge}
          </span>

          <SectionDivider />

          <h2 className="text-2xl sm:text-3xl lg:text-[40px] font-bold text-black leading-tight max-w-4xl px-2">
            {t.auctionsSection.heading}
          </h2>

          <p className="text-sm sm:text-base text-black max-w-2xl mt-1 leading-relaxed">
            {t.auctionsSection.description}
          </p>
        </div>

        {/* 2. شريط الأزرار والإجراءات */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D3E2D8] pb-6">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-bold text-black">
              {t.auctionsSection.activeAuctions} ({auctions.length})
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* زر إنشاء مزاد للبائعين */}
            {isSellerRole && (
              <button
                type="button"
                onClick={handleCreateAuctionClick}
                className="px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-105 transition-all shadow-[0_4px_15px_rgba(30,44,34,0.08)] flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.auctionsSection.createNewAuction}</span>
              </button>
            )}

            {/* رابط كافة المزادات */}
            <Link
              href="/auctions"
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-black hover:text-black bg-white hover:bg-[#D3E2D8] border border-[#D3E2D8] transition-colors flex items-center gap-1.5"
            >
              <span>{t.auctionsSection.viewAllAuctions}</span>
              <ArrowLeft className={`w-4 h-4 transition-transform ${isRtl ? "" : "rotate-180"}`} />
            </Link>
          </div>
        </div>

        {/* 3. شبكة كروت المزادات */}
        {isLoading && auctions.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-black">
            <RefreshCw className="w-8 h-8 animate-spin text-black" />
            <span className="text-sm">{t.auctionsSection.loadingAuctions}</span>
          </div>
        ) : auctions.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-black">
            <Gavel className="w-10 h-10 text-black" />
            <span className="text-sm">{t.auctionsSection.noActiveAuctions}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {auctions.map((auction) => (
              <AuctionCard
                key={auction.id}
                auction={auction}
                onBidClick={(auc) => setActiveBidAuction(auc)}
                onViewDetails={(auc) => setActiveBidAuction(auc)}
              />
            ))}
          </div>
        )}

        {/* 4. نافذة المزايدة (BidModal) */}
        <BidModal
          isOpen={!!activeBidAuction}
          onClose={() => setActiveBidAuction(null)}
          auction={activeBidAuction}
          onBidSuccess={handleBidSuccess}
          onAuctionAccepted={fetchAuctions}
        />

        {/* 5. نافذة إنشاء المزاد (CreateAuctionModal) */}
        <CreateAuctionModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={fetchAuctions}
        />

      </div>
    </section>
  );
};
