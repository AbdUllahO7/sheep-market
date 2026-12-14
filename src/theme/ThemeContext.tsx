import { createContext, useState, useEffect, type ReactNode } from 'react';
import type { BrandConfig, MarketId } from '@/types/brand';
import { BRANDS_CONFIG, DEFAULT_MARKET_ID } from './brands.config';


export type ColorMode = 'light' | 'dark';

const COLOR_MODE_STORAGE_KEY = 'sheep_color_mode';

function getInitialColorMode(): ColorMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export interface ThemeContextType {
  activeMarketId: MarketId;
  brand: BrandConfig;
  setMarket: (marketId: MarketId) => void;
  availableMarkets: MarketId[];
  colorMode: ColorMode;
  isDark: boolean;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export interface ThemeProviderProps {
  children: ReactNode;
  initialMarketId?: MarketId;
}

export const ThemeProvider = ({
  children,
  initialMarketId = DEFAULT_MARKET_ID,
}: ThemeProviderProps) => {
  const [activeMarketId, setActiveMarketId] = useState<MarketId>(initialMarketId);
  const [colorMode, setColorModeState] = useState<ColorMode>(getInitialColorMode);

  const brand = BRANDS_CONFIG[activeMarketId] || BRANDS_CONFIG.sheep;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', activeMarketId);
    root.setAttribute('data-color-mode', colorMode);
    root.classList.toggle('dark', colorMode === 'dark');

    root.style.setProperty('--brand-primary', brand.colors.primary);
    root.style.setProperty('--brand-secondary', brand.colors.secondary);
    root.style.setProperty('--brand-medium', brand.colors.medium);
    root.style.setProperty('--brand-light', brand.colors.light);
    root.style.setProperty('--brand-surface', colorMode === 'dark' ? '#070D09' : brand.colors.surface);
    root.style.setProperty('--brand-bg', colorMode === 'dark' ? '#0D1610' : brand.colors.background);
    root.style.setProperty('--brand-text-primary', colorMode === 'dark' ? '#FFFFFF' : '#000000');
    root.style.setProperty('--brand-text-secondary', colorMode === 'dark' ? '#D3E2D8' : '#000000');
    root.style.setProperty('--brand-border', colorMode === 'dark' ? '#1E2E24' : brand.colors.border);

    try {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, colorMode);
    } catch {
      // Ignore storage access errors
    }

    if (activeMarketId !== 'sheep') {
      document.title = `${brand.name} | ${brand.slogan}`;
    }
  }, [activeMarketId, brand, colorMode]);

  const setMarket = (marketId: MarketId) => {
    if (BRANDS_CONFIG[marketId]) {
      setActiveMarketId(marketId);
    }
  };

  const setColorMode = (mode: ColorMode) => {
    setColorModeState(mode);
  };

  const toggleColorMode = () => {
    setColorModeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const availableMarkets: MarketId[] = ['horses', 'camels', 'sheep'];

  return (
    <ThemeContext.Provider
      value={{
        activeMarketId,
        brand,
        setMarket,
        availableMarkets,
        colorMode,
        isDark: colorMode === 'dark',
        setColorMode,
        toggleColorMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
