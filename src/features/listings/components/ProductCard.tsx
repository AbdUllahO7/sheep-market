import React from 'react';
import Image from "@/compat/Image";
import { MapPin, Scale, Calendar, Eye, Edit3, Trash2, ShieldCheck, Store } from 'lucide-react';
import type { ProductItem } from '../types';
import { formatProductImageUrl } from '../services/listingsService';
import { PriceDisplay } from '@/core/components/PriceDisplay';
import { useLanguage } from '@/i18n';

interface ProductCardProps {
  product: ProductItem;
  isOwner?: boolean;
  onViewDetails: (product: ProductItem) => void;
  onEdit?: (product: ProductItem) => void;
  onDelete?: (product: ProductItem) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isOwner = false,
  onViewDetails,
  onEdit,
  onDelete,
}) => {
  const { isRtl } = useLanguage();

  // استخراج رابط الصورة الأولى بدقة (من image_Name أو مصفوفة images أو حقول بديلة)
  const firstImageRaw =
    product.image_Name ||
    (Array.isArray(product.images) && product.images.length > 0
      ? (typeof product.images[0] === 'string'
          ? product.images[0]
          : (product.images[0] as any)?.image_Name ||
            (product.images[0] as any)?.imageName ||
            (product.images[0] as any)?.url ||
            (product.images[0] as any)?.path)
      : undefined) ||
    (product as any)?.image ||
    (product as any)?.imageUrl;

  const imageUrl = formatProductImageUrl(firstImageRaw);
  const [imgSrc, setImgSrc] = React.useState<string>(imageUrl);

  React.useEffect(() => {
    setImgSrc(imageUrl);
  }, [imageUrl]);

  // حالة المنتج
  const getStatusBadge = () => {
    switch (product.status) {
      case 2:
        return { label: isRtl ? 'محجوز' : 'Reserved', bg: 'bg-emerald-500/20 text-black border-emerald-500/30' };
      case 3:
        return { label: isRtl ? 'تم البيع' : 'Sold', bg: 'bg-red-500/20 text-black border-red-500/30' };
      default:
        return { label: isRtl ? 'متاح للبيع' : 'Available', bg: 'bg-emerald-500/20 text-black border-emerald-500/30' };
    }
  };

  const statusBadge = getStatusBadge();

  return (
    <div
      onClick={() => onViewDetails(product)}
      className="group relative bg-white rounded-2xl border border-[#D3E2D8] hover:border-[#34D399]/50 transition-all duration-300 overflow-hidden flex flex-col hover:shadow-xl hover:shadow-[#34D399]/5 cursor-pointer"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* 1. صورة المنتج */}
      <div className="relative w-full h-52 sm:h-56 bg-white overflow-hidden">
        <Image
          src={imgSrc}
          alt={product.name}
          fill
          unoptimized={Boolean(imgSrc && imgSrc.startsWith('http'))}
          onError={() => setImgSrc('/Sheep/hero.png')}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {/* شارة الحالة في الزاوية */}
        <div className="absolute top-3 right-3 flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border ${statusBadge.bg}`}>
            {statusBadge.label}
          </span>
          {product.ownerType === 2 && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border bg-[#34D399]/20 text-black border-[#34D399]/40 flex items-center gap-1">
              <Store className="w-3 h-3" />
              <span>{isRtl ? 'متجر معتمد' : 'Store'}</span>
            </span>
          )}
        </div>

        {/* عدد الصور إن وجد أكثر من 1 */}
        {Array.isArray(product.images) && product.images.length > 1 && (
          <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-md text-black text-[11px]">
            {product.images.length} {isRtl ? 'صور' : 'photos'}
          </div>
        )}
      </div>

      {/* 2. محتوى البطاقة */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 gap-3">
        {/* الاسم والتصنيف */}
        <div>
          <div className="flex items-center justify-between text-xs text-black mb-1">
            <span className="text-black font-medium truncate max-w-[150px]">
              {product.categoryName || (isRtl ? 'سوق الغنم' : 'Sheep Market')}
            </span>
            {product.breedName && (
              <span className="text-black truncate max-w-[120px]">
                {product.breedName}
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-black group-hover:text-black transition-colors line-clamp-1">
            {product.name}
          </h3>
        </div>

        {/* المواصفات السريعة (العمر، الوزن، الموقع) */}
        <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-800/60 text-center text-xs">
          <div className="flex flex-col items-center justify-center p-1 rounded-lg bg-[#F4F8F5]">
            <div className="flex items-center gap-1 text-black">
              <Calendar className="w-3 h-3 text-black" />
              <span>{isRtl ? 'العمر' : 'Age'}</span>
            </div>
            <span className="font-semibold text-black mt-0.5">{product.age} {isRtl ? 'سنة' : 'yr'}</span>
          </div>

          <div className="flex flex-col items-center justify-center p-1 rounded-lg bg-[#F4F8F5]">
            <div className="flex items-center gap-1 text-black">
              <Scale className="w-3 h-3 text-black" />
              <span>{isRtl ? 'الوزن' : 'Weight'}</span>
            </div>
            <span className="font-semibold text-black mt-0.5">{product.wight} {isRtl ? 'كجم' : 'kg'}</span>
          </div>

          <div className="flex flex-col items-center justify-center p-1 rounded-lg bg-[#F4F8F5]">
            <div className="flex items-center gap-1 text-black">
              <MapPin className="w-3 h-3 text-black" />
              <span>{isRtl ? 'الموقع' : 'City'}</span>
            </div>
            <span className="font-semibold text-black mt-0.5 truncate max-w-[70px]">{product.address || '—'}</span>
          </div>
        </div>

        {/* وصف مقتضب */}
        {product.description && (
          <p className="text-xs text-black line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        )}

        {/* 3. السعر وأزرار التحكم */}
        <div className="mt-auto pt-3 border-t border-[#D3E2D8] flex items-center justify-between">
          <div>
            <span className="text-[11px] text-black block">{isRtl ? 'السعر المطلوب' : 'Price'}</span>
            <PriceDisplay
              amount={Number(product.fixed_Price || 0)}
              className="text-base sm:text-lg font-bold text-black"
              currencyClassName="text-xs font-normal text-black"
              approxClassName="text-[11px] font-medium text-zinc-600 block mt-0.5"
            />
          </div>

          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {isOwner && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                title={isRtl ? 'تعديل السعر والوصف' : 'Edit Price & Description'}
                className="p-2 rounded-xl bg-[#EAF2EC] text-black hover:text-black hover:bg-[#C5D9CC] transition-colors"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}

            {isOwner && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(product)}
                title={isRtl ? 'حذف المنتج' : 'Delete Product'}
                className="p-2 rounded-xl bg-red-500/10 text-black hover:bg-red-500/20 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onViewDetails(product)}
              className="px-3 py-1.5 rounded-xl bg-[#34D399]/10 hover:bg-[#34D399]/20 text-black text-xs font-semibold transition-colors flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isRtl ? 'التفاصيل' : 'Details'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
