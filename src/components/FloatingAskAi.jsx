import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CheckCheck,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  Sprout,
  WifiOff,
  X,
} from 'lucide-react';
import { getStageById } from '../lib/stageDefinitions.js';
import { runNamiMandiAnalysis } from '../lib/moistureMath.js';
import { buildOfflineFieldReply } from '../lib/offlineHeuristic.js';

function formatMessageTime(isoOrDate = new Date()) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderFormattedText(text = '') {
  const clean = String(text || '').trim();
  if (!clean) return null;
  // Convert simple **bold** spans safely into <strong> elements without showing raw asterisks
  const parts = clean.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} className="font-semibold text-[#111B21]">{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function buildWelcomeMessage({ field, season, crop, stageDef, daysSinceSowing, seasonExpenses }) {
  const openCase = (season.healthCases || []).find((c) => c.status !== 'Resolved');
  return {
    id: `welcome-${field.id}`,
    role: 'assistant',
    timestamp: new Date().toISOString(),
    source: 'memory',
    directAnswer:
      `Namaste! I'm connected to **${field.name}** (${crop.name}, Day ${daysSinceSowing}, **${stageDef.name}**). ` +
      `Your ledger currently tracks ₹${seasonExpenses.totalINR.toLocaleString('en-IN')} across ${(season.events || []).length} field records` +
      (openCase ? ` and health case ${openCase.id} (${openCase.status}).` : '.'),
    fieldMemoryUsed: [
      `Stage ${stageDef.order}: ${stageDef.shortName} · ${field.district}`,
      openCase ? `${openCase.id}: ${openCase.title}` : 'No active health alerts',
    ],
    actionChecklist: [],
    cautionNote: 'Ask any question below or tap a quick prompt chip.',
  };
}

export default function FloatingAskAi({
  field,
  season,
  crop,
  daysSinceSowing,
  seasonExpenses,
  weather,
  isOfflineEffective,
  askRequest,
  onClearAskRequest,
}) {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');

  const stageDef = useMemo(
    () => getStageById(season.cropId, season.confirmedStageId),
    [season.cropId, season.confirmedStageId]
  );

  const storageKey = `fasalloop_wa_chat_v1_${field.id}`;

  const [messages, setMessages] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage read errors
    }
    return [buildWelcomeMessage({ field, season, crop, stageDef, daysSinceSowing, seasonExpenses })];
  });

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const fabRef = useRef(null);

  // Reload chat thread when switching active field
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    setMessages([buildWelcomeMessage({ field, season, crop, stageDef, daysSinceSowing, seasonExpenses })]);
  }, [storageKey]);

  // Persist thread per field
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore quota errors
    }
  }, [messages, storageKey]);

  // Auto-scroll to newest bubble
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  // Escape closes floating WhatsApp window cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        fabRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const harvestSummary = useMemo(() => {
    const cfg = season.harvestConfig || {};
    const eff =
      cfg.moistureEnabled === false
        ? { ...cfg, initialMoisture: cfg.targetMoisture, dryingCostPerQ: 0, dryingHandlingLossPct: 0 }
        : cfg;
    const res = runNamiMandiAnalysis(eff);
    return {
      initialWeightQ: res.initialWeightQ,
      initialMoisture: res.initialMoisture,
      targetMoisture: res.targetMoisture,
      bestLabel: res.bestOption.label,
      bestNetINR: res.bestOption.netProceeds,
      advantageINR: res.netAdvantageVsSecond,
      breakEvenDryPricePerQ: res.breakEvenDryPricePerQ,
    };
  }, [season.harvestConfig]);

  const quickPrompts = useMemo(() => {
    const path = location.pathname;
    if (path.startsWith('/harvest')) {
      return [
        'Should I sell wet today or dry first?',
        'How much does karda cut reduce my net cash?',
        'Is sun-drying safe in current weather?',
      ];
    }
    if (path.startsWith('/health')) {
      return [
        'Summarize my open crop health case',
        'What should I check in upper whorl leaves?',
        'Is today safe for field spraying?',
      ];
    }
    if (path.startsWith('/ledger')) {
      return [
        'How much have I spent per Katha so far?',
        'What is my estimated net season profit?',
        'What expenses should I track before harvest?',
      ];
    }
    if (path.startsWith('/advisory')) {
      return [
        'Should I spray or irrigate in this weather?',
        'Is sun-drying safe over the next 48 hours?',
        'Which Bihar helpline or scheme fits my field?',
      ];
    }
    return [
      `What needs attention in ${stageDef.shortName}?`,
      'Should I spray today given live weather?',
      'Check open health cases & season spend',
      'Sell wet vs dry harvest outlook?',
    ];
  }, [location.pathname, stageDef.shortName]);

  const buildFieldPayload = () => {
    const allEvents = [...(season.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));
    const pendingTasks = (season.tasks || [])
      .filter((t) => t.status === 'open')
      .map((t) => t.title);

    return {
      fieldContext: {
        fieldName: field.name,
        district: field.district,
        areaKatha: field.areaKatha,
        crop: crop.name,
        variety: season.variety,
        daysSinceSowing,
        currentStage: stageDef.name,
        confirmedStageId: season.confirmedStageId,
        seasonSpendINR: seasonExpenses.totalINR,
        openHealthCases: (season.healthCases || []).map((c) => `${c.id}: ${c.title} (${c.status})`),
        pendingTasks,
        recentEvents: allEvents.slice(0, 6).map((e) => `${e.date}: ${e.title}`),
        harvestSummary,
        activePage: location.pathname,
      },
      weatherSummary: weather?.current
        ? {
            location: weather.locationLabel,
            tempC: weather.current.temperature_2m,
            humidityPct: weather.current.relative_humidity_2m,
            windKmh: weather.current.wind_speed_10m,
            sprayWindow: weather.windows?.sprayWindow?.label,
            dryingWindow: weather.windows?.dryingWindow?.label,
          }
        : null,
    };
  };

  const sendQuestion = async (rawQuestion) => {
    const questionText = String(rawQuestion || '').trim();
    if (!questionText || sending) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: questionText,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputText('');
    setSending(true);
    setVoiceNotice('');

    const { fieldContext, weatherSummary } = buildFieldPayload();

    if (isOfflineEffective) {
      const offlineReply = buildOfflineFieldReply({
        question: questionText,
        fieldContext,
        weatherSummary,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          ...offlineReply,
        },
      ]);
      setSending(false);
      return;
    }

    try {
      const chatHistory = nextMessages
        .filter((m) => m.id !== `welcome-${field.id}`)
        .slice(-4)
        .map((m) => ({
          role: m.role,
          text: m.role === 'user' ? m.text : m.directAnswer || '',
        }));

      const resp = await fetch('/api/ask-field', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText,
          fieldContext,
          weatherSummary,
          chatHistory,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.directAnswer) {
        throw new Error(data?.error || 'Assistant temporarily unavailable');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          source: data.source || 'gemini',
          directAnswer: data.directAnswer,
          fieldMemoryUsed: Array.isArray(data.fieldMemoryUsed) ? data.fieldMemoryUsed : [],
          actionChecklist: Array.isArray(data.actionChecklist) ? data.actionChecklist : [],
          cautionNote: data.cautionNote || '',
        },
      ]);
    } catch {
      const fallbackReply = buildOfflineFieldReply({
        question: questionText,
        fieldContext,
        weatherSummary,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          ...fallbackReply,
          cautionNote: 'Live AI busy — answered using your local field memory.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  // Support opening + asking from any page (e.g. StageWorkspace quick-ask buttons)
  useEffect(() => {
    if (!askRequest) return;
    setIsOpen(true);
    if (askRequest.question) {
      sendQuestion(askRequest.question);
    } else {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
    onClearAskRequest?.();
  }, [askRequest]);

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice('Voice input unavailable in this browser — type or tap a quick prompt.');
      return;
    }
    setVoiceNotice('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    setListening(true);
    recognition.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setInputText((prev) => (prev ? `${prev} ${t}` : t));
      setListening(false);
      inputRef.current?.focus();
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleResetChat = () => {
    const fresh = [buildWelcomeMessage({ field, season, crop, stageDef, daysSinceSowing, seasonExpenses })];
    setMessages(fresh);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(inputText);
    }
  };

  return (
    <div className="no-print">
      {/* Floating WhatsApp-style Launcher FAB */}
      {!isOpen && (
        <button
          ref={fabRef}
          type="button"
          onClick={() => {
            setIsOpen(true);
            setTimeout(() => inputRef.current?.focus(), 80);
          }}
          aria-expanded={isOpen}
          aria-label="Open Field Sahayak AI WhatsApp-style chat"
          className="fixed right-4 sm:right-6 bottom-[68px] lg:bottom-6 z-40 inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-[#075E54] hover:bg-[#064E46] text-white shadow-xl border border-white/15 transition active:scale-95 min-h-[48px]"
        >
          <span className="relative flex items-center justify-center w-7 h-7 rounded-full bg-[#25D366] text-[#075E54] shrink-0">
            <MessageCircle className="w-4 h-4 stroke-[2.4]" aria-hidden="true" />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#075E54] ${
                isOfflineEffective ? 'bg-ledger-goldBright' : 'bg-[#25D366]'
              }`}
            />
          </span>
          <span className="text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap">
            Ask Sahayak
          </span>
        </button>
      )}

      {/* Floating WhatsApp-like Chat Interface */}
      {isOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="sm:hidden fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
          />
          <section
            role="dialog"
            aria-modal="false"
            aria-label="FasalLoop Field Sahayak Assistant"
            className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl shadow-2xl border border-[#075E54]/25 bg-[#EFEAE2] transition-all ${
              isExpanded
                ? 'inset-x-2 bottom-[66px] top-3 sm:inset-auto sm:right-5 sm:bottom-5 sm:w-[min(560px,calc(100vw-2.5rem))] sm:h-[min(680px,calc(100dvh-3.5rem))]'
                : 'inset-x-2 bottom-[66px] top-3 sm:inset-auto sm:right-5 sm:bottom-5 sm:w-[min(410px,calc(100vw-2.5rem))] sm:h-[min(600px,calc(100dvh-4rem))]'
            }`}
          >
          {/* WhatsApp Header */}
          <header className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-9 h-9 rounded-full bg-[#25D366] text-[#075E54] flex items-center justify-center shrink-0">
                <Sprout className="w-5 h-5" aria-hidden="true" />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#075E54] ${
                    isOfflineEffective ? 'bg-ledger-goldBright' : 'bg-[#25D366]'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold leading-tight truncate">FasalLoop Sahayak</h2>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/15 text-[#D9FDD3] shrink-0">
                    {isOfflineEffective ? 'Offline' : 'Live AI'}
                  </span>
                </div>
                <p className="text-[11px] text-white/80 truncate">
                  {field.name} · Day {daysSinceSowing} · {stageDef.shortName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-label={isExpanded ? 'Compact chat window' : 'Expand chat window'}
                title={isExpanded ? 'Compact view' : 'Expand view'}
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/15 text-white/90"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                aria-label="Reset conversation"
                title="New chat"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/15 text-white/90"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  fabRef.current?.focus();
                }}
                aria-label="Close Field Sahayak chat"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* WhatsApp Chat Thread */}
          <div ref={scrollRef} className="wa-wallpaper flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
            <div className="flex justify-center pb-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/90 shadow-sm text-[11px] font-semibold text-[#54656F] border border-black/5">
                {isOfflineEffective ? (
                  <WifiOff className="w-3 h-3 text-ledger-terracotta" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3 h-3 text-[#075E54]" aria-hidden="true" />
                )}
                FIELD MEMORY · DAY {daysSinceSowing} · {field.district.toUpperCase()}
              </span>
            </div>

            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#D9FDD3] text-[#111B21] px-3 py-2 shadow-sm border border-[#BFE8B8]">
                      <p className="text-[13.5px] leading-[1.45] whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                      <div className="flex items-center justify-end gap-1 mt-1 text-[10.5px] text-[#54656F] tabular-nums">
                        <span>{formatMessageTime(msg.timestamp)}</span>
                        <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-white text-[#111B21] px-3.5 py-2.5 shadow-sm border border-black/5 space-y-2">
                    <p className="text-[13.5px] leading-[1.52] text-[#111B21] break-words">
                      {renderFormattedText(msg.directAnswer)}
                    </p>

                    {Array.isArray(msg.fieldMemoryUsed) && msg.fieldMemoryUsed.length > 0 && (
                      <div className="rounded-lg bg-[#F7F5EE] border border-[#DDD7C7] px-2.5 py-2 space-y-1">
                        <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#075E54]">
                          Field Memory Used
                        </p>
                        <ul className="space-y-0.5 text-[12px] leading-snug text-[#3B4A54] list-disc pl-4">
                          {msg.fieldMemoryUsed.map((fact, idx) => (
                            <li key={idx} className="break-words">{renderFormattedText(fact)}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {Array.isArray(msg.actionChecklist) && msg.actionChecklist.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#075E54]">
                          Recommended Checks
                        </p>
                        <ol className="space-y-1 text-[12.5px] leading-snug text-[#111B21] list-decimal pl-4">
                          {msg.actionChecklist.map((step, idx) => (
                            <li key={idx} className="break-words">{renderFormattedText(step)}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/5 text-[10.5px] text-[#667781]">
                      <span className="italic break-words min-w-0">
                        {msg.cautionNote || 'Field-memory guidance'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums ml-auto">
                        <span className="px-1.5 py-0.5 rounded bg-[#EFEAE2] text-[#075E54] font-semibold text-[10px]">
                          {msg.source === 'gemini' ? 'Gemini' : 'Memory'}
                        </span>
                        <span>{formatMessageTime(msg.timestamp)}</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 shadow-sm border border-black/5 inline-flex items-center gap-1.5" aria-live="polite">
                  <span className="w-2 h-2 rounded-full bg-[#075E54]/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[#075E54]/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[#075E54]/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                  <span className="sr-only">Sahayak is typing</span>
                </div>
              </div>
            )}
          </div>

          {/* Context-Aware Quick Prompt Chips */}
          <div className="bg-[#EFEAE2] border-t border-black/5 px-2.5 py-1.5 shrink-0">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuestion(prompt)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-[#D9FDD3] border border-[#075E54]/20 text-[11.5px] font-semibold text-[#075E54] transition whitespace-nowrap disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
            {voiceNotice && (
              <p className="text-[11px] text-ledger-terracotta pt-1 px-1">{voiceNotice}</p>
            )}
          </div>

          {/* WhatsApp Composer Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(inputText);
            }}
            className="bg-[#F0F2F5] px-2.5 py-2 flex items-end gap-2 border-t border-black/10 shrink-0"
          >
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label={listening ? 'Stop listening' : 'Speak question'}
              title={listening ? 'Listening...' : 'Voice input'}
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition ${
                listening
                  ? 'bg-ledger-terracotta text-white animate-pulse'
                  : 'bg-white text-[#54656F] hover:text-[#075E54] border border-black/10'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message Field Sahayak..."
              aria-label="Ask Field Sahayak a question"
              className="flex-1 resize-none rounded-2xl bg-white border border-black/10 px-3.5 py-2 text-[13.5px] leading-snug text-[#111B21] placeholder:text-[#667781] max-h-24 min-h-[40px] focus:outline-none focus:ring-2 focus:ring-[#00A884]/40"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              aria-label="Send message"
              className="w-10 h-10 rounded-full bg-[#00A884] hover:bg-[#075E54] disabled:bg-[#B8C4CC] text-white flex items-center justify-center shrink-0 transition shadow-sm"
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </form>
        </section>
        </>
      )}
    </div>
  );
}
