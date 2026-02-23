export interface Character {
  id: string;
  name: string;
  description: string;
  traits: string[];
  lore: string;
}

export interface State {
  id: string;
  name: string;
  culture: string;
  history: string;
  government: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  summary: string;
}

export interface Project {
  id: string;
  name: string;
  characters: Character[];
  states: State[];
  chapters: Chapter[];
  worldLore: string;
}

export type ViewType = 'dashboard' | 'characters' | 'states' | 'chapters' | 'bot';
