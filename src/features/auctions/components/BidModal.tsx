import React, { useState, useEffect } from "react";
import Image from "@/compat/Image";
import {
  X,
  Gavel,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  User,
  MapPin,
  Calendar,
  Phone,
  Coins,
  FileText,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { auctionsService } from "../services/auctionsService";
import { useAuctionRealtime, parseAuctionEndDate } from "../hooks/useAuctionRealtime";
import { SellerAuctionDecisionBox } from "./SellerAuctionDecisionBox";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useToast } from "@/core/context/ToastContext";
import { useLanguage } from "@/i18n";
import { useModalAccessibility } from "@/core/hooks";
import type { AuctionItem } from "../types";

interface BidModalProps {
  isOpen: boolean;
  onClose: () => void;
  auction: AuctionItem | null;
  onBidSuccess?: (newBid: number) => void;
  onAuctionAccepted?: (auctionId: string | number) => void;
}

export const BidModal: React.FC<BidModalProps> = ({
  isOpen,
  onClose,
  auction: initialAuction,
  onBidSuccess,
  onAuctionAccepted,
}) => {
  const { toast } = useToast();
  const { t, isRtl } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const [auction, setAuction] = useState<AuctionItem | null>(initialAuction);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [amount, setAmount] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { modalRef, modalProps } = useModalAccessibility({
    isOpen,
    onClose,
    canDismiss: !isSubmitting,
  });

  // تحديث بيانات المزاد عند الفتح
  useEffect(() => {
    if (initialAuction && isOpen) {
      setAuction(initialAuction);
      setActiveImageIdx(0);
      const minNext = (initialAuction.currentPrice || initialAuction.currentBid) + (initialAuction.minIncrement || 50);
      setAmount(minNext);
      setSuccessMessage(null);
      setErrorMessage(null);

      // جلب التفاصيل الحية من السيرفر
      auctionsService.getAuctionById(initialAuction.id)
        .then((res) => {
          if (res.success && res.data) {
            setAuction(res.data);
            const updatedMinNext = (res.data.currentPrice || res.data.currentBid) + (res.data.minIncrement || 50);
            setAmount(updatedMinNext);
          }
        })
        .catch(() => {});
    }
  }, [initialAuction, isOpen]);

  // الاتصال عبر SignalR ومزامنة الوقت والعروض اللحظية
  const {
    hubStatus,
    auctionRealtimeStatus,
    currentPrice,
    liveBids,
    remainingTimeFormatted,
    isEnded,
    canPlaceBid,
    retryJoinAuction,
    addLocalBid,
  } = useAuctionRealtime(isOpen ? auction : null, isSubmitting);

  if (!isOpen || !auction) return null;

  // التحقق إن كان المستخدم الحالي هو البائع
  const isOwner = Boolean(
    user && (
      (user.id && auction.sellerId && String(user.id) === String(auction.sellerId)) ||
      (user.id && auction.userId && String(user.id) === String(auction.userId)) ||
      (user.phoneNumber && auction.sellerPhoneNumber && user.phoneNumber === auction.sellerPhoneNumber) ||
      (user.fullName && auction.sellerName && user.fullName === auction.sellerName)
    )
  );

  const displayPrice = currentPrice || auction.currentPrice || auction.currentBid || auction.startingPrice;
  const minAcceptableBid = displayPrice + (auction.minIncrement || 50);

  const handleQuickAdd = (inc: number) => {
    setAmount((prev) => Math.max(minAcceptableBid, (prev || displayPrice) + inc));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isAuthenticated) {
      setErrorMessage(t.bidModal.loginRequired);
      return;
    }

    if (isOwner) {
      setErrorMessage(t.bidModal.ownerCannotBid);
      return;
    }

    if (!canPlaceBid) {
      if (hubStatus !== 'connected') {
        setErrorMessage(t.bidModal.notConnected);
      } else if (auctionRealtimeStatus !== 'active') {
        setErrorMessage(t.bidModal.notActive);
      }
      return;
    }

    if (amount <= displayPrice) {
      setErrorMessage(`${t.bidModal.bidMustBeHigher} (${displayPrice.toLocaleString()} ${auction.currency})`);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await auctionsService.placeBid({
        auction_Id: Number(auction.id),
        amount,
      });

      if (res.success) {
        addLocalBid(amount, user?.fullName || (isRtl ? 'حساب مشتري' : 'Buyer Account'), user?.id ? String(user.id) : undefined);
        const nextMin = amount + (auction.minIncrement || 50);
        setAmount(nextMin);
        const successMsg = res.data?.message || `${t.bidModal.bidSuccess} ${amount.toLocaleString()} ${auction.currency}!`;
        setSuccessMessage(successMsg);
        toast.success(successMsg, t.bidModal.bidSuccessTitle);
        if (onBidSuccess) {
          onBidSuccess(amount);
        }
      } else {
        let errorText = res.message || `${t.bidModal.bidMustBeHigher}.`;
        if (res.statusCode === 403 || String(res.message).includes('403')) {
          if (res.code === 'ACCOUNT_NOT_VERIFIED') {
            errorText = t.bidModal.verificationRequired;
          } else if (res.code === 'SUBSCRIPTION_EXPIRED') {
            errorText = t.bidModal.subscriptionExpired;
          } else {
            errorText = t.bidModal.unauthorizedBid;
          }
        } else if (res.statusCode === 407) {
          errorText = t.bidModal.insufficientWallet;
        }
        setErrorMessage(errorText);
        toast.error(errorText, isRtl ? "تعذر المزايدة" : "Bid Error");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.bidModal.bidFailed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const imagesList = auction.images && auction.images.length > 0 ? auction.images : [auction.coverImage || "/Sheep/hero.png"];
  const currentDisplayImage = imagesList[activeImageIdx] || imagesList[0];

  const formatDateTime = (isoDate?: string) => {
    if (!isoDate) return null;
    try {
      const timestamp = parseAuctionEndDate(isoDate);
      if (!timestamp) return isoDate;
      const d = new Date(timestamp);
      return d.toLocaleDateString(isRtl ? "ar-KW" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoDate;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/90 backdrop-blur-md animate-fade-in"
      dir={isRtl ? "rtl" : "ltr"}
      {...modalProps}
      aria-labelledby="bid-modal-title"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl rounded-t-[32px] sm:rounded-[28px] bg-[#0D1610] border-t sm:border border-[#1E2C22] shadow-2xl text-white overflow-hidden max-h-[92vh] flex flex-col animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 duration-300"
        style={{
          boxShadow: "0 25px 70px rgba(0, 0, 0, 0.95), 0 0 40px rgba(255, 255, 255, 0.05)",
        }}
      >
        {/* شريط السحب على الهاتف المحمول (Mobile Drag Handle) */}
        <div className="w-12 h-1.5 bg-zinc-700/80 rounded-full mx-auto mt-2.5 -mb-1 sm:hidden shrink-0" />
        {/* شريط الإغلاق والعنوان وحالة SignalR */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2E24] bg-[#111C15]/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFFFFF] via-[#E1EBE4] to-[#059669] flex items-center justify-center text-black shadow-md shrink-0">
              <Gavel className="w-5 h-5 text-black" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                {/* شارة حالة المزاد اللحظية */}
                {auctionRealtimeStatus === 'active' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {t.bidModal.liveBadge}
                  </span>
                ) : auctionRealtimeStatus === 'ended' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                    {t.bidModal.endedBadge}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    {t.bidModal.upcomingBadge}
                  </span>
                )}

                {/* حالة اتصال SignalR */}
                <div className="flex items-center gap-1 text-[11px]">
                  {hubStatus === 'connected' ? (
                    <span className="text-emerald-400 flex items-center gap-1 text-[10px]" title={t.bidModal.connected}>
                      <Wifi className="w-3 h-3" />
                      {t.bidModal.connected}
                    </span>
                  ) : hubStatus === 'connecting' ? (
                    <span className="text-emerald-400 flex items-center gap-1 text-[10px]">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      {t.bidModal.connecting}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={retryJoinAuction}
                      className="text-red-400 hover:text-red-300 flex items-center gap-1 text-[10px] underline cursor-pointer"
                      title={t.bidModal.reconnect}
                    >
                      <WifiOff className="w-3 h-3" />
                      {t.bidModal.reconnect}
                    </button>
                  )}
                </div>
              </div>
              <h3 id="bid-modal-title" className="text-base sm:text-lg font-bold text-white leading-snug line-clamp-1 mt-0.5">
                {auction.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#7D9B86] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* محتوى التفاصيل في عمودين متجاوبين */}
        <div className="overflow-y-auto p-5 sm:p-7 flex-1 space-y-6">
          
          {/* رسائل التنبيه والنجاح */}
          {successMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* 1. الجانب الأيمن: معرض الصور والبيانات الوصفية */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              
              {/* معرض صور الإبل الرئيسي */}
              <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden bg-black/60 border border-[#1E2E24] group">
                <Image
                  src={currentDisplayImage}
                  alt={auction.title}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />

                {imagesList.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((prev) => (prev > 0 ? prev - 1 : imagesList.length - 1))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((prev) => (prev < imagesList.length - 1 ? prev + 1 : 0))}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </>
                )}

                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-sm text-[11px] font-mono text-white">
                  {activeImageIdx + 1} / {imagesList.length}
                </div>
              </div>

              {/* مصغرات الصور */}
              {imagesList.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {imagesList.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                        activeImageIdx === idx ? "border-white scale-105 shadow-md" : "border-[#333] opacity-60 hover:opacity-100"
                      }`}
                    >
                      <Image src={imgUrl} alt="thumb" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* بطاقة تفاصيل الغنم */}
              <div className="bg-[#111C15] border border-[#1E2E24] rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#D3E2D8] mb-2.5">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>{t.bidModal.horseDetailsTitle}</span>
                </div>
                <p className={`text-sm text-[#CCCCCC] leading-relaxed whitespace-pre-line ${isRtl ? "text-right" : "text-left"}`}>
                  {auction.description || t.bidModal.noDescription}
                </p>
              </div>

              {/* البيانات الوصفية */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#111C15] border border-[#1E2E24] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-[#7D9B86]">{t.bidModal.locationLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-white">{auction.address || t.bidModal.defaultLocation}</span>
                  </div>
                </div>

                <div className="bg-[#111C15] border border-[#1E2E24] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                    <Coins className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-[#7D9B86]">{t.bidModal.openingPriceLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-white font-mono">
                      {auction.startingPrice.toLocaleString()} {auction.currency}
                    </span>
                  </div>
                </div>

                <div className="bg-[#111C15] border border-[#1E2E24] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-[#7D9B86]">{t.bidModal.sellerLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                      {auction.sellerName && !/^\+?\d+$/.test(auction.sellerName.replace(/\s+/g, ''))
                        ? auction.sellerName
                        : isOwner && user?.fullName
                        ? user.fullName
                        : t.bidModal.verifiedSeller}
                    </span>
                  </div>
                </div>

                {auction.sellerPhoneNumber ? (
                  <a
                    href={`https://wa.me/${auction.sellerPhoneNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`${t.bidModal.whatsappMessagePrefix} ${auction.title}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#111C15] hover:bg-[#19291E] border border-[#1E2E24] hover:border-emerald-500/40 rounded-xl p-3 flex items-center justify-between transition-colors cursor-pointer group"
                    title={t.bidModal.whatsappTooltip}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-white/5 group-hover:bg-emerald-500/10 flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4 text-teal-400" />
                      </div>
                      <div className={`flex flex-col ${isRtl ? "text-right" : "text-left"}`}>
                        <span className="text-[11px] text-[#7D9B86]">{t.bidModal.whatsappChat}</span>
                        <span className="text-xs sm:text-sm font-bold text-white font-mono group-hover:text-emerald-300" dir="ltr">
                          {auction.sellerPhoneNumber}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className={`w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 ${isRtl ? "" : "rotate-90"}`} />
                  </a>
                ) : (
                  <div className="bg-[#111C15] border border-[#1E2E24] rounded-xl p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-[#7D9B86]">{t.bidModal.startTimeLabel}</span>
                      <span className="text-[11px] font-bold text-white">
                        {formatDateTime(auction.startTime) || t.bidModal.today}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* الوقت المتبقي اللحظي */}
              <div className="bg-[#111C15] border border-[#1E2E24] rounded-xl p-3 flex items-center justify-between text-xs text-[#7D9B86]">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <span>{t.bidModal.timeLeftLabel}</span>
                </div>
                <span className="text-white font-bold font-mono text-sm">
                  {remainingTimeFormatted || (formatDateTime(auction.endTime) || t.bidModal.calculating)}
                </span>
              </div>

            </div>

            {/* 2. الجانب الأيسر: لوحة المزايدة أو صندوق قرار البائع */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              
              {/* بطاقة السعر الحالي */}
              <div className="bg-gradient-to-b from-[#142219] to-[#111C15] border-2 border-[#2B3F31] rounded-2xl p-5 shadow-lg flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#7D9B86]">{t.bidModal.currentHighestPrice}</span>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/30 font-mono">
                    {displayPrice.toLocaleString()} {auction.currency}
                  </span>
                </div>

                <div className="text-3xl sm:text-4xl font-black text-white flex items-baseline gap-1.5 font-mono">
                  <span>{displayPrice.toLocaleString()}</span>
                  <span className="text-sm font-normal text-[#D3E2D8]">{auction.currency}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/10 text-xs">
                  <div>
                    <span className="text-[#7D9B86] block text-[11px]">{t.bidModal.minIncrementLabel}</span>
                    <strong className="text-white font-mono">+{auction.minIncrement || 50} {auction.currency}</strong>
                  </div>
                  <div>
                    <span className="text-[#7D9B86] block text-[11px]">{t.bidModal.totalBidsLabel}</span>
                    <strong className="text-white font-mono">{liveBids.length || auction.bidsCount} {t.bidModal.bidsUnit}</strong>
                  </div>
                </div>
              </div>

              {/* إن كان المستخدم هو البائع وانتهى المزاد ولديه عروض -> عرض SellerAuctionDecisionBox */}
              {isOwner ? (
                isEnded && liveBids.length > 0 ? (
                  <SellerAuctionDecisionBox
                    auction={auction}
                    onAccepted={() => {
                      if (onAuctionAccepted) onAuctionAccepted(auction.id);
                      if (onBidSuccess) onBidSuccess(displayPrice);
                    }}
                  />
                ) : (
                  <div className="bg-[#111C15] border border-[#1E2E24] rounded-2xl p-5 text-center text-xs text-[#7D9B86] space-y-2">
                    <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
                    <p className="font-bold text-white">{t.bidModal.ownerBadge}</p>
                    <p>
                      {isEnded
                        ? t.bidModal.ownerEndedNoBids
                        : t.bidModal.ownerActiveBidsHint}
                    </p>
                  </div>
                )
              ) : (
                /* نموذج تقديم السومة للمشتري */
                <form onSubmit={handleSubmit} className="bg-[#111C15] border border-[#1E2E24] rounded-2xl p-5 flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#D3E2D8] mb-2">
                      {t.bidModal.enterNewBidLabel} ({auction.currency}) *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={amount || ""}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        min={minAcceptableBid}
                        step="any"
                        required
                        disabled={!canPlaceBid}
                        className={`w-full py-3 rounded-xl bg-[#142219] border border-[#2B3F31] text-white text-lg font-bold placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF] transition-colors disabled:opacity-50 font-mono ${isRtl ? "pl-16 pr-4" : "pr-16 pl-4"}`}
                        placeholder={minAcceptableBid.toString()}
                      />
                      <span className={`absolute ${isRtl ? "left-4" : "right-4"} top-1/2 -translate-y-1/2 text-xs font-bold text-[#7D9B86]`}>
                        {auction.currency}
                      </span>
                    </div>
                  </div>

                  {/* أزرار الإضافة السريعة */}
                  <div>
                    <span className="text-[11px] text-[#7D9B86] block mb-1.5">{t.bidModal.quickIncrement}</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[50, 100, 200, 500].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          disabled={!canPlaceBid}
                          onClick={() => handleQuickAdd(inc)}
                          className="py-1.5 px-2 rounded-lg text-xs font-bold bg-[#19291E] hover:bg-white hover:text-black border border-[#2B3F31] transition-all cursor-pointer text-center disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          +{inc}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* زر تأكيد المزايدة */}
                  <button
                    type="submit"
                    disabled={!canPlaceBid || isSubmitting}
                    className="w-full mt-1 py-3.5 px-4 rounded-xl text-sm sm:text-base font-bold text-black bg-gradient-to-r from-[#FFFFFF] via-[#F4F8F5] to-[#D3E2D8] hover:scale-[1.02] shadow-[0_4px_25px_rgba(255,255,255,0.2)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <span>{t.bidModal.submittingBid}</span>
                    ) : isEnded ? (
                      <span>{t.bidModal.auctionEnded}</span>
                    ) : (
                      <>
                        <Gavel className="w-5 h-5" />
                        <span>{t.bidModal.confirmBidPrefix} {amount ? amount.toLocaleString() : minAcceptableBid.toLocaleString()} {auction.currency}</span>
                        <ArrowUpRight className={`w-4 h-4 ${isRtl ? "" : "rotate-90"}`} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* سجل آخر السومات الحية */}
              <div className="bg-[#111C15] border border-[#1E2E24] rounded-2xl p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#D3E2D8]">{t.bidModal.liveBidsHistoryTitle}</span>
                  <span className="text-[11px] text-[#7D9B86] font-mono">({liveBids.length}) {t.bidModal.bidsUnit}</span>
                </div>

                {liveBids.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {liveBids.slice(0, 8).map((bid, i) => (
                      <div
                        key={bid.id || i}
                        className="flex items-center justify-between py-2 px-3 rounded-xl bg-[#142219] border border-white/5 text-xs"
                      >
                        <div className="flex items-center gap-2 text-zinc-300">
                          <User className="w-3.5 h-3.5 text-zinc-500" />
                          <span className="font-bold">{bid.customerName || bid.bidderName}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-emerald-400 font-mono">
                            {bid.amount.toLocaleString()} {auction.currency}
                          </span>
                          {bid.time && <span className="text-[10px] text-zinc-500">{bid.time}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-5 text-center text-xs text-zinc-500">
                    {t.bidModal.noBidsYet}
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

