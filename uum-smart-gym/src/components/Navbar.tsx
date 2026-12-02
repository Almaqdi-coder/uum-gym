import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView, UserProfile } from '../types/gym';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView, sectionId?: string) => void;
  isAuthenticated: boolean;
  userProfile: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  signingIn: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  isAuthenticated,
  userProfile,
  onSignIn,
  onSignOut,
  signingIn,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdminOrStaff = userProfile?.role === 'admin' || userProfile?.role === 'staff';

  const handleNavClick = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#060D1A]/90 backdrop-blur-md border-b border-blue-400/15">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('landing', 'top')}
          className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-blue-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
        >
          UUM Smart Gym
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'zones')}
                className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Training Zones
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'schedule')}
                className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Live Schedule
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'entry-pass')}
                className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Entry Pass
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'how-it-works')}
                className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                How It Works
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'top')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-8 ${
                  currentView === 'landing'
                    ? 'text-white underline decoration-blue-500'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Campus Home
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-8 ${
                  currentView === 'dashboard'
                    ? 'text-white underline decoration-blue-500'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Book Session
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard', 'my-bookings')}
                className="text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                My Passes
              </button>
              {isAdminOrStaff && (
                <button
                  type="button"
                  onClick={() => handleNavClick('admin')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-8 ${
                    currentView === 'admin'
                      ? 'text-white underline decoration-blue-500'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Admin Console
                </button>
              )}
            </>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {signingIn ? 'Signing In…' : 'Sign In'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="px-5 py-2.5 bg-[#0F1E36] hover:bg-[#162947] border border-blue-400/20 text-slate-200 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              Sign Out
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="md:hidden p-2.5 rounded-lg bg-[#0F1E36] border border-blue-400/20 text-slate-200 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-blue-400/15 bg-[#0A1529] px-6 py-4 space-y-3">
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'zones')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                Training Zones
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'schedule')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                Live Schedule
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'entry-pass')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                Entry Pass
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'how-it-works')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                disabled={signingIn}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg"
              >
                {signingIn ? 'Signing In…' : 'Sign In'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('landing', 'top')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                Campus Home
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                Book Session
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard', 'my-bookings')}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-200"
              >
                My Passes
              </button>
              {isAdminOrStaff && (
                <button
                  type="button"
                  onClick={() => handleNavClick('admin')}
                  className="block w-full text-left py-2.5 text-sm font-medium text-blue-300"
                >
                  Admin Console
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full py-2.5 px-4 bg-[#0F1E36] border border-blue-400/20 text-slate-200 text-sm font-medium rounded-lg"
              >
                Sign Out
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
};
