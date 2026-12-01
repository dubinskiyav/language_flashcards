import { apiRequest } from './http';
import type { Module } from './types';

/** Свои модули и публичные модули других студентов (свежие сверху). */
export function fetchModules(): Promise<Module[]> {
  return apiRequest<Module[]>('/modules');
}
