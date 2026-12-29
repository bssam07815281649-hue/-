import React, { useState, useRef, useEffect } from 'react';
import { Batch, DailyRecord, ExpenseRecord, HealthEvent, ChatMessage, RecordActionProposal, VaccineScheduleItem, HealthAdministrationLog } from '../types/poultry';
import { NumberInput } from './NumberInput';
import {
  Bot,
  Send,
  Camera,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  Clock,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  Calculator,
  ShieldCheck,
  Skull,
  Pill,
  Stethoscope,
  DollarSign,
  Thermometer,
  RotateCcw,
  UploadCloud,
  ChevronDown,
  Scale,
  Droplets,
  Package,
  Calendar,
  WifiOff,
  RefreshCw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  PhoneCall,
  PhoneOff,
  Lock,
  Unlock,
} from 'lucide-react';

interface ChatAssistantViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  healthEvents: HealthEvent[];
  vaccines?: VaccineScheduleItem[];
  healthLogs?: HealthAdministrationLog[];
  chatMessages: ChatMessage[];
  batches?: Batch[];
  isRecordsLocked?: boolean;
  isChatControlLocked?: boolean;
  onToggleChatControlLock?: (locked: boolean) => void;
  onNavigateTab?: (tab: string) => void;
  onSelectBatch?: (id: string) => void;
  onSendMessage: (msg: ChatMessage) => void;
  onApplyAction?: (action: RecordActionProposal) => void;
  onUpdateMessageAction?: (msgId: string, status: 'applied' | 'rejected') => void;
  onClearChat: () => void;
}

export const ChatAssistantView: React.FC<ChatAssistantViewProps> = ({
  batch,
  records,
  expenses,
  healthEvents,
  vaccines = [],
  healthLogs = [],
  chatMessages,
  batches,
  isRecordsLocked = false,
  isChatControlLocked = false,
  onToggleChatControlLock,
  onNavigateTab,
  onSelectBatch,
  onSendMessage,
  onApplyAction,
  onUpdateMessageAction,
  onClearChat,
}) => {
  const isEffectiveControlLocked = Boolean(isRecordsLocked || isChatControlLocked);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [displayMessages, setDisplayMessages] = useState<ChatMessage[]>(chatMessages);
  const [mediaAttachment, setMediaAttachment] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDosageCalcOpen, setIsDosageCalcOpen] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [ttsLoadingMsgId, setTtsLoadingMsgId] = useState<string | null>(null);
  const [ttsProgress, setTtsProgress] = useState<number>(0);
  const [isDictating, setIsDictating] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [liveTranscriptPreview, setLiveTranscriptPreview] = useState<{ user: string; model: string }>({ user: '', model: '' });

  // Refs for real-time audio & WebSocket session (avoids stale closures in audio callbacks)
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveOutputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveNextStartTimeRef = useRef<number>(0);
  const liveActiveSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const liveUserBufRef = useRef<string>('');
  const liveModelBufRef = useRef<string>('');
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudiosRef = useRef<Set<HTMLAudioElement>>(new Set());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsSessionCounterRef = useRef<number>(0);
  const ttsProgressIntervalRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    setDisplayMessages(chatMessages);
  }, [chatMessages, batch.id]);

  // Dosage Calculator State
  const [calcTankLiters, setCalcTankLiters] = useState<number>(1000);
  const [calcDosePerLiter, setCalcDosePerLiter] = useState<number>(1);
  const [calcUnit, setCalcUnit] = useState<'ml' | 'gram'>('ml');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraDirectInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const computedAgeFromStart = batch.startDate
    ? Math.max(1, Math.floor((Date.now() - new Date(batch.startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1)
    : 1;
  const currentAge = lastRecord ? lastRecord.ageDays : computedAgeFromStart;
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const lastHealthEvent = healthEvents.length > 0 ? healthEvents[healthEvents.length - 1] : undefined;

  // Consultation suggestion chips
  const quickConsultations = [
    { label: '💊 شنو لازم أنطي علاج أو فيتامين اليوم؟', prompt: 'بناءً على عمر قطيعي اليوم وسجل الوجبة، شنو لازم أنطي علاجات أو مكملات وفيتامينات حالياً؟' },
    { label: '🩸 عندي إسهال برتقالي أو مدمم، شنو الحل؟', prompt: 'عندي إسهال برتقالي مدمم في القاعة، شنو تشخيصك وشنو أنطي علاج سريع؟ وضيفه بالسجل.' },
    { label: '🌡️ الحرارة عالية والطيور تلهث، شنو التصرف؟', prompt: 'الحرارة مرتفعة بالقاعة والطيور تلهث، شنو الإجراء الفوري لتفادي الصدمة الحرارية؟' },
    { label: '☠️ سجل 3 هلاكات اليوم بسبب الحرارة', prompt: 'سجل 3 هلاكات لليوم في سجل الهلاكات بسبب الإجهاد الحراري' },
    { label: '⚖️ شلون أرفع الوزن ومعامل التحويل FCR؟', prompt: 'شلون أرفع متوسط وزن الطيور وأحسن معامل التحويل الغذائي FCR لهذا العمر؟' },
    { label: '📋 لخصلي كل ما تم صرفه وعلاجه بالوجبة', prompt: 'لخصلي كل المشاكل الصحية والعلاجات والمصروفات المسجلة بهاي الوجبة لحد الآن' },
  ];

  // Image tag prompts when an image is attached
  const imageTags = [
    { label: '🔬 فحص صفة تشريحية وكبد', text: 'حلل صورة التشريح هذه وحدد الآفات والأعراض المشتبه بها واقترح العلاج وسجل الحدث.' },
    { label: '💩 فحص لون وقوام البراز', text: 'افحص لون وقوام البراز والفرشة في الصورة وهل هناك اشتباه بكوكسيديا أو التهاب أمعاء وما العلاج المطلوب؟' },
    { label: '🐔 مظهر وسلوك الطيور', text: 'حلل مظهر ونشاط الطيور في الصورة والأعراض الظاهرة عليها.' },
    { label: '💊 قراءة عبوة الدواء وحساب الجرعة', text: 'اقرأ بيانات عبوة الدواء هذه بدقة، واحسب الجرعة المناسبة لقطيعي وفترة السحب.' },
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages, isLoading]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setToastMessage('⚠️ يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).');
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      // Compress large camera photos cleanly so uploads never timeout or overflow storage
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1200;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.82);
            setMediaAttachment({
              base64: compressed,
              mimeType: 'image/jpeg',
              name: file.name,
            });
            return;
          }
        } catch {
          // Fall back to original if canvas fails
        }
        setMediaAttachment({
          base64: rawDataUrl,
          mimeType: file.type,
          name: file.name,
        });
      };
      img.onerror = () => {
        setMediaAttachment({
          base64: rawDataUrl,
          mimeType: file.type,
          name: file.name,
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    // Reset file input value to allow selecting same file again
    e.target.value = '';
  };

  const handleSend = async (textToSend?: string) => {
    if (isLoading) return;
    const text = textToSend !== undefined ? textToSend : inputText;
    if (!text.trim() && !mediaAttachment) return;

    const userMsg: ChatMessage = {
      id: `USER-${Date.now()}`,
      batchId: batch.id,
      sender: 'user',
      text: text.trim() || 'فحص الصورة المرفقة',
      timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
      mediaUrl: mediaAttachment?.base64,
      mediaType: mediaAttachment ? 'image' : undefined,
    };

    // Immediately display user message in UI
    setDisplayMessages((prev) => [...prev, userMsg]);
    onSendMessage(userMsg);
    setInputText('');
    const currentAttachment = mediaAttachment;
    setMediaAttachment(null);
    setIsLoading(true);

    // Build complete batch memory context
    const isPreviousBatch = batch.status !== 'active';
    const batchContext = {
      batchId: batch.id,
      batchName: batch.name,
      batchStatus: batch.status,
      isPreviousBatch,
      isRecordsLocked: isEffectiveControlLocked,
      isMasterLocked: isRecordsLocked,
      flockPhase: isPreviousBatch ? 'وجبة سابقة منتهية / قيد المراجعة والتدقيق' : 'وجبة حالية حية في القاعة',
      guidanceNote: isEffectiveControlLocked
        ? `🔒 تنبيه مهم: سجلات هذه الوجبة مقفلة حالياً (للمراجعة فقط). لا تقترح تعديل السجل ولا تغير أي رقم؛ إذا طلب المربي التعديل وجّهه لفتح القفل من قائمة (البيع والربح النهائي) أولاً.`
        : isPreviousBatch
        ? `⚠️ تنبيه للمستشار البيطري: المربي يراجع حالياً بيانات وسجلات وجبة سابقة (${batch.name} - حالة: ${batch.status}). ركز على مراجعة وتحليل أداء هذه الوجبة السابقة واستخراج النتائج دون الخلط مع الوجبة الحالية.`
        : `هذه هي الوجبة الحالية الحية والنشطة اليوم في القاعة (${batch.name}).`,
      breed: batch.breed,
      initialChicksCount: batch.initialChicksCount,
      startDate: batch.startDate,
      houseId: batch.houseId,
      houseAreaM2: batch.houseAreaM2,
      feedBrand: batch.feedBrand,
      currentAge,
      currentBirds,
      lastRecordToday: lastRecord,
      recentDailyRecords: records.slice(-45),
      healthHistoryEvents: healthEvents,
      treatments: healthLogs,
      vaccines,
      expenseSummary: {
        totalCost: expenses
          .filter((e) => e.batchId === batch.id)
          .reduce((s, e) => s + e.totalPrice, 0),
        feedTotal: expenses
          .filter((e) => e.batchId === batch.id && e.category === 'feed')
          .reduce((s, e) => s + e.totalPrice, 0),
        medicationTotal: expenses
          .filter((e) => e.batchId === batch.id && e.category === 'medication')
          .reduce((s, e) => s + e.totalPrice, 0),
      },
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const historyPayload = displayMessages
        .filter((m) => !m.id.startsWith('NET-'))
        .slice(-6)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          batchContext,
          history: historyPayload,
          media: currentAttachment
            ? { base64: currentAttachment.base64, mimeType: currentAttachment.mimeType }
            : undefined,
        }),
      });

      clearTimeout(timeoutId);
      const rawBody = await response.text();
      let data: any = {};
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        throw new Error('استجابة غير صالحة من الخادم، يرجى المحاولة من جديد.');
      }
      if (!response.ok || !data.reply) {
        throw new Error(data?.error || data?.reply || 'استجابة خادم غير مكتملة');
      }

      setApiStatus(data.apiStatus || null);
      setLastFailedMessage(null);
      const botMsg: ChatMessage = {
        id: `BOT-${Date.now()}`,
        batchId: batch.id,
        sender: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
        actionProposal: data.actionProposal || undefined,
      };
      setDisplayMessages((prev) => [...prev, botMsg]);
      onSendMessage(botMsg);
      if (autoSpeak) {
        speakMessage(botMsg.id, botMsg.text, true);
      }
    } catch (err: any) {
      console.warn('Network or chat error caught:', err);
      setLastFailedMessage(text.trim());

      const lower = text.toLowerCase();
      let actionProposal: any = undefined;

      // Only extract local manual batch record proposals if explicitly commanded (e.g. user typed mortality numbers):
      const mortMatch = lower.match(/(سجل|ضيف|اكتب)\s*(\d+)\s*(هلاكات|هلاك|موت|طيور ميتة)/);
      if (mortMatch) {
        const count = parseInt(mortMatch[2], 10);
        actionProposal = {
          id: `ACT-${Date.now()}`,
          status: 'pending',
          type: 'add_mortality',
          title: `تسجيل ${count} هلاكات لليوم (عمر ${currentAge} يوماً)`,
          data: {
            ageDays: currentAge,
            mortalityCount: count,
            recordedCause: lower.includes('حرارة') ? 'إجهاد حراري' : 'نفوق يومي معتاد',
          },
        };
      }

      let errorText = '';
      if (!navigator.onLine || err.name === 'AbortError' || err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
        errorText = `⚠️ **لا يوجد اتصال بالإنترنت (ماكو نت)** 📶\n\nتعذر الاتصال بالمستشار الذكي لأن جهازك غير متصل بالإنترنت أو انقطع الاتصال بالشبكة.\nيرجى التحقق من الشبكة ثم الضغط على **(حاول من جديد)** أدناه.`;
      } else {
        errorText = `⚠️ **تعذر الاتصال بالخبير الذكي (ماكو نت أو انقطع اتصال الخادم)** 📶\n${err?.message && err.message !== 'Failed to fetch' && !err.message.includes('object Object') ? err.message : 'يرجى التحقق من توفر الإنترنت والضغط على (حاول من جديد).'}`;
      }

      if (actionProposal) {
        errorText += `\n\n💡 ملاحظة: تم تجهيز بطاقة التسجيل المحلي أدناه لتطبيقها بالسجل مباشرة على هذا الجهاز دون انتظار النت:`;
      }

      const botMsg: ChatMessage = {
        id: `NET-ERR-${Date.now()}`,
        batchId: batch.id,
        sender: 'assistant',
        text: errorText,
        timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
        actionProposal,
      };
      setDisplayMessages((prev) => [...prev, botMsg]);
      onSendMessage(botMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Stop ALL in-flight TTS downloads and ALL Gemini audio playback (prevents overlapping voices)
  const stopAllSpeech = () => {
    ttsSessionCounterRef.current += 1;
    try {
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }
      if (ttsProgressIntervalRef.current !== null) {
        window.clearInterval(ttsProgressIntervalRef.current);
        ttsProgressIntervalRef.current = null;
      }
      activeAudiosRef.current.forEach((audio) => {
        try {
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.currentTime = 0;
          audio.src = '';
        } catch {
          // ignore
        }
      });
      activeAudiosRef.current.clear();
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.pause();
          currentAudioRef.current.src = '';
        } catch {
          // ignore
        }
        currentAudioRef.current = null;
      }
    } catch {
      // ignore
    }
    setTtsLoadingMsgId(null);
    setTtsProgress(0);
    setSpeakingMsgId(null);
  };

  // Speak text strictly using Gemini 3.8 TTS (/api/tts) — never uses phone/browser robotic voice
  const speakMessage = async (msgId: string, text: string, forceReplace = false) => {
    // Clicking stop on the active playing or loading message cancels it cleanly
    if (speakingMsgId === msgId || ttsLoadingMsgId === msgId) {
      stopAllSpeech();
      return;
    }
    // Block starting a duplicate load while another message is already loading
    if (!forceReplace && ttsAbortRef.current !== null) {
      return;
    }

    stopAllSpeech();
    const mySessionId = ttsSessionCounterRef.current;
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    setTtsLoadingMsgId(msgId);
    setTtsProgress(12);

    // Smooth loading progress bar proportional to message length
    const stepMs = text.length > 600 ? 350 : 200;
    ttsProgressIntervalRef.current = window.setInterval(() => {
      setTtsProgress((prev) => {
        if (prev >= 92) return 92;
        return Math.min(92, prev + (prev < 50 ? 9 : prev < 80 ? 4 : 1));
      });
    }, stepMs);

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ text }),
      });

      if (mySessionId !== ttsSessionCounterRef.current || controller.signal.aborted) {
        return;
      }

      const data = await res.json();

      if (mySessionId !== ttsSessionCounterRef.current || controller.signal.aborted) {
        return;
      }

      if (ttsProgressIntervalRef.current !== null) {
        window.clearInterval(ttsProgressIntervalRef.current);
        ttsProgressIntervalRef.current = null;
      }
      ttsAbortRef.current = null;

      if (data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        activeAudiosRef.current.add(audio);
        currentAudioRef.current = audio;
        setTtsProgress(100);
        setTtsLoadingMsgId(null);
        setSpeakingMsgId(msgId);

        audio.onended = () => {
          activeAudiosRef.current.delete(audio);
          if (currentAudioRef.current === audio) {
            currentAudioRef.current = null;
          }
          if (mySessionId === ttsSessionCounterRef.current) {
            setSpeakingMsgId(null);
            setTtsProgress(0);
          }
        };
        audio.onerror = () => {
          activeAudiosRef.current.delete(audio);
          if (currentAudioRef.current === audio) {
            currentAudioRef.current = null;
          }
          if (mySessionId === ttsSessionCounterRef.current) {
            setSpeakingMsgId(null);
            setTtsProgress(0);
            setToastMessage('⚠️ تعذر تشغيل مقطع صوت جيمناي، حاول مرة أخرى.');
            setTimeout(() => setToastMessage(null), 3500);
          }
        };

        await audio.play();

        // Guard in case stopAllSpeech() ran right during audio.play() startup
        if (mySessionId !== ttsSessionCounterRef.current) {
          audio.pause();
          audio.src = '';
          activeAudiosRef.current.delete(audio);
        }
        return;
      }

      setTtsLoadingMsgId(null);
      setTtsProgress(0);
      setSpeakingMsgId(null);
      // Fallback to Web Speech API (SpeechSynthesis) for guaranteed speech readback
      speakWithWebSpeech(msgId, text);
    } catch (err: any) {
      if (err?.name === 'AbortError' || mySessionId !== ttsSessionCounterRef.current) {
        return;
      }
      if (ttsProgressIntervalRef.current !== null) {
        window.clearInterval(ttsProgressIntervalRef.current);
        ttsProgressIntervalRef.current = null;
      }
      ttsAbortRef.current = null;
      setTtsLoadingMsgId(null);
      setTtsProgress(0);
      setSpeakingMsgId(null);
      speakWithWebSpeech(msgId, text);
    }
  };

  const speakWithWebSpeech = (msgId: string, textToSpeak: string) => {
    if (!('speechSynthesis' in window)) {
      setToastMessage('⚠️ متصفحك لا يدعم الناطق الصوتي (Web Speech API).');
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const cleanText = textToSpeak
        .replace(/```[\s\S]*?```/g, '')
        .replace(/[*#_`~•📊💡⚠️✅☠️💊🌡️🔬💩🐔📋🚨🌀💧🌾🚫🩺🧪🧫💉💰⚡🔄]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'ar-IQ';
      utterance.rate = 1.05;
      utterance.pitch = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const arVoice = voices.find((v) => v.lang.startsWith('ar') || v.lang.includes('ar'));
      if (arVoice) utterance.voice = arVoice;

      utterance.onstart = () => {
        setSpeakingMsgId(msgId);
        setTtsLoadingMsgId(null);
        setTtsProgress(100);
      };
      utterance.onend = () => {
        setSpeakingMsgId(null);
        setTtsProgress(0);
      };
      utterance.onerror = () => {
        setSpeakingMsgId(null);
        setTtsProgress(0);
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingMsgId(null);
      setTtsProgress(0);
    }
  };

  // Manual PCM helpers for Gemini 3.8 Live (16kHz input, 24kHz output)
  const float32ToBase64Pcm = (floatData: Float32Array): string => {
    const int16 = new Int16Array(floatData.length);
    for (let i = 0; i < floatData.length; i++) {
      const s = Math.max(-1, Math.min(1, floatData[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const clearLiveAudioQueue = () => {
    liveActiveSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    liveActiveSourcesRef.current = [];
    if (liveOutputCtxRef.current) {
      liveNextStartTimeRef.current = liveOutputCtxRef.current.currentTime;
    }
  };

  const scheduleLivePcm24k = (base64Pcm: string) => {
    const ctx = liveOutputCtxRef.current;
    if (!ctx) return;
    const binary = atob(base64Pcm);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startTime = Math.max(now, liveNextStartTimeRef.current);
    source.start(startTime);
    liveNextStartTimeRef.current = startTime + buffer.duration;
    liveActiveSourcesRef.current.push(source);
    source.onended = () => {
      liveActiveSourcesRef.current = liveActiveSourcesRef.current.filter((s) => s !== source);
    };
  };

  const flushLiveTranscriptsToChat = () => {
    const uText = liveUserBufRef.current.trim();
    const mText = liveModelBufRef.current.trim();
    liveUserBufRef.current = '';
    liveModelBufRef.current = '';
    setLiveTranscriptPreview({ user: '', model: '' });

    if (uText) {
      const userMsg: ChatMessage = {
        id: `USER-LIVE-${Date.now()}`,
        batchId: batch.id,
        sender: 'user',
        text: uText,
        timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
      };
      setDisplayMessages((prev) => [...prev, userMsg]);
      onSendMessage(userMsg);
    }
    if (mText) {
      const botMsg: ChatMessage = {
        id: `BOT-LIVE-${Date.now() + 1}`,
        batchId: batch.id,
        sender: 'assistant',
        text: mText,
        timestamp: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
      };
      setDisplayMessages((prev) => [...prev, botMsg]);
      onSendMessage(botMsg);
    }
  };

  const stopLiveVoice = () => {
    flushLiveTranscriptsToChat();
    clearLiveAudioQueue();
    try {
      liveProcessorRef.current?.disconnect();
    } catch {
      // ignore
    }
    liveProcessorRef.current = null;
    try {
      liveStreamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    liveStreamRef.current = null;
    try {
      liveInputCtxRef.current?.close();
    } catch {
      // ignore
    }
    liveInputCtxRef.current = null;
    try {
      liveOutputCtxRef.current?.close();
    } catch {
      // ignore
    }
    liveOutputCtxRef.current = null;
    try {
      liveWsRef.current?.close();
    } catch {
      // ignore
    }
    liveWsRef.current = null;
    setLiveStatus('idle');
  };

  const startLiveVoice = async () => {
    if (liveStatus !== 'idle') {
      stopLiveVoice();
      return;
    }
    stopAllSpeech();
    setLiveStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      liveStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      liveInputCtxRef.current = inputCtx;
      liveOutputCtxRef.current = outputCtx;
      liveNextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/live`);
      liveWsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'init',
          batchContext: {
            batchName: batch.name,
            breed: batch.breed,
            currentAge,
            currentBirds,
            lastRecordToday: lastRecord,
          },
        }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.ready) {
            setLiveStatus('connected');
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            liveProcessorRef.current = processor;
            source.connect(processor);
            processor.connect(inputCtx.destination);
            processor.onaudioprocess = (e) => {
              if (ws.readyState === WebSocket.OPEN) {
                const base64 = float32ToBase64Pcm(e.inputBuffer.getChannelData(0));
                ws.send(JSON.stringify({ audio: base64 }));
              }
            };
          } else if (msg.audio) {
            scheduleLivePcm24k(msg.audio);
          } else if (msg.interrupted) {
            clearLiveAudioQueue();
          } else if (msg.inputTranscript) {
            liveUserBufRef.current += msg.inputTranscript;
            setLiveTranscriptPreview({ user: liveUserBufRef.current, model: liveModelBufRef.current });
          } else if (msg.outputTranscript) {
            liveModelBufRef.current += msg.outputTranscript;
            setLiveTranscriptPreview({ user: liveUserBufRef.current, model: liveModelBufRef.current });
          } else if (msg.turnComplete) {
            flushLiveTranscriptsToChat();
          } else if (msg.error) {
            setApiStatus(msg.error);
            stopLiveVoice();
            setToastMessage('⚠️ تعذر فتح المكالمة الصوتية الحية (Gemini 3.8 Live) بسبب المفتاح — يمكنك استخدام زر المايك 🎤 والرد الصوتي 🔊 مؤقتاً.');
            setTimeout(() => setToastMessage(null), 5000);
          } else if (msg.closed) {
            stopLiveVoice();
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        stopLiveVoice();
        setToastMessage('⚠️ تعذر الاتصال بالصوت الحي، تأكد من الشبكة ومفتاح Settings > Secrets.');
        setTimeout(() => setToastMessage(null), 4000);
      };

      ws.onclose = () => {
        if (liveWsRef.current === ws) {
          stopLiveVoice();
        }
      };
    } catch {
      stopLiveVoice();
      setToastMessage('⚠️ يرجى السماح بصلاحية الميكروفون من المتصفح للمحادثة الصوتية.');
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  // Voice Dictation Input (works in all browsers supporting SpeechRecognition, speaks Iraqi Arabic)
  const toggleDictation = () => {
    if (isDictating) {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      setIsDictating(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setToastMessage('⚠️ المتصفح لا يدعم الإملاء الصوتي المباشر؛ جرب متصفح Chrome أو أرسل رسالة نصية.');
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'ar-IQ';
      rec.interimResults = true;
      rec.continuous = false;

      let finalTranscript = '';
      rec.onstart = () => setIsDictating(true);
      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += t + ' ';
          } else {
            interim += t;
          }
        }
        setInputText((finalTranscript + interim).trim());
      };
      rec.onend = () => {
        setIsDictating(false);
        const textToSend = finalTranscript.trim();
        if (textToSend) {
          setAutoSpeak(true);
          handleSend(textToSend);
        }
      };
      rec.onerror = () => setIsDictating(false);
      rec.start();
    } catch {
      setIsDictating(false);
    }
  };

  // Cleanup active audio/mic/WebSocket on unmount
  useEffect(() => {
    return () => {
      stopLiveVoice();
      stopAllSpeech();
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
    };
  }, []);

  // Handle Approving Record Action
  const handleApproveAction = (msg: ChatMessage) => {
    if (!msg.actionProposal) return;

    if (isEffectiveControlLocked) {
      setToastMessage(
        isRecordsLocked
          ? '🔒 السجلات والمحادثة مقفلة للمراجعة فقط — افتح القفل من قائمة (البيع والربح النهائي) أولاً.'
          : '🔒 تحكم المحادثة بالسجل مقفل حالياً — افتح قفل المحادثة من الأعلى للتعديل.'
      );
      setTimeout(() => setToastMessage(null), 4500);
      return;
    }

    if (onApplyAction) {
      onApplyAction(msg.actionProposal);
    }

    if (onUpdateMessageAction) {
      onUpdateMessageAction(msg.id, 'applied');
    }

    setToastMessage(`✅ تم تطبيق "${msg.actionProposal.title}" في سجل الوجبة بنجاح!`);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Handle Rejecting Record Action
  const handleRejectAction = (msg: ChatMessage) => {
    if (!msg.actionProposal) return;

    if (onUpdateMessageAction) {
      onUpdateMessageAction(msg.id, 'rejected');
    }

    setToastMessage(`تم إلغاء الإجراء المقترح.`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Helper to render action icon
  const getActionIcon = (type: string) => {
    switch (type) {
      case 'add_mortality':
      case 'update_mortality':
        return <Skull className="w-4 h-4 text-red-400" />;
      case 'add_treatment':
      case 'update_treatment':
        return <Pill className="w-4 h-4 text-emerald-400" />;
      case 'remove_treatment':
        return <Trash2 className="w-4 h-4 text-rose-400" />;
      case 'add_health_event':
        return <Stethoscope className="w-4 h-4 text-amber-400" />;
      case 'add_expense':
        return <DollarSign className="w-4 h-4 text-cyan-400" />;
      case 'update_weight':
        return <Scale className="w-4 h-4 text-purple-400" />;
      case 'update_feed':
      case 'distribute_feed':
        return <Package className="w-4 h-4 text-amber-400" />;
      case 'update_water':
      case 'distribute_water':
        return <Droplets className="w-4 h-4 text-sky-400" />;
      case 'bulk_daily_update':
        return <Calendar className="w-4 h-4 text-emerald-400" />;
      default:
        return <Sparkles className="w-4 h-4 text-emerald-400" />;
    }
  };

  // Dosage Calculation Result
  const totalDoseRequired = calcTankLiters * calcDosePerLiter;

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] min-h-[500px] w-full">
      {/* Sleek Minimal Chat Header (No bulky details, maximizes chat space) */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/90 backdrop-blur-xs border border-slate-800 rounded-2xl mb-2 shrink-0 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold shadow-sm">
            <Bot className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-xs sm:text-sm text-white">
              الخبير البيطري ومستشار الحقل
            </h3>

            {batches && batches.length > 1 && onSelectBatch ? (
              <div className="relative inline-flex items-center">
                <select
                  value={batch.id}
                  onChange={(e) => onSelectBatch(e.target.value)}
                  className={`appearance-none text-[11px] font-bold pl-7 pr-3 py-1 rounded-xl border cursor-pointer focus:outline-none transition shadow-sm ${
                    batch.status === 'active'
                      ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900/60'
                      : 'bg-amber-950/90 text-amber-300 border-amber-500/50 hover:bg-amber-900/60'
                  }`}
                  title="التبديل بين الوجبات"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-slate-900 text-slate-100">
                      {b.name} ({b.status === 'active' ? 'الحالية' : 'مراجعة'})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300 absolute left-2 pointer-events-none" />
              </div>
            ) : (
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold flex items-center gap-1 ${
                batch.status === 'active'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                <span className="font-mono">{batch.name}</span>
                <span>({batch.status === 'active' ? 'الحالية' : 'مراجعة'})</span>
              </span>
            )}

            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 hidden lg:inline-block">
              🔒 محادثة وسجلات خاصة بهذه الوجبة فقط
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Chat Control Lock Toggle (Master Lock in Profit overrides Chat unlock) */}
          <button
            type="button"
            onClick={() => {
              if (isRecordsLocked) {
                setToastMessage('🔒 القفل العام مُفعّل من قائمة (البيع والربح النهائي) — افتح القفل من هناك أولاً حتى تقدر تتحكم بالسجل من المحادثة.');
                setTimeout(() => setToastMessage(null), 4500);
                return;
              }
              const nextLocked = !isChatControlLocked;
              onToggleChatControlLock?.(nextLocked);
              setToastMessage(
                nextLocked
                  ? '🔒 تم قفل تحكم المحادثة بالسجل — المحادثة الآن للمراجعة والاستشارة فقط.'
                  : '🔓 تم فتح تحكم المحادثة بالسجل — يمكنك الآن تعديل وتطبيق المقترحات.'
              );
              setTimeout(() => setToastMessage(null), 3500);
            }}
            className={`text-[11px] px-2.5 py-1.5 rounded-xl border flex items-center gap-1 font-bold transition active:scale-95 ${
              isEffectiveControlLocked
                ? 'bg-rose-950/80 border-rose-500/70 text-rose-200 hover:bg-rose-900/70'
                : 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200 hover:bg-emerald-900/60'
            }`}
            title={
              isRecordsLocked
                ? 'مقفل من القفل العام في قائمة الربح والبيع النهائي'
                : isChatControlLocked
                ? 'فتح تحكم المحادثة بالسجل'
                : 'قفل تحكم المحادثة بالسجل (للمراجعة فقط)'
            }
          >
            {isEffectiveControlLocked ? <Lock className="w-3.5 h-3.5 text-rose-300" /> : <Unlock className="w-3.5 h-3.5 text-emerald-300" />}
            <span className="hidden sm:inline">
              {isRecordsLocked ? 'مقفل (الربح)' : isChatControlLocked ? 'المحادثة مقفلة' : 'تحكم مفتوح'}
            </span>
          </button>

          {/* Live Voice Call (Gemini 3.8 Live) */}
          <button
            type="button"
            onClick={startLiveVoice}
            className={`text-[11px] px-2.5 py-1.5 rounded-xl font-bold transition active:scale-95 shadow-sm flex items-center gap-1.5 ${
              liveStatus === 'connected'
                ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse'
                : liveStatus === 'connecting'
                ? 'bg-amber-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
            title="مكالمة صوتية مباشرة باللهجة العراقية عبر Gemini 3.8 Live"
          >
            {liveStatus !== 'idle' ? <PhoneOff className="w-3.5 h-3.5" /> : <PhoneCall className="w-3.5 h-3.5" />}
            <span>
              {liveStatus === 'connected'
                ? 'إنهاء المكالمة'
                : liveStatus === 'connecting'
                ? 'جاري الاتصال...'
                : 'مكالمة حية 3.8'}
            </span>
          </button>

          {/* Auto-speak Replies Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopAllSpeech();
            }}
            className={`text-[11px] px-2.5 py-1.5 rounded-xl border flex items-center gap-1 font-bold transition active:scale-95 ${
              autoSpeak
                ? 'bg-teal-600/30 border-teal-500 text-teal-200'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
            }`}
            title="تشغيل قراءة الردود صوتياً تلقائياً"
          >
            {autoSpeak ? <Volume2 className="w-3.5 h-3.5 text-teal-300" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{autoSpeak ? 'المتحدث شغال' : 'المتحدث'}</span>
          </button>

          {/* Quick Dosage Calculator Button */}
          <button
            onClick={() => setIsDosageCalcOpen(true)}
            className="text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-600/40 flex items-center gap-1 font-bold transition active:scale-95 shadow-sm"
            title="حاسبة جرعات الأدوية في تانكي الماء"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span className="hidden md:inline">حاسبة الجرعة</span>
          </button>

          {/* New Chat Session Button */}
          <button
            onClick={() => {
              stopAllSpeech();
              onClearChat();
              setDisplayMessages([]);
              setToastMessage('✨ بدأت جلسة محادثة جديدة من الصفر. سجلات المزرعة وبيانات القطيع محفوظة بالكامل.');
              setTimeout(() => setToastMessage(null), 3500);
            }}
            className="text-[11px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold transition active:scale-95 shadow-sm flex items-center gap-1.5 shrink-0"
            title="بدء محادثة جديدة من الصفر مع الحفاظ التام على سجلات المزرعة"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="font-black">محادثة جديدة ⚡</span>
          </button>
        </div>
      </div>



      {/* Live Voice Session Banner */}
      {liveStatus !== 'idle' && (
        <div className="mb-2 p-3 rounded-2xl bg-gradient-to-r from-emerald-950/90 to-teal-950/90 border border-emerald-500/70 text-emerald-100 text-xs flex items-center justify-between gap-3 shrink-0 shadow-lg">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2 font-black text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>{liveStatus === 'connecting' ? 'جاري فتح الخط الصوتي مع Gemini 3.8 Live...' : 'الخط الصوتي شغال — احچي هسه وراح أجاوبك صوتياً بنفس لهجتك'}</span>
            </div>
            {(liveTranscriptPreview.user || liveTranscriptPreview.model) && (
              <div className="text-[11px] text-slate-200 space-y-0.5 truncate">
                {liveTranscriptPreview.user && <div>أنت: {liveTranscriptPreview.user}</div>}
                {liveTranscriptPreview.model && <div className="text-emerald-300">الخبير: {liveTranscriptPreview.model}</div>}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={stopLiveVoice}
            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shrink-0"
          >
            إيقاف
          </button>
        </div>
      )}

      {/* Non-intrusive API Key Status Banner (shown outside message bubbles) */}
      {(apiStatus === 'API_KEY_INVALID' || apiStatus === 'PERMISSION_DENIED' || apiStatus === 'NO_KEY') && (
        <div className="mb-2 px-3.5 py-2 rounded-xl bg-amber-950/70 border border-amber-600/60 text-amber-200 text-[11px] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              يعمل حالياً بالمحرك المحلي للوجبة. لتفعيل الذكاء المباشر والمكالمة الصوتية (Gemini 4 / 3.8 Live)، تحقق من مفتاح <strong className="font-mono text-white">GEMINI_API_KEY</strong> في <strong className="text-white">Settings &gt; Secrets</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setApiStatus(null)}
            className="text-amber-300 hover:text-white px-1.5 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Toast Alert */}
      {toastMessage && (
        <div className="mb-2 p-2.5 rounded-xl bg-emerald-950/90 border border-emerald-500 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fade-in shadow-lg shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Offline Alert Banner ("ماكو نت") */}
      {!isOnline && (
        <div className="mb-2 p-3 rounded-2xl bg-amber-950/95 border border-amber-500/80 text-amber-200 text-xs font-bold flex items-center justify-between gap-3 shadow-lg shrink-0 animate-pulse">
          <div className="flex items-center gap-2">
            <WifiOff className="w-5 h-5 text-amber-400 shrink-0" />
            <span>⚠️ أنت غير متصل بالإنترنت حالياً (ماكو نت). المستشار الذكي يتطلب توفر اتصال بالشبكة للإجابة.</span>
          </div>
          <button
            onClick={() => {
              setIsOnline(navigator.onLine);
              if (lastFailedMessage && navigator.onLine) {
                handleSend(lastFailedMessage);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shrink-0 flex items-center gap-1.5 shadow-md active:scale-95 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>فحص الشبكة / حاول من جديد</span>
          </button>
        </div>
      )}

      {/* Messages Scroll Area - Maximized Full Screen Space */}
      <div className="flex-1 overflow-y-auto space-y-4 px-3 sm:px-4 py-4 bg-slate-950/60 rounded-3xl border border-slate-900 shadow-inner">
        {displayMessages.length === 0 ? (
          <div className="text-center py-8 space-y-4 max-w-lg mx-auto">
            <div className={`w-14 h-14 rounded-3xl border flex items-center justify-center mx-auto text-3xl shadow-xl ${
              batch.status !== 'active'
                ? 'bg-gradient-to-br from-amber-900/60 to-slate-900 border-amber-700 text-amber-300'
                : 'bg-gradient-to-br from-emerald-900/60 to-slate-900 border-emerald-800 text-emerald-400'
            }`}>
              {batch.status !== 'active' ? '📜' : '🐔'}
            </div>
            <div>
              {batch.status !== 'active' ? (
                <>
                  <h4 className="font-bold text-amber-200 text-base">مراجعة وتدقيق الوجبة السابقة ({batch.name})</h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    هذه المحادثة وسجلاتها مستقلة تماماً وخاصة بهذه الوجبة السابقة فقط. يمكنك استشارتي في تحليل أداء هذه الوجبة السابقة، أسباب الهلاكات، كفاءة التحويل FCR، واستخلاص العبر لتطبيقها في وجبتك الحالية دون أي خلط.
                  </p>
                </>
              ) : (
                <>
                  <h4 className="font-bold text-white text-base">أهلاً بك يا مربي الخير في حقل {batch.name}!</h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    هذه هي وجبتك الحالية الحية اليوم في القاعة (عمر {currentAge} يوم). أنا خبيرك البيطري الميداني، يمكنك سؤالي عن أي علاج، رفع صور البراز والتشريح لتحليلها، أو إعطائي أوامر فورية لتعديل وتثبيت الهلاكات والعلاجات بالسجل!
                  </p>
                </>
              )}
            </div>

            <div className="space-y-1.5 pt-2">
              <span className="text-[11px] text-slate-400 font-bold block mb-2">
                {batch.status !== 'active' ? 'استشارات تدقيق مقترحة لهذه الوجبة السابقة:' : 'استشارات سريعة مقترحة للوجبة الحالية:'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {batch.status !== 'active' ? (
                  [
                    { label: '📊 لخصلي نتائج FCR والتحويل النهائي', prompt: 'لخصلي كفاءة التحويل الغذائي FCR والأداء النهائي لهذه الوجبة السابقة' },
                    { label: '☠️ حلل أسباب الهلاكات المسجلة بالوجبة', prompt: 'حلل إجمالي الهلاكات وأهم أسبابها المسجلة في هذه الوجبة السابقة' },
                    { label: '💰 ما إجمالي تكاليف ومصروفات الوجبة؟', prompt: 'ما هو إجمالي ما تم صرفه على العلف والعلاجات في هذه الوجبة السابقة؟' },
                    { label: '💡 أهم الدروس لتفادي الأخطاء حالياً', prompt: 'ما هي أهم الملاحظات والأخطاء التي حدثت في هذه الوجبة السابقة لتفاديها في الوجبة الحالية؟' },
                  ].map((c, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(c.prompt)}
                      className="text-right p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 hover:border-amber-600 transition truncate"
                    >
                      {c.label}
                    </button>
                  ))
                ) : (
                  quickConsultations.slice(0, 4).map((c, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(c.prompt)}
                      className="text-right p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 hover:border-emerald-600 transition truncate"
                    >
                      {c.label}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          displayMessages.map((msg) => {
            const isOfflineOrError = msg.id.startsWith('NET-') || msg.text.includes('ماكو نت') || msg.id.startsWith('BOT-ERR');

            return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 max-w-3xl ${
                msg.sender === 'user' ? 'mr-auto flex-row-reverse' : 'ml-auto'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold shadow-md ${
                  msg.sender === 'user'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : isOfflineOrError
                    ? 'bg-amber-600 text-white'
                    : 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white'
                }`}
              >
                {msg.sender === 'user' ? 'م' : isOfflineOrError ? <WifiOff className="w-4 h-4" /> : '🐔'}
              </div>

              <div
                className={`p-4 rounded-3xl text-xs sm:text-sm leading-relaxed space-y-3 max-w-2xl ${
                  msg.sender === 'user'
                    ? 'bg-amber-500/15 border border-amber-500/30 text-slate-100 rounded-tr-none'
                    : isOfflineOrError
                    ? 'bg-gradient-to-br from-amber-950/60 to-slate-900 border border-amber-600/70 text-amber-100 rounded-tl-none shadow-xl'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none shadow-lg'
                }`}
              >
                {/* Media Image Attachment */}
                {msg.mediaUrl && (
                  <div className="rounded-2xl overflow-hidden border border-slate-800 max-w-sm mb-2 shadow-md">
                    <img src={msg.mediaUrl} alt="مرفق المربي" className="max-h-64 w-full object-cover" />
                  </div>
                )}

                {/* Message Text */}
                <div className="whitespace-pre-wrap font-sans leading-relaxed">
                  {msg.text}
                </div>

                {/* Retry Button on Offline / Error Messages ("حاول من جديد") */}
                {isOfflineOrError && (
                  <div className="pt-2 border-t border-amber-800/60 flex items-center justify-between gap-2 mt-2">
                    <span className="text-[11px] text-amber-300 font-semibold">تعذر الاتصال بالإنترنت</span>
                    <button
                      onClick={() => handleSend(lastFailedMessage || '')}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shadow-md shadow-amber-950"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>حاول من جديد 🔄</span>
                    </button>
                  </div>
                )}

                {/* Interactive Action Proposal Card */}
                {msg.actionProposal && (() => {
                  const actionData = msg.actionProposal.data || ({} as any);
                  return (
                  <div className="mt-3 p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-500/50 space-y-2.5 shadow-inner">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        {getActionIcon(msg.actionProposal.type)}
                        <strong className="text-xs sm:text-sm text-white font-bold">
                          {msg.actionProposal.title}
                        </strong>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono border ${
                        msg.actionProposal.status === 'applied'
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                          : msg.actionProposal.status === 'rejected'
                          ? 'bg-slate-800 text-slate-400 border-slate-700'
                          : 'bg-amber-950 text-amber-300 border-amber-600'
                      }`}>
                        {msg.actionProposal.status === 'applied'
                          ? '✅ تم التطبيق'
                          : msg.actionProposal.status === 'rejected'
                          ? 'تم الرفض'
                          : '⚡ مقترح ينتظر موافقتك'}
                      </span>
                    </div>

                    {/* Action Details Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                      {actionData.ageDays && (
                        <div>
                          <span className="text-slate-500">العمر: </span>
                          <strong className="text-emerald-400 font-mono">اليوم {actionData.ageDays}</strong>
                        </div>
                      )}
                      {actionData.mortalityCount !== undefined && (
                        <div>
                          <span className="text-slate-500">الهلاكات: </span>
                          <strong className="text-red-400 font-mono">{actionData.mortalityCount} طيور</strong>
                        </div>
                      )}
                      {actionData.treatmentName && (
                        <div className="col-span-2">
                          <span className="text-slate-500">العلاج: </span>
                          <strong className="text-emerald-300">{actionData.treatmentName}</strong>
                        </div>
                      )}
                      {actionData.dosage && (
                        <div>
                          <span className="text-slate-500">الجرعة: </span>
                          <span className="text-slate-200">{actionData.dosage}</span>
                        </div>
                      )}
                      {actionData.durationDays && (
                        <div>
                          <span className="text-slate-500">المدة: </span>
                          <span className="text-slate-200">{actionData.durationDays} أيام</span>
                        </div>
                      )}
                      {actionData.recordedCause && (
                        <div className="col-span-2">
                          <span className="text-slate-500">السبب/التشخيص: </span>
                          <span className="text-slate-300">{actionData.recordedCause}</span>
                        </div>
                      )}
                      {actionData.averageWeightGrams !== undefined && (
                        <div className="col-span-2 p-2 rounded-xl bg-purple-950/40 border border-purple-500/40 flex items-center justify-between">
                          <span className="text-purple-300 font-bold">متوسط وزن الطير:</span>
                          <span className="text-white font-mono font-bold text-sm">
                            {Number(actionData.averageWeightGrams).toLocaleString()} غرام
                          </span>
                        </div>
                      )}
                      {actionData.feedIntakeKg !== undefined && (
                        <div>
                          <span className="text-slate-500">استهلاك العلف: </span>
                          <strong className="text-amber-300 font-mono">{actionData.feedIntakeKg} كغم</strong>
                        </div>
                      )}
                      {actionData.waterIntakeLiters !== undefined && (
                        <div>
                          <span className="text-slate-500">استهلاك الماء: </span>
                          <strong className="text-sky-300 font-mono">{actionData.waterIntakeLiters} لتر</strong>
                        </div>
                      )}
                      {actionData.totalAmountDistributed !== undefined && (
                        <div className="col-span-2 p-2 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-center justify-between">
                          <span className="text-amber-300 font-bold">إجمالي الكمية الموزعة:</span>
                          <span className="text-white font-mono font-bold text-sm">
                            {Number(actionData.totalAmountDistributed).toLocaleString()} {msg.actionProposal.type.includes('water') ? 'لتر' : 'كغم'}
                          </span>
                        </div>
                      )}
                      {Array.isArray(actionData.dailyItems) && actionData.dailyItems.length > 0 && (
                        <div className="col-span-2 mt-1 space-y-1">
                          <span className="text-[11px] text-slate-400 font-bold block">جدول التوزيع اليومي للتطبيق بالسجل:</span>
                          <div className="max-h-36 overflow-y-auto rounded-xl bg-slate-900 border border-slate-800 p-2 text-[11px] space-y-1">
                            {actionData.dailyItems.map((item: any, idx: number) => (
                              <div key={idx} className="flex items-center justify-between py-1 border-b border-slate-800/60 last:border-0">
                                <span className="text-emerald-400 font-mono font-bold">اليوم {item.ageDays}:</span>
                                <div className="flex items-center gap-2">
                                  {item.feedKg !== undefined && <span className="text-amber-300 font-mono">{item.feedKg} كغم</span>}
                                  {item.waterLiters !== undefined && <span className="text-sky-300 font-mono">{item.waterLiters} لتر</span>}
                                  {item.weightGrams !== undefined && <span className="text-purple-300 font-mono">{item.weightGrams} غرام</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons: Approve or Reject */}
                    {msg.actionProposal.status === 'pending' ? (
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                        <button
                          onClick={() => handleApproveAction(msg)}
                          disabled={isEffectiveControlLocked}
                          className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                            isEffectiveControlLocked
                              ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                              : 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-md shadow-emerald-900/40 active:scale-95'
                          }`}
                        >
                          {isEffectiveControlLocked ? <Lock className="w-4 h-4 text-rose-400" /> : <CheckCircle2 className="w-4 h-4" />}
                          <span>
                            {isEffectiveControlLocked
                              ? isRecordsLocked
                                ? '🔒 السجل مقفل — افتح القفل من قائمة الربح'
                                : '🔒 تحكم المحادثة مقفل — افتح القفل للتطبيق'
                              : '✅ موافق — تطبيق في السجل الآن'}
                          </span>
                        </button>
                        <button
                          onClick={() => handleRejectAction(msg)}
                          className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-bold transition"
                        >
                          رفض
                        </button>
                      </div>
                    ) : msg.actionProposal.status === 'applied' ? (
                      <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>تم تطبيق وتثبيت هذا الإجراء بنجاح في سجلات الوجبة!</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 italic">
                        تم رفض هذا الإجراء ولم يتم تعديل السجل.
                      </div>
                    )}
                  </div>
                  );
                })()}

                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    {msg.sender === 'assistant' ? (
                      ttsLoadingMsgId === msg.id ? (
                        <button
                          type="button"
                          onClick={stopAllSpeech}
                          className="text-[11px] px-2.5 py-1 rounded-xl border bg-amber-600/20 hover:bg-amber-600/35 border-amber-500/70 text-amber-200 flex items-center gap-1.5 font-bold transition active:scale-95"
                          title="إيقاف تحميل صوت جيمناي"
                        >
                          <XCircle className="w-3.5 h-3.5 text-amber-300" />
                          <span>إيقاف التحميل</span>
                        </button>
                      ) : speakingMsgId === msg.id ? (
                        <button
                          type="button"
                          onClick={stopAllSpeech}
                          className="text-[11px] px-2.5 py-1 rounded-xl border bg-rose-600/25 hover:bg-rose-600/40 border-rose-500 text-rose-200 flex items-center gap-1.5 font-bold transition active:scale-95"
                          title="إيقاف الاستماع لصوت جيمناي"
                        >
                          <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                          <span>إيقاف الاستماع</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={ttsLoadingMsgId !== null}
                          onClick={() => speakMessage(msg.id, msg.text)}
                          className={`text-[11px] px-2.5 py-1 rounded-xl border flex items-center gap-1.5 font-bold transition ${
                            ttsLoadingMsgId !== null
                              ? 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
                              : 'bg-slate-800/80 hover:bg-emerald-950/60 border-slate-700 hover:border-emerald-500/60 text-slate-200 active:scale-95'
                          }`}
                          title={ttsLoadingMsgId !== null ? 'جاري تحميل صوت رسالة أخرى، أوقف التحميل أولاً' : 'استماع للرد بصوت جيمناي'}
                        >
                          <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{ttsLoadingMsgId !== null ? 'جاري تحميل صوت...' : 'استماع'}</span>
                        </button>
                      )
                    ) : <span />}
                    <div className="text-[10px] text-slate-500 font-mono">{msg.timestamp}</div>
                  </div>

                  {/* Loading Progress Bar while Gemini TTS generates audio */}
                  {msg.sender === 'assistant' && ttsLoadingMsgId === msg.id && (
                    <div className="p-2 rounded-xl bg-slate-950/90 border border-amber-500/40 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-amber-200">
                        <span className="flex items-center gap-1.5">
                          <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                          <span>جاري تجهيز وتحميل صوت جيمناي...</span>
                        </span>
                        <span className="font-mono text-amber-300">{ttsProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 via-emerald-400 to-teal-400 transition-all duration-200 rounded-full"
                          style={{ width: `${ttsProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-400 p-3 bg-slate-900/60 rounded-2xl w-fit border border-slate-800">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>الخبير البيطري يحلل بيانات وسجلات الوجبة والصور...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Consultation Chips above input bar */}
      <div className="mt-2.5 overflow-x-auto pb-1 flex items-center gap-1.5 no-scrollbar">
        {quickConsultations.map((c, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(c.prompt)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 hover:text-emerald-300 hover:border-emerald-600 transition whitespace-nowrap"
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <div className="mt-2 bg-slate-900 border border-slate-800 rounded-3xl p-3 shadow-xl space-y-2">
        {/* Media Preview Bar */}
        {mediaAttachment && (
          <div className="p-2.5 rounded-2xl bg-slate-950 border border-emerald-500/50 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold truncate">
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">{mediaAttachment.name}</span>
              </div>
              <button
                onClick={() => setMediaAttachment(null)}
                className="text-slate-400 hover:text-red-400 px-2 text-xs font-bold"
              >
                ✕ إزالة
              </button>
            </div>

            {/* Thumbnail Preview */}
            <div className="flex items-center gap-3">
              <img
                src={mediaAttachment.base64}
                alt="معاينة"
                className="w-16 h-16 rounded-xl object-cover border border-slate-800 shrink-0"
              />
              <div className="space-y-1">
                <span className="text-[11px] text-slate-400 font-bold block">اختر نوع الصورة لتشخيص فوري:</span>
                <div className="flex flex-wrap gap-1.5">
                  {imageTags.map((tag, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setInputText(tag.text)}
                      className="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-emerald-950 text-slate-300 hover:text-emerald-300 border border-slate-800 text-[10px] transition"
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Retry Banner for last failed message */}
        {lastFailedMessage && (
          <div className="p-2.5 rounded-2xl bg-amber-950/70 border border-amber-600/70 text-xs text-amber-200 flex items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2 truncate">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                تعذر إرسال: <strong className="text-white font-mono">"{lastFailedMessage}"</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleSend(lastFailedMessage)}
              className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] shrink-0 flex items-center gap-1 transition active:scale-95 shadow-md shadow-amber-950"
            >
              <RefreshCw className="w-3 h-3" />
              <span>حاول من جديد 🔄</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {/* Direct Camera Capture (bypasses gallery, opens camera directly) */}
          <button
            type="button"
            onClick={() => cameraDirectInputRef.current?.click()}
            className="p-2 sm:px-3 sm:py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white cursor-pointer transition shrink-0 flex items-center gap-1.5 text-xs font-black shadow-md shadow-emerald-950 active:scale-95"
            title="التقاط صورة مباشرة بالكاميرا فوراً دون فتح الاستوديو"
          >
            <Camera className="w-4 h-4 text-emerald-200" />
            <span className="hidden sm:inline">📸 تصوير مباشر</span>
          </button>
          <input
            ref={cameraDirectInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* Regular File Upload / Gallery */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 sm:px-2.5 sm:py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition shrink-0 flex items-center gap-1.5 text-xs font-medium border border-slate-700"
            title="اختيار صورة من الاستوديو أو الملفات"
          >
            <ImageIcon className="w-4 h-4 text-blue-400" />
            <span className="hidden md:inline">الاستوديو</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* Voice Dictation Mic Button */}
          <button
            type="button"
            onClick={toggleDictation}
            className={`p-2.5 rounded-2xl transition shrink-0 flex items-center justify-center border ${
              isDictating
                ? 'bg-red-600 hover:bg-red-500 text-white border-red-400 animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-slate-700'
            }`}
            title="احچي بالمايكروفون وراح أجاوبك صوتياً"
          >
            {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={isDictating ? 'جاري الاستماع لكلامك بالعراقي...' : "اسأل الخبير أو احچي بالمايك، مثلاً: 'شلون الوضع اليوم؟' أو 'سجل 3 هلاكات'..."}
            className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />

          {/* Send Button */}
          <button
            onClick={() => handleSend()}
            disabled={isLoading || (!inputText.trim() && !mediaAttachment)}
            className="p-2.5 sm:px-5 sm:py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-40 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition active:scale-95 shrink-0 shadow-lg shadow-emerald-900/30"
          >
            <Send className="w-4 h-4 rtl:rotate-180" />
            <span className="hidden sm:inline">إرسال</span>
          </button>
        </div>
      </div>

      {/* DOSAGE CALCULATOR MODAL */}
      {isDosageCalcOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-emerald-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">حاسبة جرعات الأدوية في تانكي الماء</h3>
              </div>
              <button
                onClick={() => setIsDosageCalcOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              احسب الكمية الدقيقة المطلوبة من الدواء أو الفيتامين لوضعها في خزان الماء حسب سعة الخزان والجرعة الموصوفة:
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">سعة خزان الماء (لتر):</label>
                <NumberInput
                  min="10"
                  step="50"
                  value={calcTankLiters}
                  onChange={(e) => setCalcTankLiters(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الجرعة لكل لتر:</label>
                  <NumberInput
                    min="0.01"
                    step="0.1"
                    value={calcDosePerLiter}
                    onChange={(e) => setCalcDosePerLiter(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوحدة:</label>
                  <select
                    value={calcUnit}
                    onChange={(e) => setCalcUnit(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="ml">مل (سائل)</option>
                    <option value="gram">غرام (بودرة)</option>
                  </select>
                </div>
              </div>

              {/* Calculated Output Box */}
              <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500 text-center space-y-1">
                <span className="text-xs text-emerald-300">الكمية الإجمالية المطلوب وضعها في الخزان:</span>
                <div className="text-2xl font-black text-white font-mono">
                  {totalDoseRequired.toLocaleString()} {calcUnit === 'ml' ? 'مل (سنتيمتر مكعب)' : 'غرام'}
                </div>
                {calcUnit === 'ml' && totalDoseRequired >= 1000 && (
                  <span className="text-[11px] text-emerald-400 font-mono block">
                    أي ما يعادل: {(totalDoseRequired / 1000).toFixed(2)} لتر دواء
                  </span>
                )}
                {calcUnit === 'gram' && totalDoseRequired >= 1000 && (
                  <span className="text-[11px] text-emerald-400 font-mono block">
                    أي ما يعادل: {(totalDoseRequired / 1000).toFixed(2)} كغم بودرة
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setInputText(`احسبت الجرعة لتانكي ${calcTankLiters} لتر بجرعة ${calcDosePerLiter} ${calcUnit}/لتر والناتج ${totalDoseRequired} ${calcUnit}. هل هذه الجرعة مناسبة؟`);
                  setIsDosageCalcOpen(false);
                }}
                className="text-xs text-emerald-400 hover:underline"
              >
                إرسال السؤال للخبير
              </button>

              <button
                onClick={() => setIsDosageCalcOpen(false)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                تم
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
