import {X, FileText} from 'lucide-react';
import type {SourceChunk} from '../types';

interface SourceDrawerProps {
  source: SourceChunk | null;
  onClose: () => void;
}

export function SourceDrawer({source, onClose}: SourceDrawerProps) {
  if (!source) return null;

  return (
    <aside className="w-96 border-l border-zinc-800/80 bg-zinc-900/90 flex flex-col shrink-0">
      <div className="h-14 px-4 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-200">
          <FileText className="w-4 h-4 text-violet-400" />
          <span>Фрагмент · стр. {source.pageNumber}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-zinc-950/50 border-b border-zinc-800/60 text-xs text-zinc-400 truncate">
        {source.fileName}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap font-mono bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800/80">
          {source.content}
        </div>
      </div>
    </aside>
  );
}
