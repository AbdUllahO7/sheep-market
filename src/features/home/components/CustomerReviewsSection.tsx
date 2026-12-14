  'use client';

import React, { useRef, useState, useEffect } from "react";
import Image from "@/compat/Image";
import { ChevronRight, ChevronLeft, LayoutGrid, Sliders, Star, Plus, CheckCircle2, AlertCircle, X } from "lucide-react";
import { useLanguage } from "@/i18n";
import { SectionDivider } from "./SectionDivider";
import { useCustomerReviews } from "../hooks/useCustomerReviews";
import { useAuth } from "@/features/auth/context/AuthContext";

export const CustomerReviewsSection = () => {
  const { t, isRtl } = useLanguage();
  const { reviews, isLoading, addReview } = useCustomerReviews();
  const { isAuthenticated, user } = useAuth();
  const trackRef = useRef<HTMLDivElement>(null);

  // أنماط العرض: إما سلايدر أفقي أو شبكة كاملة لعرض كافة الآراء
  const [viewMode, setViewMode] = useState<"slider" | "grid">("slider");
  const [activeCardId, setActiveCardId] = useState<string>("");

  // حالة نافذة إضافة تقييم
  const [isAddReviewModalOpen, setIsAddReviewModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // السحب بالفأرة
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  useEffect(() => {
    if (reviews.length > 0 && !activeCardId) {
      setActiveCardId(reviews[0].id);
    }
  }, [reviews, activeCardId]);

  // أزرار التنقل السلس (التالي والسابق)
  const scrollNext = () => {
    if (!trackRef.current) return;
    const cardWidth = 440;
    trackRef.current.scrollBy({ left: isRtl ? -cardWidth : cardWidth, behavior: "smooth" });
  };

  const scrollPrev = () => {
    if (!trackRef.current) return;
    const cardWidth = 440;
    trackRef.current.scrollBy({ left: isRtl ? cardWidth : -cardWidth, behavior: "smooth" });
  };

  // معالجة السحب
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!trackRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - trackRef.current.offsetLeft);
    setScrollLeft(trackRef.current.scrollLeft);
  };

  const handleMouseLeave = () => setIsDragging(false);
  const handleMouseUp = () => setIsDragging(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !trackRef.current) return;
    e.preventDefault();
    const x = e.pageX - trackRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    trackRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMessage(null);

    if (!comment.trim()) {
      setReviewMessage({ type: "error", text: t.reviewsSection.emptyCommentError });
      return;
    }

    try {
      setIsSubmittingReview(true);
      const res = await addReview(rating, comment.trim());
      if (res.success) {
        setReviewMessage({ type: "success", text: t.reviewsSection.submitSuccess });
        setComment("");
        setTimeout(() => {
          setIsAddReviewModalOpen(false);
          setReviewMessage(null);
        }, 1500);
      } else {
        const errorText =
          res.statusCode === 401
            ? t.reviewsSection.loginRequiredError
            : res.message || t.reviewsSection.submitFailedError;
        setReviewMessage({ type: "error", text: errorText });
      }
    } catch {
      setReviewMessage({ type: "error", text: t.reviewsSection.unexpectedError });
    } finally {
      setIsSubmittingReview(false);
    }
  };



  return (
    <section id="reviews" className="w-full py-20 lg:py-28 bg-[#F4F8F5] text-black relative overflow-hidden">
      <div className="max-w-[1700px] mx-auto flex flex-col gap-10 sm:gap-14">
        
        {/* 1. رأس القسم المركزي */}
        <div className="flex flex-col items-center justify-center text-center gap-3 px-4">
          <span className="text-xl sm:text-2xl lg:text-[30px] font-normal text-black leading-[33px]">
            {t.reviewsSection.badge}
          </span>
          
          <SectionDivider />

          <h2 className="text-2xl sm:text-3xl lg:text-[40px] font-bold text-black leading-tight max-w-4xl px-2">
            {t.reviewsSection.heading}
          </h2>

          <p className="text-sm sm:text-base text-black max-w-xl mt-1">
            {t.reviewsSection.subtitle}
          </p>
        </div>

        {/* 2. شريط الأدوات: أزرار التبديل وأزرار التنقل السهمية وزر إضافة تقييم */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 sm:px-12 border-b border-[#D3E2D8] pb-5">
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm font-bold text-black">
              {t.reviewsSection.allVerifiedReviews} ({reviews.length})
            </span>

            {/* زر تبديل العرض: سلايدر أو شبكة كاملة */}
            <div className="flex items-center bg-white border border-[#D3E2D8] rounded-xl p-1">
              <button
                type="button"
                onClick={() => setViewMode("slider")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === "slider" ? "bg-white text-black shadow" : "text-black hover:text-black"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{t.reviewsSection.sliderView}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  viewMode === "grid" ? "bg-white text-black shadow" : "text-black hover:text-black"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{t.reviewsSection.gridView}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* زر إضافة تقييم */}
            <button
              type="button"
              onClick={() => setIsAddReviewModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-105 transition-all shadow-[0_4px_15px_rgba(30,44,34,0.08)] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.reviewsSection.addReviewBtn}</span>
            </button>

            {/* أزرار الأسهم في وضع السلايدر */}
            {viewMode === "slider" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={scrollPrev}
                  className="w-9 h-9 rounded-xl bg-white hover:bg-[#D3E2D8] border border-[#C5D9CC] text-black flex items-center justify-center transition-colors cursor-pointer"
                  title={t.reviewsSection.prevReview}
                >
                  {isRtl ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  className="w-9 h-9 rounded-xl bg-white hover:bg-[#D3E2D8] border border-[#C5D9CC] text-black flex items-center justify-center transition-colors cursor-pointer"
                  title={t.reviewsSection.nextReview}
                >
                  {isRtl ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3. عرض التقييمات حسب النمط المختار */}
        {isLoading && reviews.length === 0 ? (
          <div className="w-full py-16 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-black text-sm">
              <div className="w-8 h-8 rounded-full border-2 border-[#B8CEC0] border-t-white animate-spin" />
              <span>{t.reviewsSection.loadingReviews}</span>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          /* النمط الأول: شبكة كاملة تعرض كافة التقييمات في نفس الوقت (Grid View) */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 px-6 sm:px-12">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="bg-white border border-[#D3E2D8] hover:border-[#D3E2D8]/60 rounded-[20px] p-6 sm:p-7 flex flex-col justify-between shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between w-full mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-[#E1EBE4] border border-[#D3E2D8] flex items-center justify-center shrink-0">
                        <span className="text-black font-bold text-lg">{review.initials}</span>
                      </div>
                      <div className="flex flex-col text-start">
                        <span className="text-black text-base font-bold line-clamp-1">{review.name}</span>
                        <div className="flex items-center gap-1 mt-1">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${i < review.rating ? "text-black fill-emerald-400" : "text-black"}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="relative w-8 h-8 opacity-60 filter brightness-125">
                      <Image src="/icons/quote.svg" alt="quote" fill className="object-contain" />
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-black leading-relaxed text-start mt-2">
                    {review.text}
                  </p>
                </div>

                {review.date && (
                  <div className="text-xs text-black text-left pt-4 border-t border-[#E1EBE4] mt-4">
                    {review.date}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* النمط الثاني: السلايدر المتتابع الأفقي (Slider View) - تم إصلاح مشكلة الـ RTL والقص التلقائي بالكامل */
          <div
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
            className="w-full overflow-x-auto no-scrollbar scroll-smooth select-none py-6 pb-12 px-6 sm:px-12 cursor-grab"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            }}
          >
            {/* استخدام justify-start لضمان ظهور كافة الكروت بدون أي اقتطاع في بداية ونهاية المسار */}
            <div className="flex flex-row items-start justify-start gap-6 sm:gap-8 min-w-max">
              {reviews.map((review) => {
                const isSelected = review.id === activeCardId;

                return (
                  <div
                    id={`card-${review.id}`}
                    key={review.id}
                    onClick={() => setActiveCardId(review.id)}
                    className={`w-[320px] sm:w-[380px] lg:w-[420px] min-h-[320px] p-6 sm:p-8 rounded-[20px] cursor-pointer flex flex-col justify-between shrink-0 box-border transition-all duration-300 ${
                      isSelected
                        ? "bg-white border-2 border-[#D3E2D8] shadow-[0px_4px_30px_rgba(30,44,34,0.08)] opacity-100 translate-y-[10px] z-20"
                        : "bg-white border border-[#D3E2D8] shadow-lg opacity-85 hover:opacity-100 translate-y-0 z-10"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between w-full mb-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#E1EBE4] border border-[#D3E2D8] flex items-center justify-center shrink-0">
                            <span className="text-black font-bold text-lg sm:text-xl">{review.initials}</span>
                          </div>

                          <div className="flex flex-col text-start gap-1">
                            <span className="text-black text-base sm:text-lg font-bold line-clamp-1">{review.name}</span>
                            <div className="flex items-center gap-1">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${i < review.rating ? "text-black fill-emerald-400" : "text-black"}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="relative w-8 h-8 sm:w-10 sm:h-10 opacity-70 filter brightness-125">
                          <Image src="/icons/quote.svg" alt="quote" fill className="object-contain" />
                        </div>
                      </div>

                      <p className="text-sm sm:text-base text-black leading-relaxed text-start mt-3">
                        {review.text}
                      </p>
                    </div>

                    {review.date && (
                      <div className="text-xs text-black text-left pt-3 border-t border-[#E1EBE4] mt-4 font-mono">
                        {review.date}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* نافذة إضافة تقييم جديد */}
        {isAddReviewModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-md rounded-3xl bg-white border border-[#D3E2D8] p-6 sm:p-8 shadow-2xl text-black text-start">
              <button
                type="button"
                onClick={() => setIsAddReviewModalOpen(false)}
                className="absolute top-5 end-5 p-2 rounded-full text-black hover:text-black hover:bg-[#D3E2D8]"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-black mb-2">{t.reviewsSection.modalTitle}</h3>
              <p className="text-xs text-black mb-5">
                {t.reviewsSection.modalSubtitle}
              </p>

              {reviewMessage && (
                <div
                  className={`p-3 rounded-xl mb-4 text-xs flex items-center gap-2 ${
                    reviewMessage.type === "success"
                      ? "bg-emerald-100 border border-emerald-500 text-black"
                      : "bg-red-100 border border-red-500 text-black"
                  }`}
                >
                  {reviewMessage.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{reviewMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmitReview} className="space-y-4">
                {/* تحديد عدد النجوم */}
                <div>
                  <label className="block text-xs font-bold text-black mb-2">{t.reviewsSection.starRatingLabel}</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1 cursor-pointer transition-transform hover:scale-125"
                      >
                        <Star
                          className={`w-6 h-6 ${star <= rating ? "text-black fill-emerald-400" : "text-black"}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* نص التقييم */}
                <div>
                  <label className="block text-xs font-bold text-black mb-1.5">{t.reviewsSection.commentLabel}</label>
                  <textarea
                    rows={4}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t.reviewsSection.commentPlaceholder}
                    className="w-full px-4 py-3 rounded-xl bg-[#EAF2EC] border border-[#C5D9CC] text-black text-sm placeholder:text-black/55 focus:outline-none focus:border-[#496050] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="w-full py-3 px-4 rounded-xl text-sm font-bold text-black bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FACC15] hover:scale-[1.02] shadow-lg transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReview ? t.reviewsSection.submittingBtn : t.reviewsSection.submitBtn}
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </section>
  );
};
