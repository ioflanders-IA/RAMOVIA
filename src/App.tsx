import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MapTabScreen } from './components/map/MapTabScreen';
import { CalendarView } from './components/calendar/CalendarView';
import { ClientsView } from './components/clients/ClientsView';
import { InventoryView } from './components/inventory/InventoryView';
import { ReportsHub } from './components/report/ReportsHub';
import { PaymentsView } from './components/payments/PaymentsView';
import { QuotesView } from './components/quotes/QuotesView';
import { NaturandoView } from './components/naturando/NaturandoView';
import { WorkersView } from './components/workers/WorkersView';
import { WeatherView } from './components/weather/WeatherView';
import { WorkerView } from './components/worker/WorkerView';
import { AppTab } from './types';
import { LoginScreen } from './components/auth/LoginScreen';
import { WorkerPendingScreen } from './components/worker/WorkerPendingScreen';
import { DesktopSidebar } from './components/navigation/DesktopSidebar';
import { HamburgerDrawer } from './components/navigation/HamburgerDrawer';
import { AccountModal } from './components/account/AccountModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { TeamManagementView } from './components/admin/TeamManagementView';
import { FirebaseConfigModal } from './components/firebase/FirebaseConfigModal';
import {
  LayoutDashboard,
  MapPin,
  Calendar,
  Users,
  Package,
  FileCheck2,
  Menu,
  Flame,
  WifiOff,
  HardHat,
} from 'lucide-react';

const MainAppContent: React.FC = () => {
  const { currentUser, loadingAuth, logout } = useApp();
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');

  const [hamburgerOpen, setHamburgerOpen] = useState(false);
  const [showFirebaseModal, setShowFirebaseModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('ramovia_sidebar_collapsed') === 'true';
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('ramovia_sidebar_collapsed', String(next));
      return next;
    });
  };

  // 1. Loading state while checking Firebase Auth session
  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-[7px] text-slate-800 dark:text-slate-200">
        <div className="bg-white dark:bg-slate-900 p-[7px] px-6 rounded-[7px] shadow-xl border border-slate-200 dark:border-slate-800 flex items-center gap-[7px] text-xs font-bold space-x-2">
          <div className="w-5 h-5 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin" />
          <span>Sincronizzazione RAMOVIA Cloud in corso...</span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated state: Login required
  if (!currentUser) {
    return <LoginScreen />;
  }

  // 3. Worker pending linking state: Registered with Google but not yet linked by Admin
  if (currentUser.role === 'worker' && currentUser.linkedToAdmin === false) {
    return <WorkerPendingScreen currentUser={currentUser} onLogout={logout} />;
  }

  // 4. Fully authenticated view
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      
      {/* Desktop Left Vertical Sidebar */}
      <DesktopSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAccount={() => setShowAccountModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenTeamModal={() => setActiveTab('team')}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      {/* Top Navigation Bar */}
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenFirebaseModal={() => setShowFirebaseModal(true)}
        isSidebarCollapsed={isSidebarCollapsed}
      />

      {/* Offline Status Warning Bar */}
      {!isOnline && (
        <div className={`bg-amber-600 text-white text-xs px-[7px] py-[7px] flex items-center justify-center gap-[7px] font-medium m-[7px] rounded-[7px] shrink-0 transition-all duration-200 ${
          isSidebarCollapsed ? 'md:ml-[60px]' : 'md:ml-[210px]'
        }`}>
          <WifiOff className="w-3.5 h-3.5" />
          <span>Modalità Offline attiva · I dati inseriti sono salvati in cache locale.</span>
        </div>
      )}

      {/* Main Content Viewport with strict 7px spacing (5px on Preventivi) and desktop sidebar offset */}
      <main className={`flex-1 max-w-7xl w-full mx-auto transition-all duration-200 ${
        activeTab === 'quotes'
          ? 'p-[5px] pb-24 md:pb-[5px] space-y-[5px]'
          : 'p-[7px] pb-24 md:pb-[7px] space-y-[7px]'
      } ${
        isSidebarCollapsed ? 'md:pl-[60px]' : 'md:pl-[210px]'
      }`}>
        {currentUser.role === 'admin' ? (
          <>
            {activeTab === 'dashboard' && (
              <AdminDashboard onNavigateTab={(tab) => setActiveTab(tab as any)} />
            )}
            {activeTab === 'weather' && (
              <WeatherView onBack={() => setActiveTab('dashboard')} />
            )}
            {activeTab === 'map' && <MapTabScreen />}
            {activeTab === 'calendar' && <CalendarView />}
            {activeTab === 'workers' && <WorkersView />}
            {activeTab === 'team' && (
              <TeamManagementView onBack={() => setActiveTab('workers')} />
            )}
            {activeTab === 'clients' && <ClientsView />}
            {activeTab === 'inventory' && <InventoryView />}
            {activeTab === 'reports' && <ReportsHub />}
            {activeTab === 'naturando' && <NaturandoView />}
            {activeTab === 'payments' && <PaymentsView />}
            {activeTab === 'quotes' && <QuotesView />}
          </>
        ) : (
          /* WORKER VIEW - Mobile-First & Isolated */
          <>
            {activeTab === 'map' ? (
              <MapTabScreen />
            ) : activeTab === 'reports' ? (
              <ReportsHub />
            ) : (
              <WorkerView />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar: grid-cols-6 for 0 overflow, HOME & Clienti renamed, enlarged hamburger without text */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 py-1.5 px-0.5 grid grid-cols-6 items-center text-[10px] font-semibold text-slate-600 dark:text-slate-400 text-center overflow-hidden select-none">
        {currentUser.role === 'admin' ? (
          <>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'dashboard'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>HOME</span>
            </button>

            <button
              onClick={() => setActiveTab('map')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'map'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>Mappa</span>
            </button>

            <button
              onClick={() => setActiveTab('calendar')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'calendar'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Calendario</span>
            </button>

            <button
              onClick={() => setActiveTab('workers')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'workers'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <HardHat className="w-4 h-4" />
              <span>Operai</span>
            </button>

            <button
              onClick={() => setActiveTab('clients')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'clients'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Clienti</span>
            </button>

            {/* Enlarged Hamburger Menu Icon without text label */}
            <button
              onClick={() => setHamburgerOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors"
              title="Apri Menu Navigazione"
              aria-label="Apri Menu"
            >
              <Menu className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'dashboard'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Calendar className="w-5 h-5" />
              <span>I Miei Interventi</span>
            </button>

            <button
              onClick={() => setActiveTab('reports')}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] transition-colors ${
                activeTab === 'reports'
                  ? 'text-emerald-800 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <FileCheck2 className="w-5 h-5" />
              <span>Rapportini</span>
            </button>

            <button
              onClick={() => setHamburgerOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-0.5 rounded-[7px] text-slate-700 dark:text-slate-200 hover:text-emerald-800 transition-colors"
              title="Apri Menu"
              aria-label="Apri Menu"
            >
              <Menu className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
            </button>
          </>
        )}
      </nav>

      {/* Footer strictly stating 'powered by IOFALL' */}
      <footer className={`no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-[7px] text-xs text-slate-500 dark:text-slate-400 text-center transition-all duration-200 ${
        isSidebarCollapsed ? 'md:pl-[60px]' : 'md:pl-[210px]'
      }`}>
        <div className="max-w-7xl mx-auto flex items-center justify-center p-[7px]">
          <span className="font-medium text-slate-500 dark:text-slate-400">
            powered by IOFALL
          </span>
        </div>
      </footer>

      {/* Hamburger Drawer */}
      <HamburgerDrawer
        isOpen={hamburgerOpen}
        onClose={() => setHamburgerOpen(false)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAccount={() => setShowAccountModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenTeamModal={() => setActiveTab('team')}
      />

      {/* Account Profile Modal */}
      {showAccountModal && (
        <AccountModal onClose={() => setShowAccountModal(false)} />
      )}

      {/* App Settings Modal */}
      {showSettingsModal && (
        <SettingsModal
          onClose={() => setShowSettingsModal(false)}
          onOpenFirebaseConfig={() => setShowFirebaseModal(true)}
        />
      )}

      {/* Firebase Config Modal */}
      {showFirebaseModal && (
        <FirebaseConfigModal onClose={() => setShowFirebaseModal(false)} />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
