import React from 'react';
import { Database, LogOut, Settings } from 'lucide-react';

interface AppHeaderProps {
  currentRole: 'LOGIN' | 'CS' | 'ADMIN' | 'OWNER';
  activeCSName: string;
  databaseService: any;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export default function AppHeader({
  currentRole,
  activeCSName,
  databaseService,
  onOpenSettings,
  onLogout,
}: AppHeaderProps) {
  return (
    <header
      id="main_header"
      className="bg-slate-900 border-b border-slate-800 py-3 sm:py-4 px-4 sm:px-6 md:px-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 sticky top-0 z-40 text-white shadow-lg"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-500 text-slate-950 rounded-xl flex items-center justify-center font-black tracking-tighter text-lg sm:text-xl shadow-md shrink-0">
          KS
        </div>
        <div>
          <h1 className="text-base sm:text-xl font-bold tracking-tight flex items-center gap-2 leading-tight">
            CS MONITORIZER
            <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded-full font-mono border border-emerald-800">SCHEMA VERSION</span>
          </h1>
          <p className="text-[10px] sm:text-xs text-slate-400 font-medium">By Karya Semesta Grup</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
        <button
          id="db-badge-toggle"
          onClick={onOpenSettings}
          className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
            databaseService.isUsingSupabase()
              ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
              : 'bg-amber-950/60 border-amber-500/50 text-amber-300 hover:bg-amber-900/60'
          }`}
        >
          <Database className="w-3.5 h-3.5 animate-pulse shrink-0" />
          <span className="hidden xs:inline">Supabase Postgres {databaseService.isUsingSupabase() ? 'Connected' : '(Offline Mode)'}</span>
          <span className="xs:hidden">DB: {databaseService.isUsingSupabase() ? 'Connected' : 'Offline'}</span>
          <Settings className="w-3 h-3 ml-0.5 opacity-75 shrink-0" />
        </button>

        {currentRole !== 'LOGIN' && (
          <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-800 sm:border-slate-700">
            <span className="text-xs font-medium text-slate-300">
              <span className="hidden md:inline">Aktivitas: </span>
              <strong className="text-white font-bold bg-slate-800 px-2 py-1 rounded border border-slate-700">{currentRole === 'ADMIN' ? '👑 Admin' : currentRole === 'OWNER' ? '🌟 Owner' : `👩‍💻 CS ${activeCSName}`}</strong>
            </span>
            <button
              id="logout_btn"
              onClick={onLogout}
              className="flex items-center gap-1 bg-red-950/50 hover:bg-red-900/60 text-red-300 text-[10px] sm:text-xs font-bold px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg transition-colors cursor-pointer border border-red-900/50 shrink-0"
            >
              <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden xs:inline">Keluar</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
