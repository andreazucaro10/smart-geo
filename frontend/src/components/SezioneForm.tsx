import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface Props {
  titolo: string;
  icona: LucideIcon;
  testId: string;
  children: React.ReactNode;
}

// Riquadro con titolo usato nei popup delle pratiche, nello stesso stile di «Proprietari e contatti»
export const SezioneForm: React.FC<Props> = ({ titolo, icona: Icona, testId, children }) => (
  <section className="rounded-md border border-ink-200 bg-ink-50 p-4 space-y-4" data-testid={testId}>
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
      <Icona className="w-4 h-4" />
      {titolo}
    </div>
    {children}
  </section>
);
