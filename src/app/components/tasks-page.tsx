import React, { useState, useMemo, useEffect } from 'react';
import { Calendar, dateFnsLocalizer, View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import {
  Plus,
  X,
  Calendar as CalendarIcon,
  Users,
  Tag,
  Clock,
  Edit2,
  Trash2,
  CheckCircle2,
  UserPlus,
  Settings,
  RotateCcw
} from 'lucide-react';
import { toast } from 'sonner';
import { TeamManagement, TeamMember as TeamMemberType } from './team-management';

const locales = {
  'en-US': enUS
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  color: string;
  active?: boolean;
  specialties?: string[];
}

export interface Task {
  id: string;
  title: string;
  start: Date;
  end: Date;
  type: 'aerification' | 'verticutting' | 'mowing' | 'fertilizing' | 'spraying' | 'other';
  assignedTo: string[];
  notes: string;
  status: 'pending' | 'in-progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
}

const TASK_TYPES = [
  { value: 'aerification', label: 'Aerification', color: '#3B82F6' },
  { value: 'verticutting', label: 'Verticutting', color: '#8B5CF6' },
  { value: 'mowing', label: 'Routine Mowing', color: '#228B22' },
  { value: 'fertilizing', label: 'Fertilizing', color: '#F59E0B' },
  { value: 'spraying', label: 'Spraying', color: '#EF4444' },
  { value: 'other', label: 'Other', color: '#6B7280' },
];

const INITIAL_TEAM: TeamMember[] = [
  { id: '1', name: 'John Smith', role: 'Head Groundskeeper', color: '#3B82F6' },
  { id: '2', name: 'Maria Garcia', role: 'Assistant Super', color: '#8B5CF6' },
  { id: '3', name: 'Tom Wilson', role: 'Mechanic', color: '#F59E0B' },
  { id: '4', name: 'Sarah Chen', role: 'Crew Leader', color: '#10B981' },
];

const INITIAL_TASKS: Task[] = [
  {
    id: '1',
    title: 'Aerification - Holes 1-9',
    start: new Date(2026, 3, 10, 7, 0),
    end: new Date(2026, 3, 10, 15, 0),
    type: 'aerification',
    assignedTo: ['1', '2', '4'],
    notes: 'Use 5/8" hollow tines. Apply sand topdressing after.',
    status: 'pending',
    priority: 'high',
  },
  {
    id: '2',
    title: 'Greens Mowing',
    start: new Date(2026, 3, 9, 6, 0),
    end: new Date(2026, 3, 9, 9, 0),
    type: 'mowing',
    assignedTo: ['4'],
    notes: 'Cut at 0.125". Double cut if needed.',
    status: 'completed',
    priority: 'medium',
  },
  {
    id: '3',
    title: 'Verticutting Practice Green',
    start: new Date(2026, 3, 11, 8, 0),
    end: new Date(2026, 3, 11, 11, 0),
    type: 'verticutting',
    assignedTo: ['1', '4'],
    notes: 'Light verticutting to remove thatch buildup.',
    status: 'pending',
    priority: 'medium',
  },
  {
    id: '4',
    title: 'Fungicide Application - All Greens',
    start: new Date(2026, 3, 12, 7, 0),
    end: new Date(2026, 3, 12, 10, 0),
    type: 'spraying',
    assignedTo: ['2'],
    notes: 'Heritage SC at 1 oz/1000 sq ft. Apply before 10 AM.',
    status: 'pending',
    priority: 'high',
  },
];

export const TasksPage = () => {
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);

  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [view, setView] = useState<View>('month');
  const [date, setDate] = useState(new Date());
  const [showModal, setShowModal] = useState(false);
  const [showTeamManagement, setShowTeamManagement] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    type: 'mowing' as Task['type'],
    assignedTo: [] as string[],
    notes: '',
    priority: 'medium' as Task['priority'],
  });

  // Load tasks from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('green-guardian-tasks');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        // Convert date strings back to Date objects
        const tasksWithDates = parsed.map((task: any) => ({
          ...task,
          start: new Date(task.start),
          end: new Date(task.end),
        }));
        setTasks(tasksWithDates);
      } catch (e) {
        console.error('Error loading tasks:', e);
      }
    }
  }, []);

  // Save tasks to localStorage whenever they change
  useEffect(() => {
    if (tasks.length > 0) {
      localStorage.setItem('green-guardian-tasks', JSON.stringify(tasks));
    }
  }, [tasks]);

  // Load team from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('green-guardian-team');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed.length > 0) {
          setTeam(parsed);
        }
      } catch (e) {
        console.error('Error loading team:', e);
      }
    }
  }, []);

  const handleTeamUpdate = (updatedTeam: TeamMemberType[]) => {
    setTeam(updatedTeam);
  };

  const handleSelectSlot = ({ start, end }: { start: Date; end: Date }) => {
    setEditingTask(null);
    setFormData({
      title: '',
      startDate: format(start, 'yyyy-MM-dd'),
      startTime: format(start, 'HH:mm'),
      endDate: format(end, 'yyyy-MM-dd'),
      endTime: format(end, 'HH:mm'),
      type: 'mowing',
      assignedTo: [],
      notes: '',
      priority: 'medium',
    });
    setShowModal(true);
  };

  const handleSelectEvent = (event: Task) => {
    setEditingTask(event);
    setFormData({
      title: event.title,
      startDate: format(event.start, 'yyyy-MM-dd'),
      startTime: format(event.start, 'HH:mm'),
      endDate: format(event.end, 'yyyy-MM-dd'),
      endTime: format(event.end, 'HH:mm'),
      type: event.type,
      assignedTo: event.assignedTo,
      notes: event.notes,
      priority: event.priority,
    });
    setShowModal(true);
  };

  const handleSaveTask = () => {
    if (!formData.title || !formData.startDate || !formData.endDate) {
      toast.error('Please fill in all required fields');
      return;
    }

    const startDateTime = new Date(`${formData.startDate}T${formData.startTime || '08:00'}`);
    const endDateTime = new Date(`${formData.endDate}T${formData.endTime || '17:00'}`);

    if (editingTask) {
      setTasks(tasks.map(task =>
        task.id === editingTask.id
          ? {
              ...task,
              title: formData.title,
              start: startDateTime,
              end: endDateTime,
              type: formData.type,
              assignedTo: formData.assignedTo,
              notes: formData.notes,
              priority: formData.priority,
            }
          : task
      ));
      toast.success('Task updated successfully');
    } else {
      const newTask: Task = {
        id: Date.now().toString(),
        title: formData.title,
        start: startDateTime,
        end: endDateTime,
        type: formData.type,
        assignedTo: formData.assignedTo,
        notes: formData.notes,
        status: 'pending',
        priority: formData.priority,
      };
      setTasks([...tasks, newTask]);
      toast.success('Task created successfully');
    }

    // Reset form
    setFormData({
      title: '',
      startDate: '',
      startTime: '',
      endDate: '',
      endTime: '',
      type: 'mowing',
      assignedTo: [],
      notes: '',
      priority: 'medium',
    });
    setEditingTask(null);
    setShowModal(false);
  };

  const handleDeleteTask = () => {
    if (editingTask) {
      setTasks(tasks.filter(task => task.id !== editingTask.id));
      toast.success('Task deleted successfully');
      setShowModal(false);
    }
  };

  const handleToggleStatus = (taskId: string) => {
    setTasks(tasks.map(task => {
      if (task.id === taskId) {
        const newStatus = task.status === 'completed' ? 'pending' :
                         task.status === 'pending' ? 'in-progress' : 'completed';
        return { ...task, status: newStatus };
      }
      return task;
    }));
  };

  const handleResetDemoData = () => {
    if (window.confirm('Reset all task data? This will restore default tasks and clear all custom entries.')) {
      setTasks(INITIAL_TASKS);
      localStorage.setItem('green-guardian-tasks', JSON.stringify(INITIAL_TASKS));
      toast.success('Task data has been reset!');
    }
  };

  const eventStyleGetter = (event: Task) => {
    const taskType = TASK_TYPES.find(t => t.value === event.type);
    const backgroundColor = taskType?.color || '#228B22';
    
    return {
      style: {
        backgroundColor,
        borderRadius: '6px',
        opacity: event.status === 'completed' ? 0.6 : 1,
        color: 'white',
        border: '0px',
        display: 'block',
        padding: '4px 8px',
        fontSize: '13px',
        fontWeight: '500',
      }
    };
  };

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter(task => task.start >= new Date() && task.status !== 'completed')
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .slice(0, 5);
  }, [tasks]);

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-12 px-4 md:px-8">{/* Consistent fixed nav spacing */}
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-slate-800 mb-2">Task Calendar</h1>
            <p className="text-slate-600">Schedule and manage maintenance tasks for your golf course</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleResetDemoData}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-5 h-5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
            <button
              onClick={() => setShowTeamManagement(true)}
              className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 transition-colors"
            >
              <Settings className="w-5 h-5" />
              <span className="hidden sm:inline">Manage Team</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-800">Calendar</h2>
                <button
                  onClick={() => handleSelectSlot({ start: new Date(), end: new Date() })}
                  className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Task
                </button>
              </div>

              <div className="calendar-container" style={{ height: '600px' }}>
                <Calendar
                  localizer={localizer}
                  events={tasks}
                  startAccessor="start"
                  endAccessor="end"
                  style={{ height: '100%' }}
                  view={view}
                  onView={setView}
                  date={date}
                  onNavigate={setDate}
                  onSelectSlot={handleSelectSlot}
                  onSelectEvent={handleSelectEvent}
                  selectable
                  eventPropGetter={eventStyleGetter}
                  popup
                />
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Upcoming Tasks */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-[#228B22]" />
                Upcoming Tasks
              </h3>
              <div className="space-y-3">
                {upcomingTasks.length === 0 ? (
                  <p className="text-slate-500 text-sm">No upcoming tasks</p>
                ) : (
                  upcomingTasks.map(task => {
                    const taskType = TASK_TYPES.find(t => t.value === task.type);
                    return (
                      <div
                        key={task.id}
                        className="p-3 border border-slate-200 rounded-lg hover:border-[#228B22] transition-colors cursor-pointer"
                        onClick={() => handleSelectEvent(task)}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className="font-semibold text-sm text-slate-800">{task.title}</h4>
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0 mt-1"
                            style={{ backgroundColor: taskType?.color }}
                          />
                        </div>
                        <p className="text-xs text-slate-500">
                          {format(task.start, 'MMM d, h:mm a')}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          {task.assignedTo.slice(0, 3).map(memberId => {
                            const member = team.find(m => m.id === memberId);
                            return member ? (
                              <div
                                key={member.id}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium text-white"
                                style={{ backgroundColor: member.color }}
                                title={member.name}
                              >
                                {member.name.split(' ').map(n => n[0]).join('')}
                              </div>
                            ) : null;
                          })}
                          {task.assignedTo.length > 3 && (
                            <span className="text-xs text-slate-500">+{task.assignedTo.length - 3}</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Team Members */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#228B22]" />
                Team Members
              </h3>
              <div className="space-y-3">
                {team.map(member => (
                  <div key={member.id} className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-medium"
                      style={{ backgroundColor: member.color }}
                    >
                      {member.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm text-slate-800">{member.name}</p>
                      <p className="text-xs text-slate-500">{member.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Task Types Legend */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Tag className="w-5 h-5 text-[#228B22]" />
                Task Types
              </h3>
              <div className="space-y-2">
                {TASK_TYPES.map(type => (
                  <div key={type.value} className="flex items-center gap-3">
                    <div
                      className="w-4 h-4 rounded"
                      style={{ backgroundColor: type.color }}
                    />
                    <span className="text-sm text-slate-700">{type.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Task Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-800">
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Task Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Task Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Aerification - Holes 1-9"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                />
              </div>

              {/* Task Type */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Task Type *
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as Task['type'] })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                >
                  {TASK_TYPES.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none"
                  />
                </div>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Priority
                </label>
                <div className="flex gap-2">
                  {(['low', 'medium', 'high'] as const).map(priority => (
                    <button
                      key={priority}
                      onClick={() => setFormData({ ...formData, priority })}
                      className={`flex-1 px-4 py-2 rounded-lg border-2 transition-colors capitalize ${
                        formData.priority === priority
                          ? 'border-[#228B22] bg-[#228B22]/10 text-[#228B22]'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {priority}
                    </button>
                  ))}
                </div>
              </div>

              {/* Assign To */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Assign To
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {team.map(member => (
                    <label
                      key={member.id}
                      className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg hover:border-[#228B22] cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={formData.assignedTo.includes(member.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({ ...formData, assignedTo: [...formData.assignedTo, member.id] });
                          } else {
                            setFormData({ ...formData, assignedTo: formData.assignedTo.filter(id => id !== member.id) });
                          }
                        }}
                        className="w-4 h-4 text-[#228B22] rounded focus:ring-[#228B22]"
                      />
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium"
                        style={{ backgroundColor: member.color }}
                      >
                        {member.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">{member.name}</p>
                        <p className="text-xs text-slate-500 truncate">{member.role}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Add any additional details or instructions..."
                  rows={4}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none resize-none"
                />
              </div>

              {/* Status (only for editing) */}
              {editingTask && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Status
                  </label>
                  <div className="flex gap-2">
                    {(['pending', 'in-progress', 'completed'] as const).map(status => (
                      <button
                        key={status}
                        onClick={() => {
                          if (editingTask) {
                            setTasks(tasks.map(task =>
                              task.id === editingTask.id ? { ...task, status } : task
                            ));
                            setEditingTask({ ...editingTask, status });
                          }
                        }}
                        className={`flex-1 px-4 py-2 rounded-lg border-2 transition-colors capitalize text-sm ${
                          editingTask.status === status
                            ? 'border-[#228B22] bg-[#228B22]/10 text-[#228B22]'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 p-6 flex items-center justify-between">
              <div>
                {editingTask && (
                  <button
                    onClick={handleDeleteTask}
                    className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Task
                  </button>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-6 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveTask}
                  className="px-6 py-2 bg-[#228B22] hover:bg-[#1a6b1a] text-white rounded-lg transition-colors"
                >
                  {editingTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Team Management Modal */}
      {showTeamManagement && (
        <TeamManagement
          onClose={() => setShowTeamManagement(false)}
          onTeamUpdate={handleTeamUpdate}
        />
      )}

      <style>{`
        .rbc-calendar {
          font-family: inherit;
        }
        .rbc-header {
          padding: 12px 4px;
          font-weight: 600;
          color: #1e293b;
          border-bottom: 2px solid #e2e8f0;
        }
        .rbc-today {
          background-color: #f0fdf4;
        }
        .rbc-event {
          padding: 4px 8px;
          border-radius: 6px;
        }
        .rbc-event-label {
          font-size: 12px;
        }
        .rbc-toolbar button {
          color: #475569;
          padding: 8px 16px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: white;
          font-weight: 500;
        }
        .rbc-toolbar button:hover {
          background: #f1f5f9;
          border-color: #228B22;
        }
        .rbc-toolbar button.rbc-active {
          background: #228B22;
          color: white;
          border-color: #228B22;
        }
        .rbc-toolbar button.rbc-active:hover {
          background: #1a6b1a;
        }
        .rbc-month-view, .rbc-time-view {
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          overflow: hidden;
        }
        .rbc-day-bg {
          border-left: 1px solid #f1f5f9;
        }
        .rbc-month-row {
          border-top: 1px solid #f1f5f9;
        }
        .rbc-off-range-bg {
          background: #f8fafc;
        }
      `}</style>
    </div>
  );
};