import type {DocumentItem} from '../types';

export const API_URL = import.meta.env.VITE_API_URL || '/api';

export const getDocuments = async (): Promise<DocumentItem[]> => {
  const res = await fetch(`${API_URL}/documents/`);
  if (!res.ok) throw new Error('Не удалось загрузить список документов');
  return res.json();
};

export const uploadDocument = async (file: File): Promise<DocumentItem> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_URL}/documents/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Ошибка при загрузке файла');
  return res.json();
};

export const deleteDocument = async (id: number): Promise<void> => {
  const res = await fetch(`${API_URL}/documents/${id}`, {method: 'DELETE'});
  if (!res.ok) throw new Error('Не удалось удалить документ');
};
