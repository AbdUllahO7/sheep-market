import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, CheckCircle2, Tag, X } from 'lucide-react';
import type { CategoryOpeningClosingItem, UserProductPackageItem } from '../types';
import { formatCategoryIconUrl } from '../services/listingsService';

interface CategoryPickerProps {
  categories: CategoryOpeningClosingItem[];
  value: number | '';
  onChange: (id: number) => void;
  activePackagesMap: Record<number, UserProductPackageItem>;
  showPackageStatus: boolean;
  isRtl: boolean;
  accentColor?: string;
}

/** أيقونة التصنيف داخل دائرة بإطار أسود — الأيقونة تأتي من الباك اند */
const CategoryIconCircle: React.FC<{ icon?: string; name: string; size: 'sm' | 'lg'; selected?: boolean; accentColor: string }> = ({
  icon,
  name,
  size,
  selected,
  accentColor,
}) => {
  const [failed, setFailed] = useState(false);
  const src = formatCategoryIconUrl(icon);
  const dim = size === 'lg' ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-9 h-9';
  const imgDim = size === 'lg' ? 'w-9 h-9 sm:w-11 sm:h-11' : 'w-5 h-5';

  useEffect(() => setFailed(false), [src]);

  return (
    <span
      className={`${dim} shrink-0 rounded-full bg-[#EAF2EC] flex items-center justify-center overflow-hidden transition-all ${
        size === 'lg' ? 'border-[2.5px]' : 'border-2'
      }`}
      style={{
        borderColor: '#000000',
        boxShadow: selected ? `0 0 0 3px ${accentColor}` : undefined,
      }}
    >
      {src && !failed ? (
        <img src={src} alt={name} className={`${imgDim} object-contain`} onError={() => setFailed(true)} />
      ) : (
        <Tag className={`${imgDim} text-black`} strokeWidth={1.75} />
      )}
    </span>
  );
};

export const CategoryPicker: React.FC<CategoryPickerProps> = ({
  categories,
  value,
  onChange,
  activePackagesMap,
  showPackageStatus,
  isRtl,
  accentColor = '#D4AF37',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = categories.find((c) => Number(c.id) === Number(value));

  useEffect(() => {
    if (!isOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const getPkg = (id: number) => {
    const pkg = activePackagesMap[Number(id)];
    return pkg && pkg.isActive && pkg.remainingProducts > 0 ? pkg : null;
  };

  const selectedPkg = selected ? getPkg(selected.id) : null;

  return (
    <div ref={containerRef} className="relative">
      {/* زر عرض القسم المختار */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-white border border-[#D3E2D8] text-black text-sm outline-none transition-all cursor-pointer text-start"
        style={isOpen ? { borderColor: accentColor } : undefined}
      >
        {selected ? (
          <>
            <CategoryIconCircle icon={selected.icon || selected.image} name={selected.name} size="sm" accentColor={accentColor} />
            <span className="flex-1 min-w-0">
              <span className="block truncate font-semibold">{selected.name}</span>
              {showPackageStatus && (
                <span className={`block text-[11px] ${selectedPkg ? 'text-black' : 'text-black'}`}>
                  {selectedPkg
                    ? isRtl
                      ? `باقة فعالة: متبقي ${selectedPkg.remainingProducts}`
                      : `Active: ${selectedPkg.remainingProducts} left`
                    : isRtl
                    ? 'بدون باقة فعالة'
                    : 'No active package'}
                </span>
              )}
            </span>
          </>
        ) : (
          <span className="flex-1 text-black py-1.5">{isRtl ? 'اختر القسم' : 'Select Category'}</span>
        )}
        <ChevronDown className={`w-4 h-4 text-black shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* شبكة التصنيفات (أيقونات دائرية بإطار أسود) */}
      {isOpen && (
        <div
          role="listbox"
          className="absolute z-30 mt-2 inset-x-0 rounded-2xl bg-white border border-[#D3E2D8] shadow-2xl shadow-black/60 flex flex-col max-h-[min(460px,65vh)] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[#D3E2D8] bg-white">
            <span className="text-sm font-bold text-black">{isRtl ? 'اختر القسم' : 'Select Category'}</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full text-black hover:text-black hover:bg-[#D3E2D8] cursor-pointer"
              aria-label={isRtl ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5">
            {categories.length === 0 ? (
              <p className="text-center text-xs text-black py-6">{isRtl ? 'لا توجد أقسام متاحة' : 'No categories available'}</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-3 gap-y-4">
                {categories.map((c) => {
                  const isSelected = Number(c.id) === Number(value);
                  const pkg = showPackageStatus ? getPkg(c.id) : null;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(Number(c.id));
                        setIsOpen(false);
                      }}
                      className="group flex flex-col items-center gap-2 cursor-pointer focus:outline-none"
                    >
                      <span className="relative transition-transform group-hover:scale-105">
                        <CategoryIconCircle
                          icon={c.icon || c.image}
                          name={c.name}
                          size="lg"
                          selected={isSelected}
                          accentColor={accentColor}
                        />
                        {pkg && (
                          <span
                            className="absolute -top-0.5 -end-0.5 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center"
                            title={isRtl ? `باقة فعالة: متبقي ${pkg.remainingProducts}` : `Active: ${pkg.remainingProducts} left`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-black" />
                          </span>
                        )}
                      </span>
                      <span className={`text-xs sm:text-sm font-bold text-center leading-tight text-black ${isSelected ? 'underline underline-offset-4' : ''}`}>
                        {c.name}
                      </span>
                      {pkg && (
                        <span className="text-[10px] font-semibold text-black -mt-1">
                          {isRtl ? `متبقي ${pkg.remainingProducts}` : `${pkg.remainingProducts} left`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryPicker;
