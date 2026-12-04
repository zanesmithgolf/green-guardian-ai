import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  X,
  Calendar,
  Thermometer,
  Droplets,
  Wind,
  TrendingUp,
  Lightbulb,
  Clock,
  Tag,
  AlertCircle,
  CheckCircle2,
  Filter,
  Sparkles
} from 'lucide-react';

interface WeatherSnapshot {
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
}

interface Note {
  id: string;
  timestamp: number;
  title: string;
  content: string;
  tags: string[];
  weatherSnapshot: WeatherSnapshot;
  moistureLevel: number;
  greenSpeed: number;
  category: 'observation' | 'action' | 'issue' | 'success';
}

interface SmartNotesProps {
  currentWeather: WeatherSnapshot;
  currentMoisture: number;
  currentGreenSpeed: number;
}

const CATEGORIES = [
  { id: 'observation', label: 'Observation', icon: BookOpen, color: 'blue' },
  { id: 'action', label: 'Action Taken', icon: CheckCircle2, color: 'green' },
  { id: 'issue', label: 'Issue', icon: AlertCircle, color: 'red' },
  { id: 'success', label: 'Success', icon: Sparkles, color: 'purple' },
] as const;

const COMMON_TAGS = [
  'Aeration', 'Mowing', 'Disease', 'Irrigation', 'Fertilization', 
  'Spraying', 'Rolling', 'Frost', 'Heat Stress', 'Recovery'
];

export const SmartNotes: React.FC<SmartNotesProps> = ({ 
  currentWeather, 
  currentMoisture, 
  currentGreenSpeed 
}) => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNote, setNewNote] = useState({
    title: '',
    content: '',
    tags: [] as string[],
    category: 'observation' as Note['category']
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Load notes from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('green-guardian-notes');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setNotes(parsed);
      } catch (e) {
        console.error('Error loading notes:', e);
      }
    }
  }, []);

  // Save notes to localStorage
  const saveNotes = (updatedNotes: Note[]) => {
    localStorage.setItem('green-guardian-notes', JSON.stringify(updatedNotes));
    setNotes(updatedNotes);
  };

  // Calculate similarity between two weather conditions (0-100)
  const calculateSimilarity = (weather1: WeatherSnapshot, weather2: WeatherSnapshot, moisture1: number, moisture2: number): number => {
    const tempDiff = Math.abs(weather1.temperature - weather2.temperature);
    const humidityDiff = Math.abs(weather1.humidity - weather2.humidity);
    const moistureDiff = Math.abs(moisture1 - moisture2);
    const windDiff = Math.abs(weather1.windSpeed - weather2.windSpeed);

    // Weighted similarity calculation
    const tempScore = Math.max(0, 100 - (tempDiff * 2)); // 2% penalty per degree
    const humidityScore = Math.max(0, 100 - (humidityDiff * 1.5)); // 1.5% penalty per humidity %
    const moistureScore = Math.max(0, 100 - (moistureDiff * 2)); // 2% penalty per moisture %
    const windScore = Math.max(0, 100 - (windDiff * 3)); // 3% penalty per mph

    return (tempScore * 0.3 + humidityScore * 0.25 + moistureScore * 0.3 + windScore * 0.15);
  };

  // Find similar historical notes
  const similarNotes = useMemo(() => {
    return notes
      .map(note => ({
        ...note,
        similarity: calculateSimilarity(
          currentWeather,
          note.weatherSnapshot,
          currentMoisture,
          note.moistureLevel
        )
      }))
      .filter(note => note.similarity >= 70) // Only show notes with 70%+ similarity
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 5); // Top 5 most similar
  }, [notes, currentWeather, currentMoisture]);

  // Pattern insights from history
  const insights = useMemo(() => {
    const patterns: { text: string; count: number; type: 'success' | 'warning' | 'info' }[] = [];

    // Analyze temperature-related patterns
    const hotWeatherNotes = notes.filter(n => n.weatherSnapshot.temperature > 85);
    if (hotWeatherNotes.length >= 3 && currentWeather.temperature > 85) {
      const successfulActions = hotWeatherNotes.filter(n => n.category === 'success' || n.category === 'action');
      if (successfulActions.length > 0) {
        patterns.push({
          text: `In ${hotWeatherNotes.length} past hot weather events, you successfully managed heat stress ${successfulActions.length} times`,
          count: successfulActions.length,
          type: 'success'
        });
      }
    }

    // Analyze moisture patterns
    const highMoistureNotes = notes.filter(n => n.moistureLevel > 28);
    if (highMoistureNotes.length >= 2 && currentMoisture > 28) {
      patterns.push({
        text: `High moisture previously led to ${highMoistureNotes.filter(n => n.category === 'issue').length} issues. Consider preventive action.`,
        count: highMoistureNotes.length,
        type: 'warning'
      });
    }

    // Analyze humidity patterns
    const highHumidityNotes = notes.filter(n => n.weatherSnapshot.humidity > 75);
    if (highHumidityNotes.length >= 3 && currentWeather.humidity > 75) {
      const diseaseNotes = highHumidityNotes.filter(n => 
        n.content.toLowerCase().includes('disease') || 
        n.content.toLowerCase().includes('fungus') ||
        n.tags.some(t => t.toLowerCase().includes('disease'))
      );
      if (diseaseNotes.length > 0) {
        patterns.push({
          text: `${diseaseNotes.length} previous high humidity events resulted in disease pressure`,
          count: diseaseNotes.length,
          type: 'warning'
        });
      }
    }

    // Analyze successful patterns
    const recentSuccesses = notes.filter(n => 
      n.category === 'success' && 
      Date.now() - n.timestamp < 30 * 24 * 60 * 60 * 1000 // Last 30 days
    );
    if (recentSuccesses.length >= 3) {
      patterns.push({
        text: `${recentSuccesses.length} successful interventions recorded in the last 30 days`,
        count: recentSuccesses.length,
        type: 'success'
      });
    }

    return patterns;
  }, [notes, currentWeather, currentMoisture]);

  const handleAddNote = () => {
    if (!newNote.title.trim() || !newNote.content.trim()) {
      return;
    }

    const note: Note = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      title: newNote.title,
      content: newNote.content,
      tags: newNote.tags,
      category: newNote.category,
      weatherSnapshot: currentWeather,
      moistureLevel: currentMoisture,
      greenSpeed: currentGreenSpeed
    };

    saveNotes([note, ...notes]);
    setNewNote({ title: '', content: '', tags: [], category: 'observation' });
    setIsAddingNote(false);
  };

  const handleDeleteNote = (id: string) => {
    saveNotes(notes.filter(n => n.id !== id));
  };

  const toggleTag = (tag: string) => {
    setNewNote(prev => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag]
    }));
  };

  const filteredNotes = notes.filter(note => {
    const matchesSearch = searchQuery === '' || 
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = filterCategory === 'all' || note.category === filterCategory;
    
    return matchesSearch && matchesCategory;
  });

  const getCategoryColor = (category: string) => {
    const cat = CATEGORIES.find(c => c.id === category);
    return cat?.color || 'slate';
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            <BookOpen className="w-7 h-7 text-[#228B22]" />
            Course Notes & Learning
          </h3>
          <p className="text-sm text-slate-500 mt-1">Track observations and learn from historical conditions</p>
        </div>
        <button
          onClick={() => setIsAddingNote(true)}
          className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-[#228B22]/20"
        >
          <Plus className="w-5 h-5" />
          Add Note
        </button>
      </div>

      {/* AI Insights from History */}
      {insights.length > 0 && (
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl p-6 border border-purple-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center">
              <Lightbulb className="w-6 h-6 text-white" />
            </div>
            <div>
              <h4 className="font-bold text-purple-900">Learning Insights</h4>
              <p className="text-xs text-purple-700">Patterns detected from your historical notes</p>
            </div>
          </div>
          <div className="space-y-2">
            {insights.map((insight, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 p-3 rounded-lg ${
                  insight.type === 'success' ? 'bg-emerald-100/50' :
                  insight.type === 'warning' ? 'bg-amber-100/50' :
                  'bg-blue-100/50'
                }`}
              >
                <TrendingUp className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                  insight.type === 'success' ? 'text-emerald-600' :
                  insight.type === 'warning' ? 'text-amber-600' :
                  'text-blue-600'
                }`} />
                <p className="text-sm text-slate-700">{insight.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Similar Historical Conditions */}
      {similarNotes.length > 0 && (
        <div className="bg-blue-50 rounded-2xl p-6 border border-blue-200">
          <div className="flex items-center gap-3 mb-4">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <h4 className="font-bold text-blue-900">Similar Past Conditions</h4>
          </div>
          <div className="space-y-3">
            {similarNotes.map(note => (
              <div key={note.id} className="bg-white rounded-xl p-4 border border-blue-100">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h5 className="font-bold text-slate-800 text-sm mb-1">{note.title}</h5>
                    <p className="text-xs text-slate-600 line-clamp-2">{note.content}</p>
                  </div>
                  <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded-full ml-3">
                    {Math.round(note.similarity)}% match
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500 mt-3">
                  <span className="flex items-center gap-1">
                    <Thermometer className="w-3 h-3" />
                    {note.weatherSnapshot.temperature}°F
                  </span>
                  <span className="flex items-center gap-1">
                    <Droplets className="w-3 h-3" />
                    {note.moistureLevel}%
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(note.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search notes by title, content, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl pl-12 pr-4 py-3 text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] outline-none transition-all"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setFilterCategory('all')}
            className={`px-4 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
              filterCategory === 'all'
                ? 'bg-[#228B22] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Notes
          </button>
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setFilterCategory(cat.id)}
              className={`px-4 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
                filterCategory === cat.id
                  ? `bg-${cat.color}-500 text-white`
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <cat.icon className="w-4 h-4" />
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notes List */}
      <div className="space-y-4">
        {filteredNotes.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
            <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              {notes.length === 0 ? 'No notes yet' : 'No matching notes'}
            </h3>
            <p className="text-slate-500">
              {notes.length === 0 
                ? 'Start documenting your observations to build a knowledge base'
                : 'Try adjusting your search or filter criteria'}
            </p>
          </div>
        ) : (
          filteredNotes.map(note => (
            <div key={note.id} className="bg-white rounded-2xl p-6 border border-slate-200 hover:border-slate-300 transition-all">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h4 className="text-lg font-bold text-slate-800">{note.title}</h4>
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                      note.category === 'success' ? 'bg-emerald-100 text-emerald-700' :
                      note.category === 'issue' ? 'bg-red-100 text-red-700' :
                      note.category === 'action' ? 'bg-blue-100 text-blue-700' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {CATEGORIES.find(c => c.id === note.category)?.label}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{note.content}</p>
                </div>
                <button
                  onClick={() => handleDeleteNote(note.id)}
                  className="text-slate-400 hover:text-red-500 p-2 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tags */}
              {note.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {note.tags.map(tag => (
                    <span key={tag} className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Conditions Snapshot */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Conditions When Recorded</p>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Temp</p>
                      <p className="text-sm font-bold text-slate-800">{note.weatherSnapshot.temperature}°F</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Humidity</p>
                      <p className="text-sm font-bold text-slate-800">{note.weatherSnapshot.humidity}%</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Wind</p>
                      <p className="text-sm font-bold text-slate-800">{note.weatherSnapshot.windSpeed} mph</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Moisture</p>
                      <p className="text-sm font-bold text-slate-800">{Math.round(note.moistureLevel)}%</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Date</p>
                      <p className="text-sm font-bold text-slate-800">{formatDate(note.timestamp)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Note Modal */}
      {isAddingNote && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-xl font-bold text-slate-800">Add New Note</h3>
              <button
                onClick={() => {
                  setIsAddingNote(false);
                  setNewNote({ title: '', content: '', tags: [], category: 'observation' });
                }}
                className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Current Conditions Display */}
              <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-200">
                <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-3">Current Conditions (will be saved)</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-900">{currentWeather.temperature}°F</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-900">{currentWeather.humidity}% RH</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-900">{currentWeather.windSpeed} mph</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-900">{Math.round(currentMoisture)}% soil</span>
                  </div>
                </div>
              </div>

              {/* Category Selection */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-3">Note Category</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setNewNote(prev => ({ ...prev, category: cat.id }))}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        newNote.category === cat.id
                          ? `border-${cat.color}-500 bg-${cat.color}-50`
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <cat.icon className={`w-6 h-6 mx-auto mb-2 ${
                        newNote.category === cat.id ? `text-${cat.color}-600` : 'text-slate-400'
                      }`} />
                      <p className={`text-sm font-bold ${
                        newNote.category === cat.id ? `text-${cat.color}-900` : 'text-slate-600'
                      }`}>
                        {cat.label}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Title</label>
                <input
                  type="text"
                  value={newNote.title}
                  onChange={(e) => setNewNote(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Applied fungicide to prevent brown patch"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                />
              </div>

              {/* Content */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Details</label>
                <textarea
                  value={newNote.content}
                  onChange={(e) => setNewNote(prev => ({ ...prev, content: e.target.value }))}
                  placeholder="Describe what you observed, what action you took, or what you learned..."
                  rows={5}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all resize-none"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-3">Tags (select all that apply)</label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_TAGS.map(tag => (
                    <button
                      key={tag}
                      onClick={() => toggleTag(tag)}
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                        newNote.tags.includes(tag)
                          ? 'bg-[#228B22] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 flex gap-3 sticky bottom-0 bg-white">
              <button
                onClick={() => {
                  setIsAddingNote(false);
                  setNewNote({ title: '', content: '', tags: [], category: 'observation' });
                }}
                className="flex-1 px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddNote}
                disabled={!newNote.title.trim() || !newNote.content.trim()}
                className="flex-1 px-6 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
