import React, { useState, useEffect } from "react";
import Image from "@/compat/Image";
import Link from "@/compat/Link";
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
import { useCountry } from "@/core/context/CountryContext";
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
  const { t, isRtl, locale } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const { getCountryById } = useCountry();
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

  const isStoreOwner = Boolean(isAuthenticated && user?.role === 'StoreOwner');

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

    if (isStoreOwner) {
      setErrorMessage(
        isRtl
          ? 'لا يُسمح لحساب صاحب المتجر بالمزايدة على المزادات'
          : 'Store owner accounts are not allowed to bid in auctions'
      );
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
            errorText = res.message || t.bidModal.unauthorizedBid;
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/50 backdrop-blur-md animate-fade-in"
      dir={isRtl ? "rtl" : "ltr"}
      {...modalProps}
      aria-labelledby="bid-modal-title"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl rounded-t-[32px] sm:rounded-[28px] bg-white border-t sm:border border-[#D3E2D8] shadow-2xl text-black overflow-hidden max-h-[92vh] flex flex-col animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 duration-300"
        style={{
          boxShadow: "0 25px 70px rgba(30,44,34,0.12), 0 0 40px rgba(30,44,34,0.08)",
        }}
      >
        {/* شريط السحب على الهاتف المحمول (Mobile Drag Handle) */}
        <div className="w-12 h-1.5 bg-[#D3E2D8] rounded-full mx-auto mt-2.5 -mb-1 sm:hidden shrink-0" />
        {/* شريط الإغلاق والعنوان وحالة SignalR */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D3E2D8] bg-white/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFFFFF] via-[#E1EBE4] to-[#059669] flex items-center justify-center text-black shadow-md shrink-0">
              <Gavel className="w-5 h-5 text-black" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                {/* شارة حالة المزاد اللحظية */}
                {auctionRealtimeStatus === 'active' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-black border border-emerald-500/20">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {t.bidModal.liveBadge}
                  </span>
                ) : auctionRealtimeStatus === 'ended' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF2EC] text-black border border-[#B8CEC0]">
                    {t.bidModal.endedBadge}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-black border border-emerald-500/20">
                    {t.bidModal.upcomingBadge}
                  </span>
                )}

                {/* حالة اتصال SignalR */}
                <div className="flex items-center gap-1 text-[11px]">
                  {hubStatus === 'connected' ? (
                    <span className="text-black flex items-center gap-1 text-[10px]" title={t.bidModal.connected}>
                      <Wifi className="w-3 h-3" />
                      {t.bidModal.connected}
                    </span>
                  ) : hubStatus === 'connecting' ? (
                    <span className="text-black flex items-center gap-1 text-[10px]">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      {t.bidModal.connecting}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={retryJoinAuction}
                      className="text-black hover:text-black flex items-center gap-1 text-[10px] underline cursor-pointer"
                      title={t.bidModal.reconnect}
                    >
                      <WifiOff className="w-3 h-3" />
                      {t.bidModal.reconnect}
                    </button>
                  )}
                </div>
              </div>
              <h3 id="bid-modal-title" className="text-base sm:text-lg font-bold text-black leading-snug line-clamp-1 mt-0.5">
                {auction.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-black hover:text-black hover:bg-[#D3E2D8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* محتوى التفاصيل في عمودين متجاوبين */}
        <div className="overflow-y-auto p-5 sm:p-7 flex-1 space-y-6">
          
          {/* رسائل التنبيه والنجاح */}
          {successMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-100 border border-emerald-500/50 text-black text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-100 border border-red-500/50 text-black text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-black shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* 1. الجانب الأيمن: معرض الصور والبيانات الوصفية */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              
              {/* معرض صور الإبل الرئيسي */}
              <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden bg-white/90 border border-[#D3E2D8] group">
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
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-[#EAF2EC]/90 text-black flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((prev) => (prev < imagesList.length - 1 ? prev + 1 : 0))}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-[#EAF2EC]/90 text-black flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </>
                )}

                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-white/90 backdrop-blur-sm text-[11px] font-mono text-black">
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
                        activeImageIdx === idx ? "border-[#496050] scale-105 shadow-md" : "border-[#C5D9CC] opacity-60 hover:opacity-100"
                      }`}
                    >
                      <Image src={imgUrl} alt="thumb" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* بطاقة تفاصيل الغنم */}
              <div className="bg-white border border-[#D3E2D8] rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-black mb-2.5">
                  <FileText className="w-4 h-4 text-black" />
                  <span>{t.bidModal.horseDetailsTitle}</span>
                </div>
                <p className={`text-sm text-black leading-relaxed whitespace-pre-line ${isRtl ? "text-start" : "text-left"}`}>
                  {auction.description || t.bidModal.noDescription}
                </p>
              </div>

              {/* البيانات الوصفية */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-black" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-black">{t.bidModal.locationLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-black">{auction.address || t.bidModal.defaultLocation}</span>
                  </div>
                </div>

                <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                    <Coins className="w-4 h-4 text-black" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-black">{t.bidModal.openingPriceLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-black font-mono">
                      {auction.startingPrice.toLocaleString()} {auction.currency}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-black" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-black">{t.bidModal.sellerLabel}</span>
                    <span className="text-xs sm:text-sm font-bold text-black line-clamp-1">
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
                    className="bg-white hover:bg-[#D3E2D8] border border-[#D3E2D8] hover:border-emerald-500/40 rounded-xl p-3 flex items-center justify-between transition-colors cursor-pointer group"
                    title={t.bidModal.whatsappTooltip}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] group-hover:bg-emerald-500/10 flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4 text-black" />
                      </div>
                      <div className={`flex flex-col ${isRtl ? "text-start" : "text-left"}`}>
                        <span className="text-[11px] text-black">{t.bidModal.whatsappChat}</span>
                        <span className="text-xs sm:text-sm font-bold text-black font-mono group-hover:text-black" dir="ltr">
                          {auction.sellerPhoneNumber}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className={`w-3.5 h-3.5 text-black group-hover:text-black ${isRtl ? "" : "rotate-90"}`} />
                  </a>
                ) : !isAuthenticated ? (
                  <Link
                    href="/auth/login"
                    className="bg-white hover:bg-[#F4F8F5] border border-[#D3E2D8] hover:border-amber-500/40 rounded-xl p-3 flex items-center gap-3 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-amber-700 font-bold">
                        {isRtl ? 'سجّل دخولك لعرض رقم التواصل' : 'Log in to view phone'}
                      </span>
                    </div>
                  </Link>
                ) : !isOwner ? (
                  <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4 text-zinc-500" />
                    </div>
                    <span className="text-[11px] text-zinc-700">
                      {isRtl ? 'التواصل بالرقم متاح لمستخدمي نفس الدولة' : 'Phone contact is only for same-country users'}
                    </span>
                  </div>
                ) : (
                  <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#EAF2EC] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-black" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-black">{t.bidModal.startTimeLabel}</span>
                      <span className="text-[11px] font-bold text-black">
                        {formatDateTime(auction.startTime) || t.bidModal.today}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* الوقت المتبقي اللحظي */}
              <div className="bg-white border border-[#D3E2D8] rounded-xl p-3 flex items-center justify-between text-xs text-black">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-black" />
                  <span>{t.bidModal.timeLeftLabel}</span>
                </div>
                <span className="text-black font-bold font-mono text-sm">
                  {remainingTimeFormatted || (formatDateTime(auction.endTime) || t.bidModal.calculating)}
                </span>
              </div>

            </div>

            {/* 2. الجانب الأيسر: لوحة المزايدة أو صندوق قرار البائع */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              
              {/* بطاقة السعر الحالي */}
              <div className="bg-gradient-to-b from-[#EAF2EC] to-[#F4F8F5] border-2 border-[#B8CEC0] rounded-2xl p-5 shadow-lg flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-black">{t.bidModal.currentHighestPrice}</span>
                  <span className="text-xs font-bold text-black bg-emerald-100/80 px-2.5 py-0.5 rounded-full border border-emerald-500/30 font-mono">
                    {displayPrice.toLocaleString()} {auction.currency}
                  </span>
                </div>

                <div className="text-3xl sm:text-4xl font-black text-black flex items-baseline gap-1.5 font-mono">
                  <span>{displayPrice.toLocaleString()}</span>
                  <span className="text-sm font-normal text-black">{auction.currency}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#D3E2D8] text-xs">
                  <div>
                    <span className="text-black block text-[11px]">{t.bidModal.minIncrementLabel}</span>
                    <strong className="text-black font-mono">+{auction.minIncrement || 50} {auction.currency}</strong>
                  </div>
                  <div>
                    <span className="text-black block text-[11px]">{t.bidModal.totalBidsLabel}</span>
                    <strong className="text-black font-mono">{liveBids.length || auction.bidsCount} {t.bidModal.bidsUnit}</strong>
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
                  <div className="bg-white border border-[#D3E2D8] rounded-2xl p-5 text-center text-xs text-black space-y-2">
                    <ShieldCheck className="w-8 h-8 text-black mx-auto" />
                    <p className="font-bold text-black">{t.bidModal.ownerBadge}</p>
                    <p>
                      {isEnded
                        ? t.bidModal.ownerEndedNoBids
                        : t.bidModal.ownerActiveBidsHint}
                    </p>
                  </div>
                )
              ) : isStoreOwner ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 text-center text-xs sm:text-sm text-amber-800 space-y-2">
                  <AlertCircle className="w-7 h-7 text-amber-600 mx-auto" />
                  <p className="font-bold">
                    {isRtl
                      ? 'لا يُسمح لحساب صاحب المتجر بالمزايدة على المزادات'
                      : 'Store owner accounts are not allowed to bid in auctions'}
                  </p>
                </div>
              ) : isAuthenticated && auction.countryId && user?.countryId && Number(auction.countryId) !== Number(user.countryId) ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 text-center text-xs sm:text-sm text-amber-800 space-y-2">
                  <AlertCircle className="w-7 h-7 text-amber-600 mx-auto" />
                  <p className="font-bold">
                    {isRtl
                      ? `هذا المزاد متاح لمستخدمي ${getCountryById(auction.countryId)?.nameAr || 'نفس الدولة'} فقط`
                      : `This auction is available for ${getCountryById(auction.countryId)?.nameEn || 'same-country'} users only`}
                  </p>
                </div>
              ) : (
                /* نموذج تقديم السومة للمشتري */
                <form onSubmit={handleSubmit} className="bg-white border border-[#D3E2D8] rounded-2xl p-5 flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-bold text-black mb-2">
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
                        className={`w-full py-3 rounded-xl bg-[#EAF2EC] border border-[#B8CEC0] text-black text-lg font-bold placeholder:text-black/55 focus:outline-none focus:border-[#496050] transition-colors disabled:opacity-50 font-mono ${isRtl ? "pl-16 pr-4" : "pr-16 pl-4"}`}
                        placeholder={minAcceptableBid.toString()}
                      />
                      <span className={`absolute ${isRtl ? "left-4" : "right-4"} top-1/2 -translate-y-1/2 text-xs font-bold text-black`}>
                        {auction.currency}
                      </span>
                    </div>
                  </div>

                  {/* أزرار الإضافة السريعة */}
                  <div>
                    <span className="text-[11px] text-black block mb-1.5">{t.bidModal.quickIncrement}</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[50, 100, 200, 500].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          disabled={!canPlaceBid}
                          onClick={() => handleQuickAdd(inc)}
                          className="py-1.5 px-2 rounded-lg text-xs font-bold bg-[#E1EBE4] hover:bg-white hover:text-black border border-[#B8CEC0] transition-all cursor-pointer text-center disabled:opacity-40 disabled:cursor-not-allowed"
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
                    className="w-full mt-1 py-3.5 px-4 rounded-xl text-sm sm:text-base font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-[1.02] shadow-[0_4px_25px_rgba(30,44,34,0.08)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
              <div className="bg-white border border-[#D3E2D8] rounded-2xl p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-black">{t.bidModal.liveBidsHistoryTitle}</span>
                  <span className="text-[11px] text-black font-mono">({liveBids.length}) {t.bidModal.bidsUnit}</span>
                </div>

                {liveBids.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {liveBids.slice(0, 8).map((bid, i) => (
                      <div
                        key={bid.id || i}
                        className="flex items-center justify-between py-2 px-3 rounded-xl bg-[#EAF2EC] border border-[#E1EBE4] text-xs"
                      >
                        <div className="flex items-center gap-2 text-black">
                          <User className="w-3.5 h-3.5 text-black" />
                          <span className="font-bold">{bid.customerName || bid.bidderName}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-black font-mono">
                            {bid.amount.toLocaleString()} {auction.currency}
                          </span>
                          {bid.time && <span className="text-[10px] text-black">{bid.time}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-5 text-center text-xs text-black">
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

