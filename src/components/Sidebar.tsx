import React from 'react';
import {
  BookOpen,
  FileSearch,
  FileSignature,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  X,
} from 'lucide-react';
import { ModuleId } from '../types/legal';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userEmail: string;
  userName: string;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'Legal AI Chat', icon: MessageSquareText },
  { id: 'analyzer', label: 'Document Analyzer', icon: FileSearch },
  { id: 'statutes', label: 'Statute Explorer', icon: BookOpen },
  { id: 'drafter', label: 'Legal Drafter', icon: FileSignature },
];

export function Sidebar({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userEmail,
  userName,
  onSignOut,
}: SidebarProps) {
  const initials = (userName || userEmail || 'LC')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleSelect = (id: ModuleId) => {
    onSelectModule(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="print:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`print:hidden fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-950 text-slate-200 border-r border-slate-800/80 transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[72px]' : 'lg:w-64'}`}
      >
        {/* Brand Row */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80 shrink-0">
          <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            {(!collapsed || mobileOpen) && (
              <span className="font-display text-lg font-semibold text-white tracking-tight truncate whitespace-nowrap">
                LexCore AI
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary modules" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                title={collapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  collapsed ? 'lg:justify-center lg:px-0' : ''
                } ${
                  active
                    ? 'bg-slate-800/95 text-white shadow-xs ring-1 ring-inset ring-amber-400/25'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                      active ? 'text-amber-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  {(!collapsed || mobileOpen) && <span className="truncate">{label}</span>}
                </span>
                {active && (!collapsed || mobileOpen) && (
                  <span
                    aria-hidden="true"
                    className="w-1 h-4 rounded-full bg-amber-400 shrink-0"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Collapse Control (Desktop) */}
        <div className="hidden lg:flex px-3 pb-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>

        {/* Account Footer */}
        <div className="border-t border-slate-800/80 p-3 shrink-0">
          <div
            className={`flex items-center gap-3 ${collapsed ? 'lg:flex-col lg:gap-2' : 'justify-between'}`}
          >
            <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'lg:justify-center' : ''}`}>
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-amber-300 shrink-0">
                {initials}
              </div>
              {(!collapsed || mobileOpen) && (
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{userName || 'Counsel'}</p>
                  <p className="text-[11px] text-slate-400 truncate">{userEmail}</p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
