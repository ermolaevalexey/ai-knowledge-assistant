import ReactMarkdown from 'react-markdown';
import {FileSearch, Bot, User} from 'lucide-react';
import type {ChatMessage, SourceChunk} from '../types';

interface MessageBubbleProps {
  message: ChatMessage;
  onSelectSource: (source: SourceChunk) => void;
}

export function MessageBubble({message, onSelectSource}: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
          isUser
            ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
            : 'bg-violet-500/15 border-violet-500/30 text-violet-400'
        }`}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      <div
        className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-zinc-800 text-zinc-100 border border-zinc-700/80'
            : 'bg-zinc-900/90 text-zinc-200 border border-zinc-800/90'
        }`}
      >
        <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5">
          <ReactMarkdown>
            {message.content || (message.isStreaming ? 'Анализирую фрагменты...' : '')}
          </ReactMarkdown>
        </div>

        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-zinc-800 flex flex-wrap gap-1.5">
            {message.sources.map((src, idx) => (
              <button
                key={`${src.chunkId}-${idx}`}
                onClick={() => onSelectSource(src)}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-zinc-800/90 hover:bg-violet-500/20 text-zinc-300 hover:text-violet-300 border border-zinc-700/70 hover:border-violet-500/40 transition cursor-pointer"
              >
                <FileSearch className="w-3 h-3 text-violet-400" />
                <span className="truncate max-w-[160px]">{src.fileName}</span>
                <span className="text-zinc-500">· стр. {src.pageNumber}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
