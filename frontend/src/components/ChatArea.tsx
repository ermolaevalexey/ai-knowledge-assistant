import {useState, useRef, useEffect, type FormEvent} from 'react';
import {Send, RotateCcw, FileText, Layers} from 'lucide-react';
import type {ChatMessage, DocumentItem, SourceChunk} from '../types';
import {MessageBubble} from './MessageBubble';

interface ChatAreaProps {
  messages: ChatMessage[];
  activeDocument: DocumentItem | null;
  isLoading: boolean;
  onSendMessage: (question: string) => void;
  onClearChat: () => void;
  onSelectSource: (source: SourceChunk) => void;
}

const SUGGESTIONS = [
  'Перечисли все компании и должности с 2015 по 2019 год с точными датами',
  'Какой ключевой стек технологий и опыт во фронтенде указан в резюме?',
  'Работал ли кандидат в Яндексе или на языке Ruby?',
];

export function ChatArea({
  messages,
  activeDocument,
  isLoading,
  onSendMessage,
  onClearChat,
  onSelectSource,
}: ChatAreaProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input);
    setInput('');
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-zinc-950">
      {/* Верхняя шапка активного контекста */}
      <header className="h-14 px-6 border-b border-zinc-800/80 bg-zinc-900/30 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-zinc-500">Контекст:</span>
          {activeDocument ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/30 text-xs font-medium">
              <FileText className="w-3.5 h-3.5" />
              {activeDocument.fileName}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-medium">
              <Layers className="w-3.5 h-3.5 text-zinc-400" />
              Вся база документов
            </span>
          )}
        </div>

        {messages.length > 0 && (
          <button
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800/70 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Очистить чат</span>
          </button>
        )}
      </header>

      {/* Лента сообщений */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length === 0 ? (
            <div className="pt-16 text-center space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-zinc-100">
                  Задайте вопрос по документам
                </h2>
                <p className="text-sm text-zinc-500 max-w-md mx-auto">
                  Выберите конкретное резюме слева для точного анализа или ищите сразу по всей базе
                  знаний.
                </p>
              </div>

              <div className="grid gap-2 max-w-lg mx-auto text-left">
                {SUGGESTIONS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => onSendMessage(prompt)}
                    className="p-3 rounded-xl bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-300 transition cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} onSelectSource={onSelectSource} />
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Поле ввода */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-zinc-800/80 bg-zinc-900/20">
        <div className="max-w-3xl mx-auto flex gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeDocument
                ? `Спросить по файлу «${activeDocument.fileName}»...`
                : 'Задайте вопрос по всем загруженным документам...'
            }
            className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-violet-500/60 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none transition"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-4 py-3 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl font-medium text-sm flex items-center justify-center transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </main>
  );
}
