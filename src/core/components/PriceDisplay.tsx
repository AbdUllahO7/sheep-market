import React from 'react';
import { useCountry } from '@/core/context/CountryContext';
import { useLanguage } from '@/i18n';

interface PriceDisplayProps {
  amount: number;
  className?: string;
  currencyClassName?: string;
  approxClassName?: string;
}

/**
 * يعرض السعر الأصلي بالدينار الكويتي، وتحته السعر التقريبي بعملة المستخدم إذا كان من دولة أخرى.
 */
export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  amount,
  className = 'text-base sm:text-lg font-bold text-[#E5C158]',
  currencyClassName = 'text-xs font-normal text-zinc-300',
  approxClassName = 'text-[11px] font-medium text-zinc-400 block mt-0.5',
}) => {
  const { formatApproxCurrency } = useCountry();
  const { isRtl, locale } = useLanguage();

  const numericAmount = Number(amount || 0);
  const approxText = formatApproxCurrency(numericAmount, locale);

  return (
    <div className="inline-flex flex-col">
      <span className={className}>
        {numericAmount.toLocaleString()}{' '}
        <span className={currencyClassName}>{isRtl ? 'د.ك' : 'KWD'}</span>
      </span>
      {approxText && <span className={approxClassName}>{approxText}</span>}
    </div>
  );
};
