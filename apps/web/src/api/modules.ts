import { apiRequest } from './http';
import type { CreateModuleRequest, Module, UpdateModuleRequest } from './types';

/** Свои модули и публичные модули других студентов (свежие сверху). */
export function fetchModules(): Promise<Module[]> {
  return apiRequest<Module[]>('/modules');
}

export function fetchModule(moduleId: string): Promise<Module> {
  return apiRequest<Module>(`/modules/${moduleId}`);
}

export function createModule(input: CreateModuleRequest): Promise<Module> {
  return apiRequest<Module>('/modules', { method: 'POST', body: input });
}

export function updateModule(moduleId: string, input: UpdateModuleRequest): Promise<Module> {
  return apiRequest<Module>(`/modules/${moduleId}`, { method: 'PATCH', body: input });
}

export function deleteModule(moduleId: string): Promise<void> {
  return apiRequest<void>(`/modules/${moduleId}`, { method: 'DELETE' });
}
