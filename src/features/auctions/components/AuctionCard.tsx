import React, { useState } from "react";
import Image from "@/compat/Image";
import { Gavel, MapPin, ArrowUpRight, ShieldCheck, Clock, Share2, Flame } from "lucide-react";
import type { AuctionItem } from "../types";
import { useAuctionCountdown } from "../hooks/useAuctionCountdown";
import { HighlightText } from "@/core/components/HighlightText";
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
  const { t, isRtl } = useLanguage();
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
      className="group relative bg-[#0D1610] border border-[#1E2E24] hover:border-emerald-400/50 rounded-[26px] overflow-hidden transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between select-none shadow-xl hover:shadow-[0_12px_40px_rgba(52,211,153,0.12)]"
      style={{
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.7)",
      }}
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* 1. حاوية الصورة العلوية */}
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-[#142219]">
        <Image
          src={imgSrc}
          alt={auction.title}
          fill
          priority
          onError={() => setImgSrc("/Sheep/hero.png")}
          className="object-cover group-hover:scale-105 transition-transform duration-700"
        />

        {/* تدرج داكن سفلي على الصورة */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1610] via-transparent to-black/30 pointer-events-none" />

        {/* شارة الحالة والعداد التنازلي الحي */}
        <div className="absolute top-3.5 end-3.5 z-10 flex flex-col gap-1.5 items-end">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold backdrop-blur-md border shadow-lg bg-black/60 border-white/10">
            {isLive ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-emerald-400">{t.auctionsSection.liveNow}</span>
              </>
            ) : isEnded ? (
              <span className="text-zinc-400">{t.auctionsSection.endedAuction}</span>
            ) : (
              <span className="text-emerald-300">{t.auctionsSection.upcomingAuction}</span>
            )}
          </div>

          {/* العداد التنازلي اللحظي للمزادات المباشرة */}
          {isLive && auction.endTime && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold backdrop-blur-md border shadow-lg transition-all ${
                countdown.isUrgent
                  ? "bg-rose-950/85 border-rose-500/60 text-rose-300 animate-pulse"
                  : "bg-black/75 border-emerald-500/30 text-emerald-300"
              }`}
              title={isRtl ? "الوقت المتبقي لانتهاء المزاد" : "Time remaining"}
            >
              {countdown.isUrgent ? (
                <Flame className="w-3 h-3 text-rose-400 animate-bounce" />
              ) : (
                <Clock className="w-3 h-3 text-emerald-300" />
              )}
              <span>{countdown.formattedTime}</span>
            </div>
          )}
        </div>

        {/* شارة عدد السومات وزر المشاركة */}
        <div className="absolute top-3.5 start-3.5 z-10 flex items-center gap-1.5">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md bg-black/60 border border-white/10 text-[#D3E2D8]">
            <Gavel className="w-3.5 h-3.5 text-emerald-300" />
            <span>{auction.bidsCount || auction.bidsHistory?.length || 0} {t.auctionsSection.bidsCount}</span>
          </div>

          {/* زر نسخ ومشاركة الرابط */}
          <button
            type="button"
            onClick={handleShare}
            className={`p-1.5 rounded-full backdrop-blur-md border transition-all cursor-pointer ${
              isCopied
                ? "bg-emerald-500/80 border-emerald-400 text-black scale-110"
                : "bg-black/60 border-white/10 text-zinc-300 hover:text-white hover:bg-black/80 hover:scale-105"
            }`}
            title={isRtl ? "مشاركة ونسخ رابط المزاد" : "Share & copy link"}
            aria-label={isRtl ? "مشاركة ونسخ رابط المزاد" : "Share & copy link"}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* اسم البائع */}
        {auction.sellerName && (
          <div className="absolute bottom-3 start-3 z-10 flex items-center gap-1.5 text-xs text-white/90 drop-shadow-md">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold line-clamp-1">{auction.sellerName}</span>
          </div>
        )}
      </div>

      {/* 2. تفاصيل المزاد والسعر */}
      <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
        <div>
          <h3 className="text-lg sm:text-xl font-bold text-white leading-snug line-clamp-2 group-hover:text-emerald-200 transition-colors">
            <HighlightText text={auction.title} highlight={searchHighlight} />
          </h3>

          {auction.address && (
            <div className="flex items-center gap-1.5 text-xs text-[#7D9B86] mt-2">
              <MapPin className="w-3.5 h-3.5 text-[#7D9B86]" />
              <HighlightText text={auction.address} highlight={searchHighlight} />
            </div>
          )}
        </div>

        {/* حاوية السعر الحالية وسعر البداية */}
        <div className="rounded-2xl bg-[#111C15] border border-[#1E2E24] group-hover:border-emerald-500/20 p-3.5 flex items-center justify-between transition-colors">
          <div>
            <span className="text-[11px] text-[#7D9B86]">{t.auctionsSection.currentBid}</span>
            <div className="text-xl sm:text-2xl font-black text-white flex items-baseline gap-1 mt-0.5 font-mono">
              <span>{currentPrice.toLocaleString()}</span>
              <span className="text-xs font-normal text-emerald-300">{auction.currency}</span>
            </div>
          </div>

          <div className="border-white/5 rtl:border-r ltr:border-l rtl:pr-3 ltr:pl-3 rtl:text-left ltr:text-right">
            <span className="text-[11px] text-[#7D9B86]">{t.auctionsSection.startingPrice}</span>
            <div className="text-xs sm:text-sm font-bold text-[#A0A0A0] mt-0.5 font-mono">
              {startPrice.toLocaleString()} {auction.currency}
            </div>
          </div>
        </div>

        {/* أزرار الإجراءات: زايد الآن + تفاصيل */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onBidClick(auction)}
            className="flex-1 py-3 px-4 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-[#FFFFFF] via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.02] active:scale-[0.99] shadow-[0_4px_20px_rgba(255,255,255,0.15)] hover:shadow-[0_4px_25px_rgba(52,211,153,0.25)] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Gavel className="w-4 h-4" />
            <span>{isEnded ? t.auctionsSection.viewDetails : t.auctionsSection.bidNow}</span>
          </button>

          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(auction)}
              className="py-3 px-3.5 rounded-xl text-xs font-bold text-[#D3E2D8] hover:text-white bg-[#19291E] hover:bg-[#1E2E24] border border-[#333] transition-colors cursor-pointer flex items-center justify-center gap-1"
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
