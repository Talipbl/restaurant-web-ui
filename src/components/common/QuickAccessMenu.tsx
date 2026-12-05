import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  LayoutGrid,
  Monitor,
  Grid,
  UtensilsCrossed,
  CalendarDays,
  Sparkles,
} from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';

interface QuickAccessItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentColor: {
    bg: string;
    hoverBg: string;
    border: string;
    iconBg: string;
    iconColor: string;
  };
}

const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
  {
    id: 'pos',
    titleKey: 'PosTerminal',
    defaultTitle: 'Hızlı Satış',
    descriptionKey: 'PosQuickDesc',
    defaultDescription: 'POS Terminali',
    path: '/pos',
    icon: Monitor,
    accentColor: {
      bg: 'bg-emerald-50/60 dark:bg-emerald-950/30',
      hoverBg: 'hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40',
      border: 'border-emerald-200/70 dark:border-emerald-800/50 hover:border-emerald-400',
      iconBg: 'bg-emerald-500 text-white shadow-emerald-500/30',
      iconColor: 'text-white',
    },
  },
  {
    id: 'tables',
    titleKey: 'Tables',
    defaultTitle: 'Masa Düzeni',
    descriptionKey: 'TablesQuickDesc',
    defaultDescription: 'Salon & Masalar',
    path: '/tables',
    icon: Grid,
    accentColor: {
      bg: 'bg-sky-50/60 dark:bg-sky-950/30',
      hoverBg: 'hover:bg-sky-100/70 dark:hover:bg-sky-900/40',
      border: 'border-sky-200/70 dark:border-sky-800/50 hover:border-sky-400',
      iconBg: 'bg-sky-500 text-white shadow-sky-500/30',
      iconColor: 'text-white',
    },
  },
  {
    id: 'kds',
    titleKey: 'KitchenDisplay',
    defaultTitle: 'Mutfak Ekranı',
    descriptionKey: 'KdsQuickDesc',
    defaultDescription: 'KDS Siparişler',
    path: '/kds',
    icon: UtensilsCrossed,
    accentColor: {
      bg: 'bg-amber-50/60 dark:bg-amber-950/30',
      hoverBg: 'hover:bg-amber-100/70 dark:hover:bg-amber-900/40',
      border: 'border-amber-200/70 dark:border-amber-800/50 hover:border-amber-400',
      iconBg: 'bg-amber-500 text-white shadow-amber-500/30',
      iconColor: 'text-white',
    },
  },
  {
    id: 'daily-operations',
    titleKey: 'DailyOperations',
    defaultTitle: 'Günlük Operasyon',
    descriptionKey: 'DailyOpsQuickDesc',
    defaultDescription: 'Gün Açılış & Kapanış',
    path: '/daily-operations',
    icon: CalendarDays,
    accentColor: {
      bg: 'bg-purple-50/60 dark:bg-purple-950/30',
      hoverBg: 'hover:bg-purple-100/70 dark:hover:bg-purple-900/40',
      border: 'border-purple-200/70 dark:border-purple-800/50 hover:border-purple-400',
      iconBg: 'bg-purple-500 text-white shadow-purple-500/30',
      iconColor: 'text-white',
    },
  },
];

export const QuickAccessMenu: React.FC = () => {
  const { user } = useAuthSnapshot();
  if (isHostUser(user)) {
    return null;
  }

  const { l } = useLocalization();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        handleClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleClose]);

  const handleNavigate = (path: string) => {
    handleClose();
    navigate({ to: path });
  };

  return (
    <div ref={menuRef} style={{ position: 'relative', display: 'inline-block' }}>
      {/* Trigger Button */}
      <button
        type="button"
        className={`btn btn-outline btn-icon ${isOpen ? 'ring-2 ring-emerald-500/30' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          borderRadius: '8px',
          width: '36px',
          height: '36px',
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        }}
        title={l('QuickAccess', 'Hızlı Erişim')}
        aria-label={l('QuickAccess', 'Hızlı Erişim')}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <LayoutGrid
          size={17}
          color={isOpen ? '#059669' : '#64748B'}
        />
      </button>

      {/* Popover Dropdown Panel */}
      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            zIndex: 1000,
            width: '310px',
            boxShadow: '0 15px 30px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          }}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3.5"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <div className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <Sparkles size={13} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                {l('QuickAccess', 'Hızlı Erişim')}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              {l('ShortcutsCount', '4 Kısayol')}
            </span>
          </div>

          {/* 4 Square Tiles Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_ACCESS_ITEMS.map((item) => {
              const Icon = item.icon;
              const title = l(item.titleKey, item.defaultTitle);
              const description = l(item.descriptionKey, item.defaultDescription);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.path)}
                  className={`group relative flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all duration-150 cursor-pointer aspect-square ${item.accentColor.bg} ${item.accentColor.hoverBg} ${item.accentColor.border} hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-emerald-500/20`}
                >
                  <div
                    className={`flex items-center justify-center w-10 h-10 rounded-xl mb-2 shadow-xs transition-transform duration-150 group-hover:scale-110 ${item.accentColor.iconBg}`}
                  >
                    <Icon size={19} className={item.accentColor.iconColor} />
                  </div>

                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight group-hover:text-slate-950 dark:group-hover:text-white truncate w-full px-1">
                    {title}
                  </span>

                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate w-full px-1">
                    {description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default QuickAccessMenu;
