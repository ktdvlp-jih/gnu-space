import axios from 'axios';
import {AI_BASE_URL} from './client';

export const aiClient = axios.create({
  baseURL: AI_BASE_URL,
  timeout: 30000,
  headers: {'Content-Type': 'application/json'},
});

export interface RagResponse {
  answer: string;
  sources: string[];
}

export interface VisionResponse {
  building_hint: string;
}

export async function searchRag(question: string): Promise<RagResponse> {
  const {data} = await aiClient.post<RagResponse>('/search/rag', {question});
  return data;
}

export async function visionBuilding(
  imageBase64: string,
): Promise<VisionResponse> {
  const {data} = await aiClient.post<VisionResponse>('/vision/building', {
    image_base64: imageBase64,
  });
  return data;
}
