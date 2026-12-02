import { apiRequest } from './http';
import type { Module } from './types';

/** Модули текущего студента (свежие сверху); чужие не возвращаются. */
export function fetchModules(): Promise<Module[]> {
  return apiRequest<Module[]>('/modules');
}
