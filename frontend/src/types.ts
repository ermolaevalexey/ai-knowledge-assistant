export interface DocumentItem {
  id: number;
  fileName: string;
  status: 'processing' | 'ready' | 'error';
}

export interface SourceChunk {
  chunkId: number;
  documentId: number;
  fileName: string;
  pageNumber: number;
  content: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceChunk[];
  isStreaming?: boolean;
}
