import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  X,
  Edit2,
  Trash2,
  Mail,
  Phone,
  Briefcase,
  CheckCircle2,
  UserCircle,
  Save,
  Circle
} from 'lucide-react';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  color: string;
  active: boolean;
  specialties: string[];
}

interface TeamManagementProps {
  onClose: () => void;
  onTeamUpdate?: (team: TeamMember[]) => void;
}

const ROLE_OPTIONS = [
  'Superintendent',
  'Assistant Superintendent',
  'Equipment Manager',
  'Spray Technician',
  'Irrigation Technician',
  'Grounds Crew',
  'Mechanic',
  'Intern'
];

const SPECIALTY_OPTIONS = [
  'Mowing',
  'Aerification',
  'Verticutting',
  'Spraying',
  'Irrigation',
  'Equipment Repair',
  'Fertilization',
  'Topdressing',
  'Rolling',
  'Bunker Maintenance'
];

const COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'
];

export const TeamManagement: React.FC<TeamManagementProps> = ({ onClose, onTeamUpdate }) => {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<TeamMember>>({
    name: '',
    role: 'Grounds Crew',
    email: '',
    phone: '',
    color: COLORS[0],
    active: true,
    specialties: []
  });

  // Load team from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('green-guardian-team');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setTeam(parsed);
      } catch (e) {
        console.error('Error loading team:', e);
      }
    }
  }, []);

  const saveTeam = (updatedTeam: TeamMember[]) => {
    localStorage.setItem('green-guardian-team', JSON.stringify(updatedTeam));
    setTeam(updatedTeam);
    onTeamUpdate?.(updatedTeam);
  };

  const handleAddMember = () => {
    if (!formData.name?.trim()) return;

    const newMember: TeamMember = {
      id: Date.now().toString(),
      name: formData.name,
      role: formData.role || 'Grounds Crew',
      email: formData.email || '',
      phone: formData.phone || '',
      color: formData.color || COLORS[team.length % COLORS.length],
      active: true,
      specialties: formData.specialties || []
    };

    saveTeam([...team, newMember]);
    resetForm();
  };

  const handleUpdateMember = () => {
    if (!editingId || !formData.name?.trim()) return;

    const updatedTeam = team.map(member =>
      member.id === editingId
        ? { ...member, ...formData } as TeamMember
        : member
    );

    saveTeam(updatedTeam);
    resetForm();
  };

  const handleDeleteMember = (id: string) => {
    if (confirm('Are you sure you want to remove this team member?')) {
      saveTeam(team.filter(member => member.id !== id));
    }
  };

  const handleEditMember = (member: TeamMember) => {
    setEditingId(member.id);
    setFormData(member);
    setIsAddingMember(true);
  };

  const toggleActive = (id: string) => {
    const updatedTeam = team.map(member =>
      member.id === id ? { ...member, active: !member.active } : member
    );
    saveTeam(updatedTeam);
  };

  const toggleSpecialty = (specialty: string) => {
    setFormData(prev => ({
      ...prev,
      specialties: prev.specialties?.includes(specialty)
        ? prev.specialties.filter(s => s !== specialty)
        : [...(prev.specialties || []), specialty]
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      role: 'Grounds Crew',
      email: '',
      phone: '',
      color: COLORS[team.length % COLORS.length],
      active: true,
      specialties: []
    });
    setIsAddingMember(false);
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#228B22] rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Team Management</h2>
              <p className="text-sm text-slate-500">{team.length} team members</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsAddingMember(true)}
              className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Add Member
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Team List */}
          {!isAddingMember && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {team.length === 0 ? (
                <div className="col-span-2 bg-slate-50 rounded-2xl p-12 text-center">
                  <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-slate-800 mb-2">No Team Members Yet</h3>
                  <p className="text-slate-500 mb-6">Add your first team member to start scheduling tasks</p>
                  <button
                    onClick={() => setIsAddingMember(true)}
                    className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-6 py-3 rounded-xl font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    Add Team Member
                  </button>
                </div>
              ) : (
                team.map(member => (
                  <div
                    key={member.id}
                    className={`bg-white border-2 rounded-2xl p-6 transition-all ${
                      member.active
                        ? 'border-slate-200 hover:border-slate-300'
                        : 'border-slate-100 opacity-50'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg"
                          style={{ backgroundColor: member.color }}
                        >
                          {member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-800 text-lg">{member.name}</h3>
                          <p className="text-sm text-slate-500 flex items-center gap-1">
                            <Briefcase className="w-3 h-3" />
                            {member.role}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleActive(member.id)}
                          className={`p-2 rounded-lg transition-colors ${
                            member.active
                              ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                          }`}
                          title={member.active ? 'Active' : 'Inactive'}
                        >
                          {member.active ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleEditMember(member)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(member.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {(member.email || member.phone) && (
                      <div className="space-y-2 mb-4">
                        {member.email && (
                          <p className="text-sm text-slate-600 flex items-center gap-2">
                            <Mail className="w-4 h-4 text-slate-400" />
                            {member.email}
                          </p>
                        )}
                        {member.phone && (
                          <p className="text-sm text-slate-600 flex items-center gap-2">
                            <Phone className="w-4 h-4 text-slate-400" />
                            {member.phone}
                          </p>
                        )}
                      </div>
                    )}

                    {member.specialties.length > 0 && (
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-500 mb-2">SPECIALTIES</p>
                        <div className="flex flex-wrap gap-1">
                          {member.specialties.map(specialty => (
                            <span
                              key={specialty}
                              className="bg-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-lg"
                            >
                              {specialty}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Add/Edit Form */}
          {isAddingMember && (
            <div className="max-w-2xl mx-auto">
              <div className="bg-slate-50 rounded-2xl p-6 mb-6">
                <h3 className="text-xl font-bold text-slate-800 mb-6">
                  {editingId ? 'Edit Team Member' : 'Add New Team Member'}
                </h3>

                <div className="space-y-6">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="John Smith"
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                    />
                  </div>

                  {/* Role */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Role
                    </label>
                    <select
                      value={formData.role || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                    >
                      {ROLE_OPTIONS.map(role => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </select>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Email
                      </label>
                      <input
                        type="email"
                        value={formData.email || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="john@course.com"
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={formData.phone || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="(555) 123-4567"
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Color */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-3">
                      Calendar Color
                    </label>
                    <div className="flex flex-wrap gap-3">
                      {COLORS.map(color => (
                        <button
                          key={color}
                          onClick={() => setFormData(prev => ({ ...prev, color }))}
                          className={`w-10 h-10 rounded-lg transition-all ${
                            formData.color === color
                              ? 'ring-4 ring-slate-300 scale-110'
                              : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Specialties */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-3">
                      Specialties (select all that apply)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {SPECIALTY_OPTIONS.map(specialty => (
                        <button
                          key={specialty}
                          onClick={() => toggleSpecialty(specialty)}
                          className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                            formData.specialties?.includes(specialty)
                              ? 'bg-[#228B22] text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {specialty}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-8">
                  <button
                    onClick={resetForm}
                    className="flex-1 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={editingId ? handleUpdateMember : handleAddMember}
                    disabled={!formData.name?.trim()}
                    className="flex-1 px-6 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <Save className="w-5 h-5" />
                    {editingId ? 'Update Member' : 'Add Member'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
