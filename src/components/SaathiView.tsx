import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FileImage,
  Mic,
  MicOff,
  Send,
  Volume2,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppTab, SearchIntent, getSpeechLocale, getUiCopy } from '../types';

interface SaathiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  emergencyNumber?: string | null;
  disclaimer?: string;
  suggestedTab?: AppTab;
  suggestedSearch?: SearchIntent | null;
  verifiedMatches?: Array<{ id: string; name: string; specialty?: string; phone?: string }>;
}

interface SaathiViewProps {
  initialPrompt?: string;
  onConsumeInitialPrompt: () => void;
  onSwitchTab: (tab: AppTab) => void;
}

export const SaathiView: React.FC<SaathiViewProps> = ({
  initialPrompt,
  onConsumeInitialPrompt,
  onSwitchTab,
}) => {
  const { language, userCoords, announce, setPendingSearch } = useApp();
  const lang = language || 'en';
  const copy = getUiCopy(lang);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<SaathiMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'mr'
          ? 'नमस्कार! मी JeevanCare AI साथी आहे. जवळची प्रमाणित रुग्णालये, डॉक्टर, आरोग्य शिबिरे किंवा सरकारी योजना शोधण्यासाठी मला मराठीत, हिंदीत किंवा इंग्रजीत विचारा.'
          : lang === 'hi'
          ? 'नमस्ते! मैं JeevanCare AI साथी हूँ। अपने पास के सत्यापित अस्पताल, डॉक्टर, स्वास्थ्य शिविर या सरकारी योजनाओं के बारे में पूछें।'
          : 'Welcome to AI Saathi. Ask in any of the 10 supported Indian languages to locate nearby hospitals, specialists, free health camps, or government health schemes.',
      disclaimer:
        'AI Saathi assists healthcare navigation only. It does not diagnose illness or prescribe medications. For emergencies in India, dial 112.',
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prescription OCR Draft State
  const [ocrText, setOcrText] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<{
    status: string;
    extractedLines: string[];
    lowConfidenceNotes: string;
    warning: string;
  } | null>(null);

  const sendPrompt = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || busy) return;
    setError(null);
    setBusy(true);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean },
    ]);
    setInput('');

    try {
      const res = await fetch('/api/saathi/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          utterance: clean,
          language: lang,
          lat: userCoords?.lat ?? null,
          lng: userCoords?.lng ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to reach AI Saathi.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          emergencyNumber: data.emergencyNumber,
          disclaimer: data.disclaimer,
          suggestedTab: data.suggestedTab,
          suggestedSearch: data.suggestedSearch,
          verifiedMatches: data.verifiedMatches,
        },
      ]);
      announce(data.reply);
    } catch (err: any) {
      setError(err?.message || 'AI Saathi encountered a network error.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      void sendPrompt(initialPrompt);
      onConsumeInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleVoiceToggle = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        'Speech recognition is unavailable in this browser. Please type your request below.'
      );
      return;
    }
    if (listening) return;
    setError(null);
    const rec = new SpeechRec();
    rec.lang = getSpeechLocale(lang);
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      setError('Could not capture voice audio. Check microphone permissions or type instead.');
    };
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        void sendPrompt(transcript);
      }
    };
    rec.start();
  };

  const speakMessage = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = getSpeechLocale(lang);
    window.speechSynthesis.speak(u);
  };

  const handleOcrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    setOcrResult(null);
    setOcrBusy(true);
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => {
          const result = String(reader.result || '');
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/ocr/prescription-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          language: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not process prescription image.');
      setOcrResult(data);
      announce('Unverified prescription draft extracted. Please confirm every line with a doctor.');
    } catch (err: any) {
      setOcrError(err?.message || 'OCR draft extraction failed.');
    } finally {
      setOcrBusy(false);
    }
  };

  const handleOcrTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ocrText.trim()) return;
    setOcrError(null);
    setOcrResult(null);
    setOcrBusy(true);
    try {
      const res = await fetch('/api/ocr/prescription-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: ocrText, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not create OCR draft.');
      setOcrResult(data);
    } catch (err: any) {
      setOcrError(err?.message || 'Failed to parse prescription text.');
    } finally {
      setOcrBusy(false);
    }
  };

  const quickPrompts = [
    'मला जवळचा हाडांचा डॉक्टर शोधायचा आहे',
    'Which government schemes cover maternity care in Maharashtra?',
    'Find a nearby cardiologist and help me prepare questions',
    'Severe chest pain and breathing trouble',
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Main Conversation Column */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[560px]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">AI Saathi Navigator</h1>
            <p className="text-xs text-slate-500">
              Multilingual care navigation · Instant 112 red-flag safety gate
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">Lang: {lang.toUpperCase()}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : m.emergencyNumber
                    ? 'bg-red-50 border border-red-300 text-red-950'
                    : 'bg-slate-100 text-slate-900'
                }`}
              >
                {m.emergencyNumber && (
                  <div className="flex items-center gap-2 font-bold text-red-800">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Emergency Escalation — Dial {m.emergencyNumber}</span>
                  </div>
                )}
                <p>{m.text}</p>

                {m.emergencyNumber && (
                  <a
                    href={`tel:${m.emergencyNumber}`}
                    data-emergency="true"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800"
                  >
                    Call {m.emergencyNumber} Now
                  </a>
                )}

                {m.role === 'assistant' && m.suggestedSearch && !m.emergencyNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSearch(m.suggestedSearch!);
                      onSwitchTab('discover');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline pt-1"
                  >
                    Search “{m.suggestedSearch.specialty}” on Live Google Map
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {m.role === 'assistant' && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                    <span className="text-[11px] text-slate-500">{m.disclaimer}</span>
                    <button
                      type="button"
                      onClick={() => speakMessage(m.text)}
                      aria-label="Read message aloud"
                      className="p-1 text-slate-500 hover:text-slate-900 shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="text-xs text-slate-500 px-1">AI Saathi is preparing your navigation response...</div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void sendPrompt(p)}
                className="text-xs px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.saathiPlaceholder}
              aria-label="Ask AI Saathi"
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[44px]"
            />
            <button
              type="button"
              onClick={handleVoiceToggle}
              aria-label={listening ? 'Listening' : 'Speak using microphone'}
              className={`px-3.5 py-2.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 min-h-[44px] whitespace-nowrap ${
                listening
                  ? 'border-red-600 bg-red-50 text-red-700'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="hidden sm:inline">{listening ? 'Listening' : 'Speak'}</span>
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center gap-1.5 min-h-[44px] whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Ask
            </button>
          </form>
        </div>
      </section>

      {/* Prescription OCR Draft Verification Gate */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            Prescription Reader (Unverified Draft)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload a prescription photo or paste text to inspect readable lines. Missing or unclear dosages are never guessed and must be verified by a registered doctor or pharmacist.
          </p>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors text-center">
          <FileImage className="w-6 h-6 text-teal-700" />
          <span className="text-xs font-medium text-slate-800">
            Upload prescription photo (JPG, PNG, WebP)
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handleOcrFileChange}
            className="sr-only"
          />
        </label>

        <form onSubmit={handleOcrTextSubmit} className="space-y-2.5">
          <label htmlFor="ocr-paste" className="block text-xs font-medium text-slate-600">
            Or paste prescription text manually
          </label>
          <textarea
            id="ocr-paste"
            rows={3}
            value={ocrText}
            onChange={(e) => setOcrText(e.target.value)}
            placeholder="Paste text to format as an unverified draft for doctor review..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={ocrBusy}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium"
          >
            {ocrBusy ? 'Extracting Draft...' : 'Create Unverified Draft'}
          </button>
        </form>

        {ocrError && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
            {ocrError}
          </div>
        )}

        {ocrResult && (
          <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 space-y-2.5">
            <div className="text-xs font-semibold text-amber-950">
              Status: Unverified OCR Draft — Doctor Confirmation Required
            </div>
            <ul className="space-y-1 text-xs font-mono text-slate-900 bg-white border border-amber-200 rounded p-3">
              {ocrResult.extractedLines.length === 0 ? (
                <li>No legible text lines extracted.</li>
              ) : (
                ocrResult.extractedLines.map((ln, idx) => <li key={idx}>{ln}</li>)
              )}
            </ul>
            <p className="text-xs text-amber-900">{ocrResult.lowConfidenceNotes}</p>
            <p className="text-[11px] text-amber-950/80">{ocrResult.warning}</p>
          </div>
        )}
      </section>
    </div>
  );
};
