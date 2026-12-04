import {useState, useCallback} from 'react';
import type {ChatMessage, SourceChunk} from '../types';
import {API_URL} from '../api/documents';

export function useChatStream() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const clearMessages = useCallback(() => setMessages([]), []);

  const sendMessage = useCallback(
    async (question: string, documentId: number | null = null) => {
      if (!question.trim() || isLoading) return;

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: question,
      };

      const assistantId = crypto.randomUUID();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        sources: [],
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsLoading(true);

      try {
        const response = await fetch(`${API_URL}/chat/stream`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({question, topK: 6, documentId}),
        });

        if (!response.body) throw new Error('ReadableStream not supported');

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const {done, value} = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, {stream: true});
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const payload = JSON.parse(line.slice(6));

            if (payload.type === 'sources') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? {...m, sources: payload.sources as SourceChunk[]} : m,
                ),
              );
            } else if (payload.type === 'token') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? {...m, content: m.content + payload.content} : m,
                ),
              );
            } else if (payload.type === 'done') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? {...m, isStreaming: false} : m)),
              );
            }
          }
        }
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {...m, content: 'Не удалось получить ответ от сервера.', isStreaming: false}
              : m,
          ),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading],
  );

  return {messages, sendMessage, clearMessages, isLoading};
}
