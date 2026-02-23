import { Project, Character, State, Chapter } from './types';

const STORAGE_KEY = 'mythos_forge_projects';

export const saveProjects = (projects: Project[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
};

export const loadProjects = (): Project[] => {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch (e) {
    console.error("Failed to parse projects", e);
    return [];
  }
};

export const createNewProject = (name: string): Project => ({
  id: crypto.randomUUID(),
  name,
  characters: [],
  states: [],
  chapters: [],
  worldLore: ''
});
