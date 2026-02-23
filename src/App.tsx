import React, { useState, useEffect, useRef } from 'react';
import { 
  Book, 
  Users, 
  Globe, 
  MessageSquare, 
  Plus, 
  Download, 
  Trash2, 
  ChevronRight, 
  Sparkles,
  Send,
  FileText,
  Settings,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Project, Character, State, Chapter, ViewType } from './types';
import { loadProjects, saveProjects, createNewProject } from './store';
import { botChat, generateNames } from './services/gemini';
import ReactMarkdown from 'react-markdown';
import { jsPDF } from 'jspdf';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [view, setView] = useState<ViewType>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [botMessages, setBotMessages] = useState<{role: 'user' | 'bot', text: string, urls?: string[]}[]>([]);
  const [botInput, setBotInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Load projects on mount
  useEffect(() => {
    const loaded = loadProjects();
    setProjects(loaded);
    if (loaded.length > 0) {
      setActiveProjectId(loaded[0].id);
    }
  }, []);

  // Save projects on change
  useEffect(() => {
    if (projects.length > 0) {
      saveProjects(projects);
    }
  }, [projects]);

  const activeProject = projects.find(p => p.id === activeProjectId);

  const handleCreateProject = () => {
    const name = prompt("Project Name:");
    if (name) {
      const newProj = createNewProject(name);
      setProjects([...projects, newProj]);
      setActiveProjectId(newProj.id);
    }
  };

  const updateActiveProject = (updated: Project) => {
    setProjects(projects.map(p => p.id === updated.id ? updated : p));
  };

  const handleBotSend = async () => {
    if (!botInput.trim() || isGenerating) return;
    
    const userMsg = botInput;
    setBotInput('');
    setBotMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsGenerating(true);

    try {
      const response = await botChat(userMsg);
      setBotMessages(prev => [...prev, { 
        role: 'bot', 
        text: response.text || "I'm sorry, I couldn't process that.",
        urls: response.urls
      }]);
    } catch (error) {
      setBotMessages(prev => [...prev, { role: 'bot', text: "Error connecting to the forge. Please try again." }]);
    } finally {
      setIsGenerating(false);
    }
  };

  const exportToPDF = () => {
    if (!activeProject) return;
    const doc = new jsPDF();
    let y = 20;

    doc.setFontSize(22);
    doc.text(activeProject.name, 20, y);
    y += 20;

    doc.setFontSize(16);
    doc.text("World Lore", 20, y);
    y += 10;
    doc.setFontSize(12);
    const splitLore = doc.splitTextToSize(activeProject.worldLore || "No lore defined yet.", 170);
    doc.text(splitLore, 20, y);
    y += splitLore.length * 7 + 10;

    if (y > 250) { doc.addPage(); y = 20; }

    doc.setFontSize(16);
    doc.text("Characters", 20, y);
    y += 10;
    activeProject.characters.forEach(c => {
      if (y > 250) { doc.addPage(); y = 20; }
      doc.setFontSize(14);
      doc.text(c.name, 20, y);
      y += 7;
      doc.setFontSize(10);
      const desc = doc.splitTextToSize(c.description, 170);
      doc.text(desc, 20, y);
      y += desc.length * 5 + 10;
    });

    doc.save(`${activeProject.name}.pdf`);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-forge-black">
      {/* Server Sidebar (Projects) */}
      <div className="w-[72px] flex flex-col items-center py-3 gap-2 bg-forge-black border-r border-white/5">
        <div 
          className="w-12 h-12 bg-forge-crimson rounded-[24px] hover:rounded-[16px] transition-all flex items-center justify-center cursor-pointer group relative"
          onClick={() => setView('dashboard')}
        >
          <Sparkles className="text-white" size={24} />
          <div className="absolute left-16 bg-black text-white px-2 py-1 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50">
            Dashboard
          </div>
        </div>
        
        <div className="w-8 h-[2px] bg-white/10 my-1" />
        
        {projects.map(p => (
          <div 
            key={p.id}
            onClick={() => setActiveProjectId(p.id)}
            className={cn(
              "w-12 h-12 rounded-[24px] hover:rounded-[16px] transition-all flex items-center justify-center cursor-pointer group relative overflow-hidden",
              activeProjectId === p.id ? "bg-forge-crimson rounded-[16px]" : "bg-forge-dark hover:bg-forge-crimson"
            )}
          >
            <span className="text-sm font-bold uppercase">{p.name.substring(0, 2)}</span>
            <div className="absolute left-16 bg-black text-white px-2 py-1 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50">
              {p.name}
            </div>
          </div>
        ))}

        <button 
          onClick={handleCreateProject}
          className="w-12 h-12 bg-forge-dark hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-[24px] hover:rounded-[16px] transition-all flex items-center justify-center cursor-pointer group relative"
        >
          <Plus size={24} />
        </button>
      </div>

      {/* Channel Sidebar (Features) */}
      <AnimatePresence mode="wait">
        {activeProject && (
          <motion.div 
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 240, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="bg-forge-darker flex flex-col overflow-hidden"
          >
            <div className="h-12 px-4 flex items-center border-b border-black/20 shadow-sm">
              <h2 className="font-bold truncate">{activeProject.name}</h2>
            </div>
            
            <div className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
              <ChannelItem 
                icon={<MessageSquare size={20} />} 
                label="Forge Bot" 
                active={view === 'bot'} 
                onClick={() => setView('bot')} 
              />
              <div className="pt-4 pb-2 px-2 text-[11px] font-bold text-forge-gray uppercase tracking-wider">World Building</div>
              <ChannelItem 
                icon={<Globe size={20} />} 
                label="World Lore" 
                active={view === 'dashboard'} 
                onClick={() => setView('dashboard')} 
              />
              <ChannelItem 
                icon={<Users size={20} />} 
                label="Characters" 
                active={view === 'characters'} 
                onClick={() => setView('characters')} 
              />
              <ChannelItem 
                icon={<Book size={20} />} 
                label="States & Cultures" 
                active={view === 'states'} 
                onClick={() => setView('states')} 
              />
              <div className="pt-4 pb-2 px-2 text-[11px] font-bold text-forge-gray uppercase tracking-wider">Drafting</div>
              <ChannelItem 
                icon={<FileText size={20} />} 
                label="Chapters" 
                active={view === 'chapters'} 
                onClick={() => setView('chapters')} 
              />
            </div>

            <div className="p-4 bg-black/10 flex items-center gap-3 mt-auto">
              <div className="w-8 h-8 rounded-full bg-forge-crimson flex items-center justify-center text-xs font-bold">
                W
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold truncate">Writer</div>
                <div className="text-[10px] text-forge-gray">No Login Required</div>
              </div>
              <Settings size={16} className="text-forge-gray cursor-pointer hover:text-white" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-forge-dark">
        {/* Header */}
        <div className="h-12 px-4 flex items-center justify-between border-b border-black/20 shadow-sm shrink-0">
          <div className="flex items-center gap-2 text-forge-gray">
            <span className="text-xl font-light">#</span>
            <span className="font-bold text-white capitalize">{view.replace('-', ' ')}</span>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={exportToPDF}
              className="flex items-center gap-2 text-sm text-forge-gray hover:text-white transition-colors"
            >
              <Download size={18} />
              <span>Export PDF</span>
            </button>
            <div className="relative">
              <Search size={18} className="absolute left-2 top-1/2 -translate-y-1/2 text-forge-gray" />
              <input 
                type="text" 
                placeholder="Search" 
                className="bg-forge-black rounded px-2 py-1 pl-8 text-sm w-40 focus:w-64 transition-all outline-none"
              />
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            {activeProject ? (
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="max-w-4xl mx-auto h-full"
              >
                {view === 'bot' && (
                  <BotView 
                    messages={botMessages} 
                    input={botInput} 
                    setInput={setBotInput} 
                    onSend={handleBotSend} 
                    isGenerating={isGenerating}
                  />
                )}
                {view === 'dashboard' && (
                  <WorldLoreView 
                    project={activeProject} 
                    onUpdate={updateActiveProject} 
                  />
                )}
                {view === 'characters' && (
                  <CharactersView 
                    project={activeProject} 
                    onUpdate={updateActiveProject} 
                  />
                )}
                {view === 'states' && (
                  <StatesView 
                    project={activeProject} 
                    onUpdate={updateActiveProject} 
                  />
                )}
                {view === 'chapters' && (
                  <ChaptersView 
                    project={activeProject} 
                    onUpdate={updateActiveProject} 
                  />
                )}
              </motion.div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-forge-gray space-y-4">
                <Sparkles size={64} className="opacity-20" />
                <h2 className="text-2xl font-bold">Welcome to MythosForge</h2>
                <p>Select or create a project to begin your journey.</p>
                <button 
                  onClick={handleCreateProject}
                  className="bg-forge-crimson text-white px-6 py-2 rounded font-bold hover:bg-red-700 transition-colors"
                >
                  Create New Project
                </button>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function ChannelItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-2 py-1.5 rounded cursor-pointer group transition-colors",
        active ? "bg-white/10 text-white" : "text-forge-gray hover:bg-white/5 hover:text-white"
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="font-medium truncate">{label}</span>
    </div>
  );
}

function BotView({ messages, input, setInput, onSend, isGenerating }: any) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 space-y-6 overflow-y-auto pb-4 pr-2">
        <div className="flex gap-4 p-4 bg-white/5 rounded-lg border border-white/5">
          <div className="w-10 h-10 rounded-full bg-forge-crimson flex items-center justify-center shrink-0">
            <Sparkles size={20} />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-emerald-400">ForgeBot</span>
              <span className="bg-forge-crimson text-[10px] px-1 rounded uppercase font-bold">Bot</span>
              <span className="text-xs text-forge-gray">System</span>
            </div>
            <div className="text-forge-gray">
              Welcome to the Forge! I can help you generate names, design characters, or brainstorm lore. 
              Try asking: "Generate 5 names for a desert-dwelling warrior culture" or "Help me design a villain who controls shadows."
            </div>
          </div>
        </div>

        {messages.map((m: any, i: number) => (
          <div key={i} className="flex gap-4 group">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
              m.role === 'user' ? "bg-indigo-500" : "bg-forge-crimson"
            )}>
              {m.role === 'user' ? <Users size={20} /> : <Sparkles size={20} />}
            </div>
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2">
                <span className={cn("font-bold", m.role === 'user' ? "text-white" : "text-emerald-400")}>
                  {m.role === 'user' ? "Writer" : "ForgeBot"}
                </span>
                {m.role === 'bot' && <span className="bg-forge-crimson text-[10px] px-1 rounded uppercase font-bold">Bot</span>}
                <span className="text-xs text-forge-gray">Today at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="text-forge-gray markdown-body">
                <ReactMarkdown>{m.text}</ReactMarkdown>
                {m.urls && m.urls.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/5 space-y-2">
                    <div className="text-[10px] font-bold text-forge-gray uppercase">Sources</div>
                    <div className="flex flex-wrap gap-2">
                      {m.urls.map((url: string, idx: number) => (
                        <a 
                          key={idx} 
                          href={url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-forge-crimson hover:underline truncate max-w-[200px]"
                        >
                          {new URL(url).hostname}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {isGenerating && (
          <div className="flex gap-4 animate-pulse">
            <div className="w-10 h-10 rounded-full bg-forge-crimson flex items-center justify-center shrink-0">
              <Sparkles size={20} />
            </div>
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-white/10 rounded w-24" />
              <div className="h-4 bg-white/10 rounded w-full" />
              <div className="h-4 bg-white/10 rounded w-2/3" />
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 shrink-0">
        <div className="bg-forge-darker rounded-lg p-2 flex items-center gap-2 border border-white/5">
          <Plus className="text-forge-gray hover:text-white cursor-pointer" />
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSend()}
            placeholder="Message #ForgeBot" 
            className="flex-1 bg-transparent outline-none py-2 px-2"
          />
          <button 
            onClick={onSend}
            disabled={isGenerating}
            className="p-2 text-forge-gray hover:text-white transition-colors"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}

function WorldLoreView({ project, onUpdate }: { project: Project, onUpdate: (p: Project) => void }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-serif">World Lore</h1>
      </div>
      <div className="bg-forge-darker rounded-lg p-6 border border-white/5">
        <textarea 
          value={project.worldLore}
          onChange={(e) => onUpdate({ ...project, worldLore: e.target.value })}
          placeholder="Describe your world's history, geography, and magic systems..."
          className="w-full h-[60vh] bg-transparent outline-none resize-none font-sans text-forge-gray leading-relaxed"
        />
      </div>
    </div>
  );
}

function CharactersView({ project, onUpdate }: { project: Project, onUpdate: (p: Project) => void }) {
  const [isNaming, setIsNaming] = useState(false);
  const [namingContext, setNamingContext] = useState('');
  const [suggestedNames, setSuggestedNames] = useState<{name: string, reason: string}[]>([]);

  const addCharacter = () => {
    const newChar: Character = {
      id: crypto.randomUUID(),
      name: 'New Character',
      description: '',
      traits: [],
      lore: ''
    };
    onUpdate({ ...project, characters: [...project.characters, newChar] });
  };

  const updateCharacter = (id: string, updates: Partial<Character>) => {
    onUpdate({
      ...project,
      characters: project.characters.map(c => c.id === id ? { ...c, ...updates } : c)
    });
  };

  const removeCharacter = (id: string) => {
    onUpdate({
      ...project,
      characters: project.characters.filter(c => c.id !== id)
    });
  };

  const handleGenerateNames = async () => {
    if (!namingContext.trim()) return;
    setIsNaming(true);
    try {
      const names = await generateNames(namingContext, 'character');
      setSuggestedNames(names);
    } catch (e) {
      alert("Failed to generate names.");
    } finally {
      setIsNaming(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-serif">Characters</h1>
        <button 
          onClick={addCharacter}
          className="bg-forge-crimson text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-red-700 transition-colors"
        >
          <Plus size={18} />
          <span>Add Character</span>
        </button>
      </div>

      {/* Name Generator Tool */}
      <div className="bg-forge-darker p-6 rounded-lg border border-white/5 space-y-4">
        <div className="flex items-center gap-2 text-emerald-400 font-bold">
          <Sparkles size={18} />
          <span>AI Name Generator</span>
        </div>
        <div className="flex gap-2">
          <input 
            type="text" 
            value={namingContext}
            onChange={(e) => setNamingContext(e.target.value)}
            placeholder="Describe culture/history (e.g., Viking-inspired seafaring tribe)"
            className="flex-1 bg-forge-black rounded px-4 py-2 outline-none border border-white/5 focus:border-forge-crimson transition-all"
          />
          <button 
            onClick={handleGenerateNames}
            disabled={isNaming}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {isNaming ? "Generating..." : "Generate"}
          </button>
        </div>
        {suggestedNames.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {suggestedNames.map((s, i) => (
              <div key={i} className="p-3 bg-forge-black rounded border border-white/5 hover:border-emerald-500/50 transition-all group relative">
                <div className="font-bold text-white">{s.name}</div>
                <div className="text-xs text-forge-gray">{s.reason}</div>
                <button 
                  onClick={() => {
                    const newChar: Character = {
                      id: crypto.randomUUID(),
                      name: s.name,
                      description: s.reason,
                      traits: [],
                      lore: ''
                    };
                    onUpdate({ ...project, characters: [...project.characters, newChar] });
                    setSuggestedNames([]);
                    setNamingContext('');
                  }}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-emerald-500 text-white p-1 rounded transition-opacity"
                >
                  <Plus size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {project.characters.map(c => (
          <div key={c.id} className="bg-forge-darker p-6 rounded-lg border border-white/5 space-y-4 group">
            <div className="flex items-center justify-between">
              <input 
                type="text" 
                value={c.name}
                onChange={(e) => updateCharacter(c.id, { name: e.target.value })}
                className="bg-transparent text-xl font-bold outline-none border-b border-transparent focus:border-white/20 pb-1"
              />
              <button 
                onClick={() => removeCharacter(c.id)}
                className="text-forge-gray hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 size={18} />
              </button>
            </div>
            <textarea 
              value={c.description}
              onChange={(e) => updateCharacter(c.id, { description: e.target.value })}
              placeholder="Character description, appearance, and role..."
              className="w-full bg-transparent outline-none resize-none text-forge-gray h-24"
            />
            <div className="pt-4 border-t border-white/5">
              <div className="text-xs font-bold text-forge-gray uppercase mb-2">Lore & Backstory</div>
              <textarea 
                value={c.lore}
                onChange={(e) => updateCharacter(c.id, { lore: e.target.value })}
                className="w-full bg-transparent outline-none resize-none text-forge-gray h-32"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatesView({ project, onUpdate }: { project: Project, onUpdate: (p: Project) => void }) {
  const [isNaming, setIsNaming] = useState(false);
  const [namingContext, setNamingContext] = useState('');
  const [suggestedNames, setSuggestedNames] = useState<{name: string, reason: string}[]>([]);

  const addState = () => {
    const newState: State = {
      id: crypto.randomUUID(),
      name: 'New State',
      culture: '',
      history: '',
      government: ''
    };
    onUpdate({ ...project, states: [...project.states, newState] });
  };

  const updateState = (id: string, updates: Partial<State>) => {
    onUpdate({
      ...project,
      states: project.states.map(s => s.id === id ? { ...s, ...updates } : s)
    });
  };

  const removeState = (id: string) => {
    onUpdate({
      ...project,
      states: project.states.filter(s => s.id !== id)
    });
  };

  const handleGenerateNames = async () => {
    if (!namingContext.trim()) return;
    setIsNaming(true);
    try {
      const names = await generateNames(namingContext, 'state');
      setSuggestedNames(names);
    } catch (e) {
      alert("Failed to generate names.");
    } finally {
      setIsNaming(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-serif">States & Cultures</h1>
        <button 
          onClick={addState}
          className="bg-forge-crimson text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-red-700 transition-colors"
        >
          <Plus size={18} />
          <span>Add State</span>
        </button>
      </div>

      {/* Name Generator Tool */}
      <div className="bg-forge-darker p-6 rounded-lg border border-white/5 space-y-4">
        <div className="flex items-center gap-2 text-emerald-400 font-bold">
          <Sparkles size={18} />
          <span>AI State Name Generator</span>
        </div>
        <div className="flex gap-2">
          <input 
            type="text" 
            value={namingContext}
            onChange={(e) => setNamingContext(e.target.value)}
            placeholder="Describe culture/history (e.g., Ancient desert empire with focus on astronomy)"
            className="flex-1 bg-forge-black rounded px-4 py-2 outline-none border border-white/5 focus:border-forge-crimson transition-all"
          />
          <button 
            onClick={handleGenerateNames}
            disabled={isNaming}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {isNaming ? "Generating..." : "Generate"}
          </button>
        </div>
        {suggestedNames.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {suggestedNames.map((s, i) => (
              <div key={i} className="p-3 bg-forge-black rounded border border-white/5 hover:border-emerald-500/50 transition-all group relative">
                <div className="font-bold text-white">{s.name}</div>
                <div className="text-xs text-forge-gray">{s.reason}</div>
                <button 
                  onClick={() => {
                    const newState: State = {
                      id: crypto.randomUUID(),
                      name: s.name,
                      culture: s.reason,
                      history: '',
                      government: ''
                    };
                    onUpdate({ ...project, states: [...project.states, newState] });
                    setSuggestedNames([]);
                    setNamingContext('');
                  }}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-emerald-500 text-white p-1 rounded transition-opacity"
                >
                  <Plus size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {project.states.map(s => (
          <div key={s.id} className="bg-forge-darker p-6 rounded-lg border border-white/5 space-y-6 group">
            <div className="flex items-center justify-between">
              <input 
                type="text" 
                value={s.name}
                onChange={(e) => updateState(s.id, { name: e.target.value })}
                className="bg-transparent text-xl font-bold outline-none border-b border-transparent focus:border-white/20 pb-1"
              />
              <button 
                onClick={() => removeState(s.id)}
                className="text-forge-gray hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 size={18} />
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="text-xs font-bold text-forge-gray uppercase">Culture & People</div>
                <textarea 
                  value={s.culture}
                  onChange={(e) => updateState(s.id, { culture: e.target.value })}
                  className="w-full bg-transparent outline-none resize-none text-forge-gray h-32 border border-white/5 p-2 rounded focus:border-white/20"
                />
              </div>
              <div className="space-y-2">
                <div className="text-xs font-bold text-forge-gray uppercase">Government & Power</div>
                <textarea 
                  value={s.government}
                  onChange={(e) => updateState(s.id, { government: e.target.value })}
                  className="w-full bg-transparent outline-none resize-none text-forge-gray h-32 border border-white/5 p-2 rounded focus:border-white/20"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-forge-gray uppercase">Historical Background</div>
              <textarea 
                value={s.history}
                onChange={(e) => updateState(s.id, { history: e.target.value })}
                className="w-full bg-transparent outline-none resize-none text-forge-gray h-32 border border-white/5 p-2 rounded focus:border-white/20"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChaptersView({ project, onUpdate }: { project: Project, onUpdate: (p: Project) => void }) {
  const [activeChapterId, setActiveChapterId] = useState<string | null>(project.chapters[0]?.id || null);

  const addChapter = () => {
    const newChapter: Chapter = {
      id: crypto.randomUUID(),
      title: `Chapter ${project.chapters.length + 1}`,
      content: '',
      summary: ''
    };
    onUpdate({ ...project, chapters: [...project.chapters, newChapter] });
    setActiveChapterId(newChapter.id);
  };

  const updateChapter = (id: string, updates: Partial<Chapter>) => {
    onUpdate({
      ...project,
      chapters: project.chapters.map(c => c.id === id ? { ...c, ...updates } : c)
    });
  };

  const activeChapter = project.chapters.find(c => c.id === activeChapterId);

  return (
    <div className="flex h-full gap-6">
      {/* Chapter List */}
      <div className="w-64 shrink-0 space-y-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-forge-gray uppercase text-xs tracking-widest">Chapters</h2>
          <button onClick={addChapter} className="text-forge-gray hover:text-white"><Plus size={16} /></button>
        </div>
        {project.chapters.map(c => (
          <div 
            key={c.id}
            onClick={() => setActiveChapterId(c.id)}
            className={cn(
              "px-3 py-2 rounded cursor-pointer text-sm transition-colors flex items-center justify-between group",
              activeChapterId === c.id ? "bg-white/10 text-white" : "text-forge-gray hover:bg-white/5 hover:text-white"
            )}
          >
            <span className="truncate">{c.title}</span>
            <ChevronRight size={14} className={cn("transition-transform", activeChapterId === c.id ? "rotate-90" : "")} />
          </div>
        ))}
      </div>

      {/* Chapter Editor */}
      <div className="flex-1 min-w-0">
        {activeChapter ? (
          <div className="h-full flex flex-col space-y-4">
            <input 
              type="text" 
              value={activeChapter.title}
              onChange={(e) => updateChapter(activeChapter.id, { title: e.target.value })}
              className="bg-transparent text-3xl font-bold outline-none border-b border-transparent focus:border-white/20 pb-2 font-serif"
            />
            <div className="flex-1 bg-forge-darker rounded-lg p-6 border border-white/5">
              <textarea 
                value={activeChapter.content}
                onChange={(e) => updateChapter(activeChapter.id, { content: e.target.value })}
                placeholder="Start writing your masterpiece..."
                className="w-full h-full bg-transparent outline-none resize-none text-forge-gray leading-relaxed font-sans"
              />
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-forge-gray opacity-50">
            <FileText size={48} />
            <p className="mt-2">Select a chapter to start writing</p>
          </div>
        )}
      </div>
    </div>
  );
}
