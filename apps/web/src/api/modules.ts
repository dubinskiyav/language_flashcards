import { apiRequest } from './http';
import type { CreateModuleRequest, Module, UpdateModuleRequest } from './types';

/** Модули текущего студента (свежие сверху); чужие не возвращаются. */
export function fetchModules(): Promise<Module[]> {
  return apiRequest<Module[]>('/modules');
}

export function fetchModule(moduleId: string): Promise<Module> {
  return apiRequest<Module>(`/modules/${moduleId}`);
}

/** Общие модули библиотеки (владелец — служебный студент); только просмотр. */
export function fetchLibraryModules(): Promise<Module[]> {
  return apiRequest<Module[]>('/modules/library');
}

/** Копирует модуль библиотеки текущему студенту вместе с карточками. */
export function copyLibraryModule(moduleId: string): Promise<Module> {
  return apiRequest<Module>(`/modules/library/${moduleId}/copy`, { method: 'POST' });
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
