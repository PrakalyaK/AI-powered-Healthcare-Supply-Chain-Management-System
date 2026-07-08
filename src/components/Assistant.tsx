/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { 
  Sparkles, 
  Send, 
  Bot, 
  User as UserIcon, 
  RefreshCw, 
  Languages, 
  HelpCircle, 
  MessageSquareCode,
  Loader2,
  Trash2,
  Mic,
  MicOff,
  Volume2,
  VolumeX
} from 'lucide-react';
import { User } from '../types';

interface AssistantProps {
  currentUser: User;
}

interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const languageLocales: { [key: string]: string } = {
  'English': 'en-IN',
  'Hindi (हिन्दी)': 'hi-IN',
  'Telugu (తెలుగు)': 'te-IN',
  'Marathi (मराठी)': 'mr-IN',
  'Tamil (தமிழ்)': 'ta-IN',
  'Spanish (Español)': 'es-ES'
};

export default function Assistant({ currentUser }: AssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedLang, setSelectedLang] = useState('English');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [isSpeakingIndex, setIsSpeakingIndex] = useState<number | null>(null);
  const [autoReadAloud, setAutoReadAloud] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const initialInputRef = useRef<string>('');

  const languages = ['English', 'Hindi (हिन्दी)', 'Telugu (తెలుగు)', 'Marathi (मराठी)', 'Tamil (தமிழ்)', 'Spanish (Español)'];

  const quickPrompts = [
    { label: "Summarize critical shortages", text: "Summarize any critical medicine stockouts and offline diagnostic tests across PHCs and CHCs." },
    { label: "Check bed capacities", text: "Check which centers have high bed occupancies tomorrow and recommend a buffer safety limit." },
    { label: "Analyze underperforming centers", text: "Provide a diagnostic on underperforming health centers and suggest remediation steps." }
  ];

  useEffect(() => {
    // Seed greeting
    setMessages([
      {
        sender: 'assistant',
        text: `Hello ${currentUser.name}! I am your AI Health Assistant. I have live access to the district's medicine inventories, physician rosters, bed occupancy ratios, and diagnostic labs. How can I help you optimize clinical logistics today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  }, [currentUser]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Speech recognition cleanup on unmount
  useEffect(() => {
    console.log('[SpeechRecognition] Mounted speech synthesis/recognition handlers');
    return () => {
      console.log('[SpeechRecognition] Cleaning up speech recognition/synthesis instances on unmount');
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (err) {
          console.error('[SpeechRecognition] Error aborting during unmount:', err);
        }
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Stop active speech/listening when language changes to prevent mixups
  useEffect(() => {
    console.log('[SpeechRecognition] Selected language changed to:', selectedLang);
    if (recognitionRef.current && isListening) {
      console.log('[SpeechRecognition] Stopping active listening due to language change');
      try {
        recognitionRef.current.abort();
      } catch (_) {}
    }
    stopSpeaking();
  }, [selectedLang]);

  const startListening = () => {
    console.log('[SpeechRecognition] startListening triggered');
    
    // Capture existing input state to act as a stable baseline for this recognition session
    initialInputRef.current = inputValue;
    
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      console.warn('[SpeechRecognition] SpeechRecognition API is not supported in this browser');
      setSpeechError('Speech recognition is not supported in this browser. Try Chrome, Safari, or Edge.');
      setTimeout(() => setSpeechError(null), 5000);
      return;
    }

    // Stop and clean up any existing instance to avoid multiple concurrent instances
    if (recognitionRef.current) {
      console.log('[SpeechRecognition] Aborting previous active instance');
      try {
        recognitionRef.current.abort();
      } catch (err) {
        console.error('[SpeechRecognition] Error aborting existing instance:', err);
      }
    }

    try {
      setSpeechError(null);
      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = false;
      recognition.interimResults = false;
      
      const locale = languageLocales[selectedLang] || 'en-US';
      recognition.lang = locale;
      console.log(`[SpeechRecognition] Created new instance with locale: ${locale}`);

      recognition.onstart = () => {
        console.log('[SpeechRecognition] Started listening');
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event: any) => {
        console.log('[SpeechRecognition] Result event received:', event);
        if (event.results && event.results[0] && event.results[0][0]) {
          const transcript = event.results[0][0].transcript;
          console.log('[SpeechRecognition] Transcript text:', transcript);
          if (transcript) {
            const baseline = initialInputRef.current;
            const space = baseline.trim() ? ' ' : '';
            setInputValue(`${baseline}${space}${transcript}`);
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.error('[SpeechRecognition] Error occurred:', event.error);
        setIsListening(false);
        
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission denied. Please click the microphone/site settings icon in your browser address bar and allow access.');
        } else if (event.error === 'no-speech') {
          setSpeechError('No speech was detected. Please speak clearly into your microphone.');
        } else if (event.error === 'audio-capture') {
          setSpeechError('No microphone found. Please ensure a microphone is connected and configured.');
        } else if (event.error === 'network') {
          setSpeechError('Network error occurred during speech-to-text. Please check your internet connection.');
        } else if (event.error === 'aborted') {
          console.log('[SpeechRecognition] Recognition aborted.');
        } else {
          setSpeechError(`Speech error: ${event.error}`);
        }
        setTimeout(() => setSpeechError(null), 5000);
      };

      recognition.onend = () => {
        console.log('[SpeechRecognition] Connection closed / ended');
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('[SpeechRecognition] Error initializing/starting recognition:', err);
      setSpeechError(`Failed to start microphone: ${err.message || err}`);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    console.log('[SpeechRecognition] stopListening triggered');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.error('[SpeechRecognition] Error calling stop():', err);
      }
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const speakText = (text: string, langName: string, index: number) => {
    if (!('speechSynthesis' in window)) {
      setSpeechError('Speech synthesis (TTS) is not supported in this browser.');
      setTimeout(() => setSpeechError(null), 5000);
      return;
    }

    window.speechSynthesis.cancel();

    if (isSpeakingIndex === index) {
      setIsSpeakingIndex(null);
      return;
    }

    // Clean markdown before speaking
    const cleanText = text
      .replace(/\*\*|__|\*|_|#/g, '')
      .replace(/-\s+/g, '');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const locale = languageLocales[langName] || 'en-US';
    utterance.lang = locale;

    // Load voices and find matching one
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find(v => v.lang.toLowerCase().startsWith(locale.split('-')[0].toLowerCase()));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onstart = () => {
      setIsSpeakingIndex(index);
    };

    utterance.onend = () => {
      setIsSpeakingIndex(null);
    };

    utterance.onerror = () => {
      setIsSpeakingIndex(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingIndex(null);
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || sending) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          language: selectedLang
        })
      });

      if (response.ok) {
        const data = await response.json();
        const aiMsg: ChatMessage = {
          sender: 'assistant',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        const currentCount = messages.length;
        setMessages(prev => [...prev, aiMsg]);
        if (autoReadAloud) {
          setTimeout(() => {
            speakText(data.reply, selectedLang, currentCount + 1);
          }, 100);
        }
      } else {
        throw new Error('Server returned an error');
      }
    } catch (err) {
      console.error('Chat failed:', err);
      const errorMsg: ChatMessage = {
        sender: 'assistant',
        text: "I apologize, but I am experiencing trouble communicating with the server. Please verify your internet connection or try again shortly.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setSending(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        sender: 'assistant',
        text: `Chat logs cleared. Let's restart. How can I assist you with district logistics now?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // Simple Markdown inline formatter for styling **bold** and *italic* and bullet lists safely
  const formatText = (txt: string) => {
    return txt.split('\n').map((line, idx) => {
      // Check if it's a bullet point
      const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('* ');
      let processed = line;
      if (isBullet) {
        processed = processed.replace(/^[\-\*]\s+/, '');
      }

      // Replace bold
      const boldRegex = /\*\*(.*?)\*\*/g;
      const parts = [];
      let lastIndex = 0;
      let match;

      while ((match = boldRegex.exec(processed)) !== null) {
        if (match.index > lastIndex) {
          parts.push(processed.substring(lastIndex, match.index));
        }
        parts.push(<strong key={match.index} className="font-extrabold text-slate-950">{match[1]}</strong>);
        lastIndex = boldRegex.lastIndex;
      }
      if (lastIndex < processed.length) {
        parts.push(processed.substring(lastIndex));
      }

      const content = parts.length > 0 ? parts : processed;

      if (isBullet) {
        return (
          <li key={idx} className="ml-4 list-disc pl-1 mb-1.5 leading-relaxed text-slate-700 text-xs">
            {content}
          </li>
        );
      }

      return (
        <p key={idx} className="mb-2 leading-relaxed text-slate-700 text-xs">
          {content}
        </p>
      );
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] font-sans">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 mb-4 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-indigo-500" />
            Multilingual AI Health Assistant
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Generative Gemini-backed diagnostics, translation support, and contextual clinical operations advice.
          </p>
        </div>

        {/* Translation and clear bar */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-150 px-3 py-1.5 rounded-xl">
            <Languages className="h-4 w-4 text-slate-400" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            >
              {languages.map(lang => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>

          {/* Auto Read Aloud Toggle */}
          <button
            onClick={() => {
              setAutoReadAloud(!autoReadAloud);
              if (autoReadAloud) {
                stopSpeaking();
              }
            }}
            className={`p-2 border rounded-xl transition-all ${
              autoReadAloud 
                ? 'bg-indigo-50 border-indigo-200 text-indigo-600 hover:bg-indigo-100' 
                : 'border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50'
            }`}
            title={autoReadAloud ? "Auto-Speak Responses: On" : "Auto-Speak Responses: Off"}
          >
            {autoReadAloud ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            onClick={clearChat}
            className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-slate-400 hover:text-rose-500"
            title="Clear Chat Logs"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 bg-white border border-slate-100 rounded-2xl shadow-sm flex flex-col overflow-hidden min-h-0">
        {/* Messages scroll area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, index) => {
            const isAi = msg.sender === 'assistant';
            return (
              <div 
                key={index} 
                className={`flex gap-3 max-w-[85%] ${isAi ? 'self-start mr-auto' : 'self-end ml-auto flex-row-reverse'}`}
              >
                {/* Avatar */}
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0 border shadow-sm ${
                  isAi ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 'bg-teal-50 text-teal-600 border-teal-100'
                }`}>
                  {isAi ? <Bot className="h-4 w-4" /> : <UserIcon className="h-4 w-4" />}
                </div>

                {/* Message Bubble */}
                <div className={`p-4 rounded-2xl text-slate-800 ${
                  isAi 
                    ? 'bg-slate-50 border border-slate-100 rounded-tl-none' 
                    : 'bg-teal-500/10 border border-teal-100 rounded-tr-none'
                }`}>
                  {isAi ? (
                    <div className="prose prose-sm max-w-none text-xs">
                      {formatText(msg.text)}
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed font-medium text-slate-900">{msg.text}</p>
                  )}
                  <div className="flex items-center justify-between mt-2.5 pt-1.5 border-t border-slate-100/50">
                    {isAi && (
                      <button
                        onClick={() => speakText(msg.text, selectedLang, index)}
                        className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg transition-all ${
                          isSpeakingIndex === index
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                        }`}
                        title={isSpeakingIndex === index ? 'Stop Speaking' : 'Read Aloud'}
                      >
                        {isSpeakingIndex === index ? (
                          <>
                            <Volume2 className="h-3.5 w-3.5 animate-pulse text-indigo-600" />
                            <span className="text-[9px] animate-pulse">Speaking</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="h-3.5 w-3.5" />
                            <span>Speak</span>
                          </>
                        )}
                      </button>
                    )}
                    <span className="text-[9px] text-slate-400 font-medium ml-auto">
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          
          {sending && (
            <div className="flex gap-3 max-w-[85%] self-start mr-auto">
              <div className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center flex-shrink-0 animate-pulse">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl rounded-tl-none flex items-center gap-2">
                <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />
                <span className="text-xs text-slate-500 font-semibold">Gemini is processing district telemetry...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Prompts */}
        {messages.length === 1 && !sending && (
          <div className="px-5 pb-3 pt-2 bg-slate-50/50 border-t border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5 mb-2">
              <HelpCircle className="h-3.5 w-3.5" />
              Suggested Queries
            </span>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(p.text)}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/10 text-slate-700 hover:text-indigo-700 text-xs font-semibold rounded-lg shadow-sm transition-all text-left"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Speech Error Banner */}
        {speechError && (
          <div className="mx-4 mb-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-amber-800 text-[11px] font-medium animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
            <span>{speechError}</span>
          </div>
        )}

        {/* Input Text Form */}
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(inputValue);
          }} 
          className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3 items-center"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isListening ? "Listening... Speak clearly..." : `Ask a question or audit clinics in ${selectedLang}...`}
            className={`flex-1 bg-white border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 placeholder-slate-400 font-medium transition-all ${
              isListening ? 'border-rose-300 ring-2 ring-rose-500/10' : 'border-slate-200'
            }`}
          />
          
          {/* Microphone Button */}
          <button
            type="button"
            onClick={toggleListening}
            className={`px-3 py-2.5 border rounded-xl shadow-sm transition-all flex items-center justify-center ${
              isListening 
                ? 'bg-rose-500 hover:bg-rose-600 border-rose-500 text-white animate-pulse' 
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800'
            }`}
            title={isListening ? 'Stop Listening' : 'Speak / Speech-to-Text'}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <button
            type="submit"
            disabled={!inputValue.trim() || sending}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-500/10 transition-all disabled:opacity-50 flex items-center justify-center"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
