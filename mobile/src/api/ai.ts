import axios from 'axios';

const AI_BASE_URL = process.env.AI_BASE_URL ?? 'http://10.0.2.2:8000';

export const aiClient = axios.create({
  baseURL: AI_BASE_URL,
  timeout: 30000,
  headers: {'Content-Type': 'application/json'},
});

export interface RagResponse {
  answer: string;
  sources: string[];
}

export async function searchRag(question: string): Promise<RagResponse> {
  const {data} = await aiClient.post<RagResponse>('/search/rag', {question});
  return data;
}
