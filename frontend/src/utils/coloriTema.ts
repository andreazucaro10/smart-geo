import { useCallback } from 'react';
import { useThemeStore } from '../store/themeStore';
import { useTemaAttivo } from './temaPersonalizzato';

// Modalità scura: ogni colore salvato viene ricondotto a una tinta unica e più scura della sua famiglia
const PALETTE_SCURA = {
  grigio: '#5A5A5A',
  rosso: '#8C2B24',
  arancio: '#A8661F',
  giallo: '#8C8722',
  verde: '#2F8A2C',
  azzurro: '#1F8098',
  blu: '#24557E',
  viola: '#634C93',
};

const famiglia = (hex: string): keyof typeof PALETTE_SCURA | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (max === 0 || d / max < 0.25) return 'grigio';
  const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  if (h < 18 || h >= 330) return 'rosso';
  if (h < 45) return 'arancio';
  if (h < 75) return 'giallo';
  if (h < 165) return 'verde';
  if (h < 197) return 'azzurro';
  if (h < 250) return 'blu';
  return 'viola';
};

export const coloreScuro = (hex: string) => {
  const f = famiglia(hex);
  return f ? PALETTE_SCURA[f] : hex;
};

export const useTonoColore = () => {
  const isDark = useThemeStore((s) => s.isDark);
  const tema = useTemaAttivo();
  return useCallback((hex: string, chiave?: string) => {
    const scelto = chiave && tema[isDark ? 'scuro' : 'chiaro']?.[`colore:${chiave}`]?.sfondo;
    if (scelto) return scelto;
    return isDark && hex ? coloreScuro(hex) : hex;
  }, [isDark, tema]);
};
