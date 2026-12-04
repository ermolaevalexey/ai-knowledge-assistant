import {useEffect, useState} from 'react';
import {getDocuments, deleteDocument, uploadDocument, API_URL} from '../api/documents';
import type {DocumentItem} from '../types';

export const useDocumentsStream = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    let ignore = false;

    getDocuments()
      .then((list) => {
        if (!ignore) {
          setDocuments(list);
        }
      })
      .catch((err) => console.error('Ошибка загрузки списка:', err));
    // Подписываемся на SSE-поток обновлений статусов (processing -> ready / error)
    const eventSource = new EventSource(`${API_URL}/documents/events`);

    eventSource.onmessage = (event) => {
      const payload: {id: number; status: DocumentItem['status']} = JSON.parse(event.data);
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === payload.id ? {...doc, status: payload.status} : doc)),
      );
    };

    return () => {
      ignore = true;
      eventSource.close();
    };
  }, []);

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const created = await uploadDocument(file);
      console.log('created', created);
      // Оптимистично добавляем файл в начало списка со статусом processing
      setDocuments((prev) => [{...created, fileName: file.name}, ...prev]);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    await deleteDocument(id);
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
  };

  return {documents, isUploading, handleUpload, handleDelete};
};
