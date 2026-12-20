import React, { useState } from "react";
import Image from "@/compat/Image";
import { Gavel, MapPin, ArrowUpRight, ShieldCheck, Clock, Share2, Flame } from "lucide-react";
import type { AuctionItem } from "../types";
import { useAuctionCountdown } from "../hooks/useAuctionCountdown";
import { HighlightText } from "@/core/components/HighlightText";
import { useCountry } from "@/core/context/CountryContext";
import { useToast } from "@/core/context/ToastContext";
import { useLanguage } from "@/i18n";

interface AuctionCardProps {
  auction: AuctionItem;
  searchHighlight?: string;
  onBidClick: (auction: AuctionItem) => void;
  onViewDetails?: (auction: AuctionItem) => void;
}

export const AuctionCard: React.FC<AuctionCardProps> = ({
  auction,
  searchHighlight,
  onBidClick,
  onViewDetails,
}) => {
  const { toast } = useToast();
  const { t, isRtl, locale } = useLanguage();
  const { formatApproxCurrency } = useCountry();
  const [imgSrc, setImgSrc] = useState(auction.coverImage || "/Sheep/hero.png");
  const [isCopied, setIsCopied] = useState(false);

  const countdown = useAuctionCountdown(auction.endTime);

  const statusNum = Number(auction.status ?? 2);
  const isServerEnded = statusNum === 3 || statusNum === 4;
  // إذا كان المزاد نشطاً بحسب الخادم (statusNum === 2)، فهو مباشر الآن ولا يُعتبر منتهياً إلا إذا أغلقت الإدارة المزاد رسمياً أو تغيرت حالته
  const isEnded = isServerEnded || (statusNum !== 2 && countdown.isEnded);
  const isLive = !isServerEnded && statusNum === 2;

  const currentPrice = auction.currentPrice || auction.currentBid || auction.startingPrice;
  const startPrice = auction.startPrice || auction.startingPrice;

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = typeof window !== 'undefined'
      ? `${window.location.origin}/auctions?id=${auction.id}`
      : `https://sheep.market/auctions?id=${auction.id}`;

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setIsCopied(true);
        toast.success(t.auctionsSection.shareSuccess, isRtl ? "تم النسخ" : "Copied");
        setTimeout(() => setIsCopied(false), 2000);
        return;
      } catch {}
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: auction.title,
          text: isRtl
            ? `مزاد غنم: ${auction.title} - السومة الحالية ${currentPrice} ${auction.currency}`
            : `Sheep Auction: ${auction.title} - Current Bid ${currentPrice} ${auction.currency}`,
          url: shareUrl,
        });
      } catch {}
    }
  };

  return (
    <div
      className="group relative bg-white border border-[#D3E2D8] hover:border-emerald-400/50 rounded-[26px] overflow-hidden transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between select-none shadow-xl hover:shadow-[0_12px_40px_rgba(52,211,153,0.12)]"
      style={{
        boxShadow: "0 10px 30px rgba(30,44,34,0.12)",
      }}
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* 1. حاوية الصورة العلوية */}
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-[#EAF2EC]">
        <Image
          src={imgSrc}
          alt={auction.title}
          fill
          priority
          onError={() => setImgSrc("/Sheep/hero.png")}
          className="object-cover group-hover:scale-105 transition-transform duration-700"
        />

        {/* تدرج داكن سفلي على الصورة */}
        <div className="absolute inset-0 bg-gradient-to-t from-white/90 via-transparent to-white/20 pointer-events-none" />

        {/* شارة الحالة والعداد التنازلي الحي */}
        <div className="absolute top-3.5 end-3.5 z-10 flex flex-col gap-1.5 items-end">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold backdrop-blur-md border shadow-lg bg-white/90 border-[#D3E2D8]">
            {isLive ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-black">{t.auctionsSection.liveNow}</span>
              </>
            ) : isEnded ? (
              <span className="text-black">{t.auctionsSection.endedAuction}</span>
            ) : (
              <span className="text-black">{t.auctionsSection.upcomingAuction}</span>
            )}
          </div>

          {/* العداد التنازلي اللحظي للمزادات المباشرة */}
          {isLive && auction.endTime && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold backdrop-blur-md border shadow-lg transition-all ${
                countdown.isUrgent
                  ? "bg-rose-100 border-rose-500/60 text-black animate-pulse"
                  : "bg-white/90 border-emerald-500/30 text-black"
              }`}
              title={isRtl ? "الوقت المتبقي لانتهاء المزاد" : "Time remaining"}
            >
              {countdown.isUrgent ? (
                <Flame className="w-3 h-3 text-black animate-bounce" />
              ) : (
                <Clock className="w-3 h-3 text-black" />
              )}
              <span>{countdown.formattedTime}</span>
            </div>
          )}
        </div>

        {/* شارة عدد السومات وزر المشاركة */}
        <div className="absolute top-3.5 start-3.5 z-10 flex items-center gap-1.5">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md bg-white/90 border border-[#D3E2D8] text-black">
            <Gavel className="w-3.5 h-3.5 text-black" />
            <span>{auction.bidsCount || auction.bidsHistory?.length || 0} {t.auctionsSection.bidsCount}</span>
          </div>

          {/* زر نسخ ومشاركة الرابط */}
          <button
            type="button"
            onClick={handleShare}
            className={`p-1.5 rounded-full backdrop-blur-md border transition-all cursor-pointer ${
              isCopied
                ? "bg-emerald-500/80 border-emerald-400 text-black scale-110"
                : "bg-white/90 border-[#D3E2D8] text-black hover:text-black hover:bg-white/90 hover:scale-105"
            }`}
            title={isRtl ? "مشاركة ونسخ رابط المزاد" : "Share & copy link"}
            aria-label={isRtl ? "مشاركة ونسخ رابط المزاد" : "Share & copy link"}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* اسم البائع */}
        {auction.sellerName && (
          <div className="absolute bottom-3 start-3 z-10 flex items-center gap-1.5 text-xs text-black drop-shadow-md">
            <ShieldCheck className="w-4 h-4 text-black shrink-0" />
            <span className="font-semibold line-clamp-1">{auction.sellerName}</span>
          </div>
        )}
      </div>

      {/* 2. تفاصيل المزاد والسعر */}
      <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
        <div>
          <h3 className="text-lg sm:text-xl font-bold text-black leading-snug line-clamp-2 group-hover:text-black transition-colors">
            <HighlightText text={auction.title} highlight={searchHighlight} />
          </h3>

          {auction.address && (
            <div className="flex items-center gap-1.5 text-xs text-black mt-2">
              <MapPin className="w-3.5 h-3.5 text-black" />
              <HighlightText text={auction.address} highlight={searchHighlight} />
            </div>
          )}
        </div>

        {/* حاوية السعر الحالية وسعر البداية */}
        <div className="rounded-2xl bg-white border border-[#D3E2D8] group-hover:border-emerald-500/20 p-3.5 flex items-center justify-between transition-colors">
          <div>
            <span className="text-[11px] text-black">{t.auctionsSection.currentBid}</span>
            <div className="text-xl sm:text-2xl font-black text-black flex items-baseline gap-1 mt-0.5 font-mono">
              <span>{currentPrice.toLocaleString()}</span>
              <span className="text-xs font-normal text-black">{auction.currency}</span>
            </div>
            {formatApproxCurrency(currentPrice, locale) && (
              <span className="text-[11px] font-medium text-zinc-600 block mt-0.5">
                {formatApproxCurrency(currentPrice, locale)}
              </span>
            )}
          </div>

          <div className="border-[#E1EBE4] rtl:border-r ltr:border-l rtl:pr-3 ltr:pl-3 rtl:text-left ltr:text-right">
            <span className="text-[11px] text-black">{t.auctionsSection.startingPrice}</span>
            <div className="text-xs sm:text-sm font-bold text-black mt-0.5 font-mono">
              {startPrice.toLocaleString()} {auction.currency}
            </div>
          </div>
        </div>

        {/* أزرار الإجراءات: زايد الآن + تفاصيل */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onBidClick(auction)}
            className="flex-1 py-3 px-4 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-[1.02] active:scale-[0.99] shadow-[0_4px_20px_rgba(30,44,34,0.08)] hover:shadow-[0_4px_25px_rgba(52,211,153,0.25)] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Gavel className="w-4 h-4" />
            <span>{isEnded ? t.auctionsSection.viewDetails : t.auctionsSection.bidNow}</span>
          </button>

          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(auction)}
              className="py-3 px-3.5 rounded-xl text-xs font-bold text-black hover:text-black bg-[#E1EBE4] hover:bg-[#D3E2D8] border border-[#C5D9CC] transition-colors cursor-pointer flex items-center justify-center gap-1"
              title={t.auctionsSection.details}
            >
              <span>{t.auctionsSection.details}</span>
              <ArrowUpRight className={`w-3.5 h-3.5 ${isRtl ? "" : "rotate-90"}`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
