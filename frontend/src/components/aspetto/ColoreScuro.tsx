import React from 'react';
import { Moon } from 'lucide-react';
import { useImpostazioni } from '../../services/impostazioni';
import { coloreScuro } from '../../utils/coloriTema';

// Secondo colore usato in modalità scura (modificabile da Parametri → Aspetto)
export const ColoreScuro: React.FC<{ hex: string; chiave: string }> = ({ hex, chiave }) => {
  const scelto = useImpostazioni().tema?.scuro?.[`colore:${chiave}`]?.sfondo;
  const c = scelto || coloreScuro(hex);
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded bg-ink-900 px-1.5 py-0.5 text-[11px] text-neutral-300" title="Colore in modalità scura: si cambia in Parametri → Aspetto" data-testid={`colore-scuro-${chiave.replace(':', '-')}`}>
      <Moon className="h-3 w-3" />
      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c }} />
      <span className="font-mono">{c}</span>
    </span>
  );
};
