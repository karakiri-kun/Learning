import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { loadLocalAiConfig, streamLocalLlmChat } from '../../utils/ai/localLlmClient';
import {
  buildShadowingGemmaPrompt,
  detectGermanPronunciationTraps,
  evaluateGermanShadowing,
  type ShadowingWordStatus,
} from '../../utils/german/shadowingEvaluator';
import {
  isGermanSpeechSupported,
  speakGermanText,
  stopGermanSpeech,
} from '../../utils/germanSpeech';

interface BrowserSpeechRecognitionEvent {
  readonly results: {
    readonly length: number;
    [index: number]: {
      readonly 0: { readonly transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { readonly error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const WORD_STATUS_STYLE: Readonly<Record<ShadowingWordStatus, string>> = {
  matched: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  substituted: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  missed: 'border-rose-500/40 bg-rose-500/10 text-rose-200 line-through decoration-rose-400/70',
};

interface GermanShadowingPanelProps {
  readonly targetSentence: string;
  readonly compact?: boolean;
}

export const GermanShadowingPanel = memo(function GermanShadowingPanel({
  targetSentence,
  compact = false,
}: GermanShadowingPanelProps) {
  const [speechSupported, setSpeechSupported] = useState(false);
  const [ttsMode, setTtsMode] = useState<'idle' | 'normal' | 'slow'>('idle');
  const [mediaSupported, setMediaSupported] = useState(false);
  const [asrSupported, setAsrSupported] = useState(false);

  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isListeningAsr, setIsListeningAsr] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);

  const [aiStatus, setAiStatus] = useState<'idle' | 'thinking' | 'streaming' | 'done' | 'error'>('idle');
  const [aiFeedback, setAiFeedback] = useState('');
  const [aiError, setAiError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setSpeechSupported(isGermanSpeechSupported());
    setMediaSupported(
      typeof window !== 'undefined' &&
        typeof MediaRecorder !== 'undefined' &&
        Boolean(navigator?.mediaDevices?.getUserMedia),
    );
    setAsrSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  // Reset attempt state when target sentence changes
  useEffect(() => {
    setTranscript('');
    setAiStatus('idle');
    setAiFeedback('');
    setAiError(null);
    setCaptureNotice(null);
  }, [targetSentence]);

  useEffect(() => {
    return () => {
      stopGermanSpeech();
      recognitionRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const traps = useMemo(() => detectGermanPronunciationTraps(targetSentence), [targetSentence]);
  const evaluation = useMemo(
    () => (transcript.trim() ? evaluateGermanShadowing(targetSentence, transcript) : null),
    [targetSentence, transcript],
  );

  const handlePlayTts = (mode: 'normal' | 'slow'): void => {
    if (ttsMode === mode) {
      stopGermanSpeech();
      setTtsMode('idle');
      return;
    }
    const rate = mode === 'slow' ? 0.75 : 1.0;
    const started = speakGermanText(targetSentence, {
      rate,
      onEnd: () => setTtsMode('idle'),
    });
    setTtsMode(started ? mode : 'idle');
  };

  const handleToggleRecording = async (): Promise<void> => {
    setCaptureNotice(null);
    if (isRecordingAudio) {
      recorderRef.current?.stop();
      setIsRecordingAudio(false);
      return;
    }
    if (!mediaSupported) {
      setCaptureNotice('Local microphone recording is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const nextUrl = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
        }
      };

      recorder.start();
      setIsRecordingAudio(true);
    } catch {
      setCaptureNotice('Microphone access was blocked or unavailable. You can still type or paste your spoken transcript below.');
    }
  };

  const handleToggleAsr = (): void => {
    setCaptureNotice(null);
    if (isListeningAsr) {
      recognitionRef.current?.stop();
      setIsListeningAsr(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setCaptureNotice('Live German speech-to-text (SpeechRecognition) is not supported in this browser.');
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = 'de-DE';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const text = event.results[i]?.[0]?.transcript;
          if (text) parts.push(text.trim());
        }
        setTranscript(parts.join(' ').trim());
      };
      recognition.onerror = () => {
        setIsListeningAsr(false);
        setCaptureNotice('German speech recognition stopped (check mic permission or edit the transcript manually).');
      };
      recognition.onend = () => setIsListeningAsr(false);
      recognitionRef.current = recognition;
      recognition.start();
      setIsListeningAsr(true);
    } catch {
      setIsListeningAsr(false);
      setCaptureNotice('Could not start German speech recognition.');
    }
  };

  const handleAskGemma4 = async (): Promise<void> => {
    if (aiStatus === 'thinking' || aiStatus === 'streaming') {
      abortRef.current?.abort();
      setAiStatus('idle');
      return;
    }

    const config = loadLocalAiConfig();
    if (config.mode === 'offline') {
      setAiStatus('error');
      setAiError('Local AI is set to Offline mode. Enable Local LLM (Ollama / LM Studio with gemma4:e4b or gemma4:e2b) in AI Guide settings.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAiStatus('thinking');
    setAiFeedback('');
    setAiError(null);

    const userPrompt = buildShadowingGemmaPrompt(targetSentence, transcript, evaluation, traps);

    try {
      const res = await streamLocalLlmChat({
        config,
        signal: controller.signal,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise German phonetics and shadowing coach for academic German readers. Keep responses under 120 words using clear bullet points.',
          },
          { role: 'user', content: userPrompt },
        ],
        onThinking: () => setAiStatus('thinking'),
        onToken: (accumulated) => {
          setAiStatus('streaming');
          setAiFeedback(accumulated);
        },
      });
      if (res.ok) {
        setAiFeedback(res.text);
        setAiStatus('done');
      } else {
        setAiStatus('error');
        setAiError(`${res.error} Make sure Ollama is running with ${config.model}.`);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setAiStatus('idle');
      } else {
        setAiStatus('error');
        setAiError('Could not reach local Gemma 4 server.');
      }
    }
  };

  return (
    <div
      data-testid="german-shadowing-panel"
      className={`rounded-xl border border-subtle bg-surface-canvas/80 ${compact ? 'p-3' : 'p-4'} space-y-3.5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">Speaking &amp; Shadowing Lab</div>
          <div className="text-xs text-ink-secondary">
            1. Listen (1.0× / 0.75×) · 2. Shadow locally · 3. Check word accuracy &amp; traps
          </div>
        </div>
        {speechSupported && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(['normal', 'slow'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={mode === 'normal' ? 'shadow-tts-normal-btn' : 'shadow-tts-slow-btn'}
                aria-pressed={ttsMode === mode}
                onClick={() => handlePlayTts(mode)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  ttsMode === mode
                    ? 'bg-surface-interactive border-strong text-ink-primary'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {ttsMode === mode ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                {mode === 'normal' ? '1.0× Listen' : '0.75× Slow'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Step 2: Local Record + Live de-DE Dictation + Editable Transcript */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="shadow-record-btn"
            aria-pressed={isRecordingAudio}
            onClick={() => void handleToggleRecording()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isRecordingAudio
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {isRecordingAudio ? <Square className="w-3 h-3" /> : <Mic className="w-3.5 h-3.5" />}
            {isRecordingAudio ? 'Stop Recording' : 'Record Voice (Local)'}
          </button>

          {asrSupported && (
            <button
              type="button"
              data-testid="shadow-asr-btn"
              aria-pressed={isListeningAsr}
              onClick={handleToggleAsr}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                isListeningAsr
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                  : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {isListeningAsr ? 'Listening (de-DE)…' : 'Live German Transcript'}
            </button>
          )}

          {transcript && (
            <button
              type="button"
              onClick={() => setTranscript('')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-ink-muted hover:text-ink-primary transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>

        {captureNotice && (
          <p className="text-xs text-amber-200/90 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
            {captureNotice}
          </p>
        )}

        {audioUrl && (
          <div className="flex items-center gap-2 pt-0.5">
            <span className="text-[11px] font-mono text-ink-muted shrink-0">Your take:</span>
            <audio controls src={audioUrl} className="h-8 flex-1 max-w-sm" />
          </div>
        )}

        <textarea
          data-testid="shadow-transcript-input"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={2}
          placeholder="Speak with Live German Transcript or type what you said to score word accuracy…"
          className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-2 text-xs sm:text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-strong resize-y"
        />
      </div>

      {/* Step 3: Deterministic Evaluation + Pronunciation Traps */}
      {evaluation && (
        <div data-testid="shadow-evaluation-result" className="space-y-2.5 pt-1 border-t border-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-secondary">{evaluation.summary}</span>
            <span
              data-testid="shadow-accuracy-badge"
              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-md border ${
                evaluation.accuracyPct >= 85
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : evaluation.accuracyPct >= 50
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {evaluation.accuracyPct}% ({evaluation.matchedCount}/{evaluation.totalWords})
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {evaluation.words.map((diff, idx) => (
              <span
                key={`${diff.target}-${idx}`}
                className={`px-2 py-0.5 rounded-md border text-xs font-medium ${WORD_STATUS_STYLE[diff.status]}`}
                title={
                  diff.status === 'substituted' && diff.spoken
                    ? `Spoken as "${diff.spoken}"`
                    : diff.status === 'missed'
                      ? 'Missed word'
                      : 'Matched'
                }
              >
                {diff.target}
                {diff.status === 'substituted' && diff.spoken ? (
                  <span className="opacity-75 font-mono text-[11px]"> → {diff.spoken}</span>
                ) : null}
              </span>
            ))}
          </div>
        </div>
      )}

      {traps.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-subtle">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Pronunciation Traps in This Sentence
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {traps.map((trap) => (
              <div
                key={trap.id}
                className="rounded-lg border border-subtle bg-surface-elevated/70 px-2.5 py-1.5 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-primary">{trap.label}</span>
                  <span className="font-mono text-[11px] text-amber-200/90 truncate">
                    {trap.examples.join(', ')}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted leading-snug">{trap.tip}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optional Local Gemma 4 Coaching */}
      <div className="pt-1 border-t border-subtle space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="shadow-ask-gemma-btn"
            onClick={() => void handleAskGemma4()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-strong bg-surface-interactive text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {aiStatus === 'thinking' || aiStatus === 'streaming'
              ? 'Stop Gemma 4'
              : 'Ask Local Gemma 4'}
          </button>
          <span className="text-[11px] font-mono text-ink-muted">
            100% local · gemma4:e4b / e2b
          </span>
        </div>

        {aiStatus === 'thinking' && (
          <p className="text-xs font-mono text-ink-muted">Gemma 4 is analyzing German cadence…</p>
        )}
        {aiFeedback && (
          <div
            data-testid="shadow-gemma-feedback"
            className="rounded-lg border border-subtle bg-surface-elevated p-2.5 text-xs text-ink-secondary whitespace-pre-wrap leading-relaxed"
          >
            {aiFeedback}
          </div>
        )}
        {aiError && (
          <p className="text-xs text-rose-200/90 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
            {aiError}
          </p>
        )}
      </div>
    </div>
  );
});
