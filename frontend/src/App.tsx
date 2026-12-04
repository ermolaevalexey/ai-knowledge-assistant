import {useState} from 'react';
import type {SourceChunk} from './types';
import {useDocumentsStream} from './hooks/useDocumentsStream';
import {useChatStream} from './hooks/useChatStream';
import {Sidebar} from './components/Sidebar';
import {ChatArea} from './components/ChatArea';
import {SourceDrawer} from './components/SourceDrawer';

export default function App() {
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [selectedSource, setSelectedSource] = useState<SourceChunk | null>(null);

  const {documents, isUploading, handleUpload, handleDelete} = useDocumentsStream();
  const {messages, sendMessage, clearMessages, isLoading} = useChatStream();

  const activeDocument = documents.find((d) => d.id === selectedDocId) ?? null;

  const handleSelectDoc = (id: number | null) => {
    setSelectedDocId(id);
    setSelectedSource(null);
    clearMessages();
  };

  const handleDeleteDoc = async (id: number) => {
    await handleDelete(id);
    if (selectedDocId === id) {
      setSelectedDocId(null);
      clearMessages();
    }
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-violet-500/30">
      <Sidebar
        documents={documents}
        selectedDocId={selectedDocId}
        isUploading={isUploading}
        onSelectDoc={handleSelectDoc}
        onUpload={handleUpload}
        onDelete={handleDeleteDoc}
      />

      <ChatArea
        messages={messages}
        activeDocument={activeDocument}
        isLoading={isLoading}
        onSendMessage={(q) => sendMessage(q, selectedDocId)}
        onClearChat={clearMessages}
        onSelectSource={setSelectedSource}
      />

      <SourceDrawer source={selectedSource} onClose={() => setSelectedSource(null)} />
    </div>
  );
}
