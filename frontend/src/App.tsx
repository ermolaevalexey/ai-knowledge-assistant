import {useState, useEffect, type FormEvent} from 'react';
import ReactMarkdown from 'react-markdown';
import {FileText, Upload, Send, BookOpen, Loader2, CheckCircle2, AlertCircle} from 'lucide-react';
import type {DocumentItem, SourceChunk} from './types';
import {useChatStream} from './hooks/useChatStream';

const API_URL = 'http://localhost:8000/api';

export default function App() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [input, setInput] = useState('');
  const [selectedSource, setSelectedSource] = useState<SourceChunk | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const {messages, sendMessage, isLoading} = useChatStream();

  const fetchDocuments = async () => {
    const res = await fetch(`${API_URL}/documents/`);
    if (res.ok) return res.json();
  };

  // 1. Один раз получаем начальный список документов
  useEffect(() => {
    fetchDocuments().then((docs) => setDocuments(docs));
  }, []);

  // 2. Подписываемся на SSE-стрим изменений статусов вместо поллинга
  useEffect(() => {
    const eventSource = new EventSource(`${API_URL}/documents/events`);

    eventSource.onmessage = (event) => {
      const updated: {id: number; status: DocumentItem['status']} = JSON.parse(event.data);
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === updated.id ? {...doc, status: updated.status} : doc)),
      );
    };

    return () => eventSource.close();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      await fetch(`${API_URL}/documents/upload`, {method: 'POST', body: formData});
      await fetchDocuments().then((docs) => setDocuments(docs));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input);
    setInput('');
  };

  return (
    <div>
      {/* Левая панель: База знаний */}
      <aside className="w-72 border-r border-slate-800 bg-slate-900/50 p-4 flex flex-col">
        <div className="flex items-center gap-2 font-semibold text-lg mb-6 text-indigo-400">
          <BookOpen className="w-6 h-6" />
          <span>Knowledge AI</span>
        </div>

        <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer font-medium text-sm transition mb-6">
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>Загрузить PDF</span>
          <input
            type="file"
            accept=".pdf"
            onChange={handleUpload}
            className="hidden"
            disabled={isUploading}
          />
        </label>

        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Документы ({documents.length})
        </div>

        <div className="flex-1 overflow-y-auto space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate" title={doc.fileName}>
                  {doc.fileName}
                </span>
              </div>
              {doc.status === 'processing' && (
                <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
              )}
              {doc.status === 'ready' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {doc.status === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            </div>
          ))}
        </div>
      </aside>

      {/* Центр: Чат */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-slate-500">
              <p className="text-lg font-medium text-slate-300">
                Задайте вопрос по вашим документам
              </p>
              <p className="text-sm mt-1">
                Ответы формируются строго по загруженным PDF с указанием страниц
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-white'}`}
              >
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>
                    {msg.content || (msg.isStreaming ? 'Думаю...' : '')}
                  </ReactMarkdown>
                </div>

                {/* Плашки источников */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap gap-2">
                    {msg.sources.map((src, idx) => (
                      <button
                        key={`${src.chunkId}-${idx}`}
                        onClick={() => setSelectedSource(src)}
                        className="text-xs px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-indigo-300 transition cursor-pointer"
                      >
                        📄 {src.fileName} (стр. {src.pageNumber})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-800 bg-slate-900/30">
          <div className="max-w-3xl mx-auto flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Спросите что-нибудь по загруженным файлам..."
              className="flex-1 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl font-medium text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </main>

      {/* Правая панель: Просмотр цитаты */}
      {selectedSource && (
        <aside className="w-80 border-l border-slate-800 bg-slate-900/80 p-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <span className="font-medium text-sm text-indigo-400">
              Источник (стр. {selectedSource.pageNumber})
            </span>
            <button
              onClick={() => setSelectedSource(null)}
              className="text-slate-400 hover:text-white text-sm cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="text-xs text-slate-400 mt-2 mb-3 truncate">{selectedSource.fileName}</div>
          <div className="flex-1 overflow-y-auto text-sm text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            {selectedSource.content}
          </div>
        </aside>
      )}
    </div>
  );
}
