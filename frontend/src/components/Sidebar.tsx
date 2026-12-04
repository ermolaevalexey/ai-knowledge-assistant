import {
  FileText,
  Upload,
  Layers,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import type {DocumentItem} from '../types';

interface SidebarProps {
  documents: DocumentItem[];
  selectedDocId: number | null;
  isUploading: boolean;
  onSelectDoc: (id: number | null) => void;
  onUpload: (file: File) => void;
  onDelete: (id: number) => void;
}

export function Sidebar({
  documents,
  selectedDocId,
  isUploading,
  onSelectDoc,
  onUpload,
  onDelete,
}: SidebarProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="w-80 border-r border-zinc-800/80 bg-zinc-900/60 flex flex-col shrink-0">
      <div className="p-5 border-b border-zinc-800/80 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
          <Sparkles className="w-4 h-4" />
        </div>
        <div>
          <h1 className="font-semibold text-sm text-zinc-100 tracking-tight">Knowledge RAG</h1>
          <p className="text-[11px] text-zinc-500">Ассистент по резюме и PDF</p>
        </div>
      </div>

      <div className="p-4">
        <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl cursor-pointer font-medium text-sm transition shadow-sm">
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>{isUploading ? 'Загрузка...' : 'Добавить PDF'}</span>
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileChange}
            className="hidden"
            disabled={isUploading}
          />
        </label>
      </div>

      <div className="px-3 flex-1 overflow-y-auto space-y-1">
        <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          Область поиска
        </div>

        <button
          onClick={() => onSelectDoc(null)}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition cursor-pointer ${
            selectedDocId === null
              ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30 font-medium'
              : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span className="truncate">Все документы ({documents.length})</span>
        </button>

        <div className="pt-4 px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          Загруженные файлы
        </div>

        {documents.length === 0 && (
          <p className="px-3 py-4 text-xs text-zinc-600 text-center">
            Пока нет ни одного документа
          </p>
        )}

        {documents.map((doc) => {
          const isSelected = selectedDocId === doc.id;
          return (
            <div
              key={doc.id}
              onClick={() => doc.status === 'ready' && onSelectDoc(doc.id)}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition border ${
                doc.status === 'ready' ? 'cursor-pointer' : 'opacity-75'
              } ${
                isSelected
                  ? 'bg-zinc-800 text-zinc-100 border-zinc-700 font-medium'
                  : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200 border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText
                  className={`w-4 h-4 shrink-0 ${isSelected ? 'text-violet-400' : 'text-zinc-500'}`}
                />
                <span className="truncate" title={doc.fileName}>
                  {doc.fileName}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {doc.status === 'processing' && (
                  <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                )}
                {doc.status === 'ready' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                {doc.status === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-400" />}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(doc.id);
                  }}
                  title="Удалить файл"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-zinc-700 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
