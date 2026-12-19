import React, { useState } from 'react';
import {
  Captions,
  Eye,
  Globe,
  HeartPulse,
  Menu,
  MessageCircleHeart,
  PhoneCall,
  UserCircle2,
  X,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { LiveGoogleDiscovery } from './components/LiveGoogleDiscovery';
import { SaathiView } from './components/SaathiView';
import { CareAndSchemesView } from './components/CareAndSchemesView';
import { EmergencyView } from './components/EmergencyView';
import { PortalsView } from './components/PortalsView';
import { AppTab, LANGUAGES, SupportedLang, getUiCopy } from './types';

function AppShell() {
  const {
    language,
    setLanguage,
    blindMode,
    toggleBlindMode,
    hearingMode,
    toggleHearingMode,
    announce,
    liveCaption,
    user,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [saathiPrompt, setSaathiPrompt] = useState<string | undefined>(undefined);
  const [focusHospitalId, setFocusHospitalId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // First-login 10-language selector gate
  if (!language) {
    return (
      <main className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12">
        <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-10 space-y-8">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center">
              <HeartPulse className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              JeevanCare AI
            </h1>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
              Choose your preferred language to access verified hospitals, nearby Google Maps discovery, multilingual AI Saathi navigation, and emergency 112 escalation.
            </p>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-5 gap-3"
            role="group"
            aria-label="Select preferred Indian language"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setLanguage(lang.code);
                  announce(`${lang.englishName} selected.`);
                }}
                className="min-h-[64px] px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-700 transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <span className="text-base font-semibold text-slate-900 leading-tight">
                  {lang.nativeName}
                </span>
                <span className="text-[11px] text-slate-500">{lang.englishName}</span>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>Supports 10 Indian languages · Blind &amp; Low-Vision Voice Mode · Hearing-Impaired Captions</span>
            <a
              href="tel:112"
              data-emergency="true"
              className="inline-flex items-center gap-1.5 font-semibold text-red-700 hover:underline whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              Emergency 112
            </a>
          </div>
        </div>
      </main>
    );
  }

  const copy = getUiCopy(language);

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'discover', label: copy.navDiscover },
    { id: 'saathi', label: copy.navSaathi },
    { id: 'care', label: copy.navCare },
    { id: 'emergency', label: copy.navEmergency },
    { id: 'portals', label: copy.navPortals },
  ];

  const handleNavigateSaathi = (prompt?: string) => {
    if (prompt) setSaathiPrompt(prompt);
    setActiveTab('saathi');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookHospital = (hospitalId: string) => {
    setFocusHospitalId(hospitalId);
    setActiveTab('emergency');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabSelect = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    const label = navItems.find((i) => i.id === tab)?.label || tab;
    announce(`${label} view opened.`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleTabSelect('discover')}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none focus:ring-2 focus:ring-teal-700 rounded-lg cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <HeartPulse className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
              JeevanCare AI
            </span>
          </button>

          {/* Zone 2: 5 concise single-line nav items (desktop) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary Emergency 112 CTA + mobile drawer button */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="tel:112"
              data-emergency="true"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-1"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>{copy.emergencyButton}</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Slim Accessibility & Language Toolbar (below header) */}
      <div className="bg-slate-100 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                toggleBlindMode();
                announce(
                  !blindMode
                    ? 'Blind and low-vision high contrast mode with voice enabled.'
                    : 'Standard visual mode restored.'
                );
              }}
              aria-pressed={blindMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-medium whitespace-nowrap cursor-pointer transition-colors ${
                blindMode
                  ? 'bg-amber-300 text-black border-black'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{blindMode ? 'Voice & Contrast: ON' : 'Blind / Low-Vision'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                toggleHearingMode();
                announce(
                  !hearingMode ? 'Live caption bar enabled.' : 'Live caption bar hidden.'
                );
              }}
              aria-pressed={hearingMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-medium whitespace-nowrap cursor-pointer transition-colors ${
                hearingMode
                  ? 'bg-teal-700 text-white border-teal-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              <Captions className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hearingMode ? 'Captions: ON' : 'Hearing Captions'}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <button
                type="button"
                onClick={() => handleTabSelect('portals')}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-800 font-medium cursor-pointer"
              >
                <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="truncate max-w-[140px]">{user.fullName}</span>
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sr-only">Language</span>
              <select
                value={language}
                onChange={(e) => {
                  const next = e.target.value as SupportedLang;
                  setLanguage(next);
                  const label = LANGUAGES.find((l) => l.code === next)?.englishName || next;
                  announce(`Language switched to ${label}.`);
                }}
                className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.englishName})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Live Caption Banner for Hearing-Impaired Mode */}
      {hearingMode && liveCaption && (
        <div
          role="status"
          aria-live="polite"
          className="bg-slate-900 text-white text-sm px-4 py-2 text-center border-b border-slate-700"
        >
          <span className="font-semibold text-teal-300 mr-2">Caption:</span>
          {liveCaption}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'discover' && (
          <LiveGoogleDiscovery
            onNavigateSaathi={handleNavigateSaathi}
            onBookHospital={handleBookHospital}
          />
        )}
        {activeTab === 'saathi' && (
          <SaathiView
            initialPrompt={saathiPrompt}
            onConsumeInitialPrompt={() => setSaathiPrompt(undefined)}
            onSwitchTab={handleTabSelect}
          />
        )}
        {activeTab === 'care' && <CareAndSchemesView />}
        {activeTab === 'emergency' && <EmergencyView focusHospitalId={focusHospitalId} />}
        {activeTab === 'portals' && <PortalsView />}
      </main>

      {/* Quiet Clinical Safety Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-medium text-slate-700">
              JeevanCare AI — Healthcare Navigation &amp; Verified Registry Platform
            </p>
            <p>
              Clinical safety notice: AI Saathi navigates only and does not diagnose or prescribe. Hospitals, bed counts, and blood stock appear only after self-registration and verification. For life-threatening emergencies in India, call{' '}
              <a href="tel:112" className="font-semibold text-red-700 hover:underline">
                112
              </a>
              .
            </p>
          </div>
          <div className="text-[11px] text-slate-400 shrink-0">
            Map listings powered by Google Maps Platform
          </div>
        </div>
      </footer>

      {/* Floating AI Saathi Trigger (hidden while already on AI Saathi tab) */}
      {activeTab !== 'saathi' && (
        <button
          type="button"
          onClick={() => handleNavigateSaathi()}
          aria-label="Open AI Saathi assistant"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 cursor-pointer transition-colors"
        >
          <MessageCircleHeart className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">{copy.navSaathi}</span>
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
