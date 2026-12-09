import React, { useState, useEffect } from 'react';
import Image from "@/compat/Image";
import {
  X,
  MapPin,
  Scale,
  Calendar,
  Store,
  Phone,
  MessageCircle,
  Edit3,
  Trash2,
  Share2,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Tag,
  Hash,
} from 'lucide-react';
import type { ProductItem } from '../types';
import { formatProductImageUrl, listingsService } from '../services/listingsService';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useToast } from '@/core/context/ToastContext';
import { useLanguage } from '@/i18n';

interface ProductDetailsModalProps {
  isOpen: boolean;
  product: ProductItem | null;
  isOwner?: boolean;
  onClose: () => void;
  onEdit?: (product: ProductItem) => void;
  onDeleted?: () => void;
}

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  isOpen,
  product: initialProduct,
  isOwner: isOwnerProp = false,
  onClose,
  onEdit,
  onDeleted,
}) => {
  const { toast } = useToast();
  const { isRtl, locale } = useLanguage();
  const { user } = useAuth();

  const [product, setProduct] = useState<ProductItem | null>(initialProduct);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // تحديث البيانات عند فتح النافذة واستدعاء تفاصيل المنتج الكاملة بالـ ID
  useEffect(() => {
    if (!isOpen || !initialProduct) return;

    setProduct(initialProduct);
    setSelectedImageIndex(0);
    setShowDeleteConfirm(false);

    // جلب التفاصيل الكاملة من السيرفر (GetProductById) للحصول على رقم الإعلان وهاتف البائع والصور
    let isMounted = true;
    setIsLoadingDetails(true);
    listingsService
      .getProductById(initialProduct.id)
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data) {
          setProduct((prev) => ({
            ...(prev || initialProduct),
            ...res.data,
          }));
        }
      })
      .catch((err) => {
        console.warn('Failed to load full product details:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingDetails(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, initialProduct]);

  if (!isOpen || !product) return null;

  // التحقق من ملكية المنتج
  const currentUserId = user?.id || (user as any)?.userId;
  const productOwnerId = product.owner_Id || product.userId;
  const isOwner =
    isOwnerProp ||
    Boolean(currentUserId && productOwnerId && String(currentUserId) === String(productOwnerId));

  // استخراج قائمة الصور (بما يشمل images و image_Name)
  const imageList: string[] = [];
  if (product.image_Name) {
    const formatted = formatProductImageUrl(product.image_Name);
    if (!imageList.includes(formatted)) imageList.push(formatted);
  }
  if (Array.isArray(product.images) && product.images.length > 0) {
    product.images.forEach((img: any) => {
      const raw = typeof img === 'string' ? img : img?.image_Name || img?.imageName || img?.url || img?.path;
      if (raw) {
        const formatted = formatProductImageUrl(raw);
        if (!imageList.includes(formatted)) {
          imageList.push(formatted);
        }
      }
    });
  }
  if (imageList.length === 0) {
    imageList.push('/Sheep/hero.png');
  }

  const activeImage = imageList[selectedImageIndex] || imageList[0];

  // اسم البائع ومعلومات الاتصال
  const sellerName =
    product.owner_Name ||
    product.user_Name ||
    product.business_Name ||
    product.userName ||
    (isRtl ? 'بائع معتمد' : 'Verified Seller');

  const sellerPhone = product.phone_Number || product.userPhone || '';

  // السلالة والتصنيف
  const categoryTitle =
    product.category_Name || product.categoryName || (isRtl ? 'سوق الغنم' : 'Market');

  const breedTitle =
    product.breed_Name && product.breed_Name !== 'string'
      ? product.breed_Name
      : isRtl
      ? 'عربي أصيل'
      : 'Pure Arabian';

  // حالة المنتج
  const getStatusBadge = () => {
    switch (product.status) {
      case 2:
        return { label: isRtl ? 'محجوز' : 'Reserved', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
      case 3:
        return { label: isRtl ? 'تم البيع' : 'Sold', bg: 'bg-red-500/20 text-red-300 border-red-500/30' };
      default:
        return { label: isRtl ? 'متاح للبيع' : 'Available', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
    }
  };

  const statusBadge = getStatusBadge();

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await listingsService.deleteProduct(product.id);
      if (res.success) {
        toast.success(
          isRtl ? 'تم حذف المنتج بنجاح من السوق.' : 'The product was deleted successfully.',
          isRtl ? 'تم حذف المنتج' : 'Product Deleted'
        );
        setShowDeleteConfirm(false);
        onClose();
        if (onDeleted) onDeleted();
      } else {
        toast.error(
          res.message || (isRtl ? 'تعذر حذف المنتج' : 'Failed to delete'),
          isRtl ? 'فشل العملية' : 'Delete Failed'
        );
      }
    } catch (err: any) {
      toast.error(
        err?.message || (isRtl ? 'حدث خطأ غير متوقع' : 'Unexpected error'),
        isRtl ? 'خطأ' : 'Error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleShare = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.info(
        isRtl ? 'تم نسخ رابط تفاصيل المنتج إلى الحافظة' : 'Product link copied to clipboard',
        isRtl ? 'تم نسخ الرابط' : 'Link Copied'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-3xl bg-[#0D1610] border border-zinc-800 rounded-3xl shadow-2xl p-5 sm:p-7 text-white max-h-[92vh] overflow-y-auto custom-scrollbar my-6">
        {/* 1. شريط الرأس النظيف (Header Bar) - يمنع أي تداخل أو قص */}
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1.5 rounded-lg bg-[#34D399]/10 text-[#34D399] border border-[#34D399]/20 shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="flex items-center gap-2 truncate text-xs">
              <span className="font-semibold text-zinc-300 truncate">{categoryTitle}</span>
              {product.ads_Number && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[#34D399] shrink-0">
                  {product.ads_Number}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title={isRtl ? 'مشاركة' : 'Share'}
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title={isRtl ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. معرض الصور الرئيسي */}
        <div className="space-y-3 mb-6">
          <div className="relative w-full h-64 sm:h-80 md:h-96 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800">
            <Image
              src={activeImage}
              alt={product.name}
              fill
              unoptimized={Boolean(activeImage && activeImage.startsWith('http'))}
              className="object-cover"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* شارات الحالة ونوع البائع */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border ${statusBadge.bg}`}>
                {statusBadge.label}
              </span>
              {product.ownerType === 2 && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md border bg-[#34D399]/20 text-[#6EE7B7] border-[#34D399]/40 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'متجر معتمد' : 'Verified Store'}</span>
                </span>
              )}
            </div>
          </div>

          {/* المصغرات إن وُجدت أكثر من صورة */}
          {imageList.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
              {imageList.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                    selectedImageIndex === idx
                      ? 'border-[#34D399] scale-105 shadow-md shadow-[#34D399]/20'
                      : 'border-zinc-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={url}
                    alt={`Thumbnail ${idx + 1}`}
                    fill
                    unoptimized={Boolean(url && url.startsWith('http'))}
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. بيانات المنتج الأساسية */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                <span className="text-[#34D399] font-semibold">{categoryTitle}</span>
                <span>•</span>
                <span>{breedTitle}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">
                {product.name}
              </h1>
            </div>

            <div className="p-3 sm:px-5 sm:py-2.5 rounded-2xl bg-[#34D399]/10 border border-[#34D399]/30 text-right sm:text-left shrink-0">
              <span className="text-xs text-zinc-400 block">{isRtl ? 'السعر المطلوب' : 'Price'}</span>
              <span className="text-xl sm:text-2xl font-black text-[#6EE7B7]">
                {Number(product.fixed_Price || 0).toLocaleString()} <span className="text-xs font-normal text-zinc-300">{isRtl ? 'ر.س' : 'SAR'}</span>
              </span>
            </div>
          </div>

          {/* المواصفات الرئيسية (العمر، الوزن، الموقع، الحالة) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800/80">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-zinc-800 text-[#34D399]">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] text-zinc-400 block">{isRtl ? 'العمر' : 'Age'}</span>
                <span className="text-sm font-bold text-white">{product.age} {isRtl ? 'سنوات' : 'years'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-zinc-800 text-[#34D399]">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] text-zinc-400 block">{isRtl ? 'الوزن' : 'Weight'}</span>
                <span className="text-sm font-bold text-white">{product.wight} {isRtl ? 'كجم' : 'kg'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-zinc-800 text-[#34D399]">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] text-zinc-400 block">{isRtl ? 'الموقع' : 'Location'}</span>
                <span className="text-sm font-bold text-white truncate max-w-[110px] block">{product.address || '—'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-zinc-800 text-[#34D399]">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] text-zinc-400 block">{isRtl ? 'التوثيق' : 'Verified'}</span>
                <span className="text-sm font-bold text-emerald-400">{isRtl ? 'معتمد' : 'Verified'}</span>
              </div>
            </div>
          </div>

          {/* الوصف الكامل */}
          <div>
            <h3 className="text-sm font-bold text-zinc-300 mb-2">
              {isRtl ? 'تفاصيل ومعلومات الغنم' : 'Horse Description & Notes'}
            </h3>
            <p className="text-sm text-zinc-300 leading-relaxed bg-zinc-900/40 p-4 rounded-2xl border border-zinc-800/60 whitespace-pre-line">
              {product.description || (isRtl ? 'لا يوجد وصف مضاف لهذا المنتج.' : 'No description provided.')}
            </p>
          </div>

          {/* 4. بطاقة البائع والتواصل المباشر */}
          <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#34D399]/20 border border-[#34D399]/40 flex items-center justify-center text-[#6EE7B7] font-bold shrink-0">
                {sellerName ? sellerName.slice(0, 2).toUpperCase() : 'خ'}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">{sellerName}</h4>
                <span className="text-xs text-zinc-400">
                  {product.ownerType === 2
                    ? isRtl ? 'متجر فروسية معتمد' : 'Verified Tack Store'
                    : isRtl ? 'بائع غنم معتمد' : 'Verified Seller'}
                </span>
              </div>
            </div>

              <div className="text-xs text-zinc-500">
                {isRtl ? 'التواصل عبر منصة سوق الغنم' : 'Contact via Sheep Market'}
              </div>
          </div>

          {/* تأكيد الحذف */}
          {showDeleteConfirm && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in duration-200">
              <div className="text-xs text-red-300">
                {isRtl ? 'هل أنت متأكد من رغبتك في حذف هذا المنتج نهائياً من السوق؟' : 'Are you sure you want to delete this product?'}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                  className="px-3 py-1.5 rounded-xl border border-zinc-700 text-zinc-300 text-xs hover:bg-zinc-800 cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? (isRtl ? 'جاري الحذف...' : 'Deleting...') : (isRtl ? 'نعم، احذف' : 'Yes, Delete')}
                </button>
              </div>
            </div>
          )}

          {/* 5. أزرار التحكم للبائع / صاحب المنتج */}
          {isOwner && (
            <div className="pt-4 border-t border-zinc-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isRtl ? 'حذف المنتج' : 'Delete Product'}</span>
              </button>

              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(product);
                  }}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#6EE7B7] text-black text-xs font-bold hover:brightness-110 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'تعديل السعر والوصف' : 'Edit Price & Description'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
