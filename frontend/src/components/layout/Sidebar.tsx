import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  Home, 
  Calendar, 
  Calculator, 
  CreditCard,
  Building2,
  FileCheck,
  FolderOpen,
  Users,
  Settings,
  FileText,
  FileSignature,
  ShieldCheck,
  Trash2,
  UserCog,
  ChevronDown,
  X
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { SOLO_TITOLARE } from '../../services/ruolo';
import { clsx } from 'clsx';
import { PREDEFINITE, useImpostazioni } from '../../services/impostazioni';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

type Categoria = 'lavoro' | 'prestazioni' | 'amministrazione' | 'configurazione';
interface MenuItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  category: Categoria;
}

const menuItems: MenuItem[] = [
  // Navigazione principale
  {
    label: 'Dashboard',
    icon: Home,
    path: '/',
    category: 'lavoro'
  },
  {
    label: 'Agenda settimanale',
    icon: Calendar,
    path: '/planner',
    category: 'lavoro'
  },
  {
    label: 'Pratiche comunali e catastali',
    icon: Building2,
    path: '/comune-catasto',
    category: 'prestazioni'
  },
  {
    label: 'APE',
    icon: FileCheck,
    path: '/ape',
    category: 'prestazioni'
  },
  {
    label: 'Pratiche varie',
    icon: FolderOpen,
    path: '/varie',
    category: 'prestazioni'
  },
  // Strumenti
  {
    label: 'Preventivi',
    icon: FileText,
    path: '/preventivi',
    category: 'amministrazione'
  },
  {
    label: 'Lettere d’incarico',
    icon: FileSignature,
    path: '/lettere-incarico',
    category: 'amministrazione'
  },
  {
    label: 'Contabilità',
    icon: Calculator,
    path: '/contabilita',
    category: 'amministrazione'
  },
  {
    label: 'Spese',
    icon: CreditCard,
    path: '/spese',
    category: 'amministrazione'
  },
  {
    label: 'Rubrica',
    icon: Users,
    path: '/rubrica',
    category: 'amministrazione'
  },
  // Impostazioni
  {
    label: 'Parametri di sistema',
    icon: Settings,
    path: '/parametri',
    category: 'configurazione'
  },
  {
    label: 'Sicurezza e accessi',
    icon: ShieldCheck,
    path: '/sicurezza',
    category: 'configurazione'
  },
  {
    label: 'Collaboratori',
    icon: UserCog,
    path: '/collaboratori',
    category: 'configurazione'
  },
  {
    label: 'Cestino',
    icon: Trash2,
    path: '/cestino',
    category: 'configurazione'
  }
];

const GRUPPI: { id: Categoria; chiave: 'gruppoPratiche' | 'gruppoPrestazioni' | 'gruppoAmministrazione' | 'gruppoConfigurazione' }[] = [
  { id: 'lavoro', chiave: 'gruppoPratiche' },
  { id: 'prestazioni', chiave: 'gruppoPrestazioni' },
  { id: 'amministrazione', chiave: 'gruppoAmministrazione' },
  { id: 'configurazione', chiave: 'gruppoConfigurazione' },
];
const CHIAVE_CHIUSI = 'menu-gruppi-chiusi';
const leggiChiusi = (): Categoria[] => { try { return JSON.parse(localStorage.getItem(CHIAVE_CHIUSI) || '[]'); } catch { return []; } };

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }: SidebarProps) => {
  const location = useLocation();
  const { aspetto, menu } = useImpostazioni();
  const collaboratore = useAuthStore((s) => !!s.user?.collaboratore);
  const visibili = menuItems.filter((item) => !collaboratore || !SOLO_TITOLARE.includes(item.path));
  const [chiusi, setChiusi] = useState<Categoria[]>(leggiChiusi);
  const alterna = (id: Categoria) => {
    const n = chiusi.includes(id) ? chiusi.filter((c) => c !== id) : [...chiusi, id];
    setChiusi(n);
    localStorage.setItem(CHIAVE_CHIUSI, JSON.stringify(n));
  };

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  const NavItem = ({ item }: { item: MenuItem }) => (
    <NavLink
      to={item.path}
      onClick={onClose}
      className={clsx(
        'sidebar-item group relative',
        isActive(item.path) && 'sidebar-item-active'
      )}
    >
      {isActive(item.path) && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-white rounded-r" />
      )}
      <item.icon className={clsx(
        'w-5 h-5 flex-shrink-0',
        isActive(item.path) ? 'text-white' : 'text-neutral-400 group-hover:text-white'
      )} />
      <span className="sidebar-label leading-tight whitespace-nowrap">{menu[item.path] || item.label}</span>
    </NavLink>
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-ink-900/50 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-40 flex flex-col bg-neutral-900 transition-all duration-200',
        'w-max min-w-[300px] max-w-[85vw] lg:max-w-none lg:relative',
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )} style={{ backgroundColor: aspetto.coloreBarra }}>
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <img src={aspetto.logo || '/logo-az.png'} alt={`Logo ${aspetto.nome}`} className="h-9 w-auto object-contain" data-testid="sidebar-logo" />
            <div className="leading-tight" data-testid="sidebar-brand">
              <div className="font-display text-base font-bold text-white tracking-tight whitespace-nowrap">{aspetto.nome}</div>
              <div className="text-[11px] font-medium text-neutral-400 uppercase tracking-[0.14em] whitespace-nowrap">{aspetto.sottotitolo}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
          {GRUPPI.map(({ id, chiave }) => {
            const voci = visibili.filter((item) => item.category === id);
            if (!voci.length) return null;
            // Il gruppo della pagina aperta resta sempre visibile
            const aperto = !chiusi.includes(id) || voci.some((v) => isActive(v.path));
            return (
              <div key={id} data-testid={`sidebar-gruppo-${id}`}>
                <button type="button" onClick={() => alterna(id)} aria-expanded={aperto}
                  className="group flex w-full items-center justify-between rounded-md px-3 py-1 mb-1 text-left transition-colors hover:bg-white/5"
                  data-testid={`sidebar-gruppo-${id}-toggle`}>
                  <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider whitespace-nowrap group-hover:text-neutral-300">{menu[chiave] || PREDEFINITE.menu[chiave]}</span>
                  <ChevronDown className={clsx('h-3.5 w-3.5 text-neutral-500 transition-transform duration-200', !aperto && '-rotate-90')} />
                </button>
                {aperto && (
                  <div className="space-y-1">
                    {voci.map((item) => <NavItem key={item.path} item={item} />)}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-white/10">
          <div className="text-[11px] text-neutral-400 leading-relaxed">
            <div className="font-medium text-neutral-300">{aspetto.nomeCompleto}</div>
            <div>© {new Date().getFullYear()} · Area riservata</div>
          </div>
        </div>
      </aside>
    </>
  );
};
