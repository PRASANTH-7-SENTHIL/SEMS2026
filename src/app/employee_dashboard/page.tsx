'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { 
  Building, Users, Briefcase, Award, FileText, Bot, LogOut, Plus, 
  Trash2, Edit3, ShieldAlert, Sparkles, Send, CheckCircle, BarChart3, 
  TrendingUp, Calendar, Clock, MessageSquare, AlertTriangle, Paperclip, Upload, Eye
} from 'lucide-react';

interface User {
  id: string;
  email: string;
  role: string;
  employeeDetails: {
    id: number;
    emp_id: string;
    first_name: string;
    last_name: string;
    designation: string;
    profile_pic: string;
    leave_balance: number;
    team_id: number;
  } | null;
}

export default function EmployeeDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'leaves' | 'chat' | 'news' | 'reports'>('overview');

  // Lists
  const [tasks, setTasks] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // Attendance Check-In Status
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [todayLog, setTodayLog] = useState<any | null>(null);

  // Forms
  const [leaveForm, setLeaveForm] = useState({ type: 'Annual', start_date: '', end_date: '', reason: '' });
  
  // Tasks detail
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [taskProgress, setTaskProgress] = useState(0);
  const [taskComment, setTaskComment] = useState('');
  const [taskFile, setTaskFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Profile pic upload
  const [profilePic, setProfilePic] = useState<File | null>(null);
  const [uploadingPic, setUploadingPic] = useState(false);

  // Team chat
  const [chatInput, setChatInput] = useState('');

  // AI recommendations
  const [aiPerfAdvice, setAiPerfAdvice] = useState<string | null>(null);
  const [aiPerfLoading, setAiPerfLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) {
          router.push('/frontend/login?role=EMPLOYEE');
          throw new Error('Unauthenticated');
        }
        return res.json();
      })
      .then((data) => {
        const uRole = data.user?.role || 'EMPLOYEE';
        if (uRole !== 'EMPLOYEE') {
          router.push('/frontend/login?role=EMPLOYEE');
        } else {
          setUser({ ...data.user, role: 'EMPLOYEE' });
        }
      })
      .catch(() => {
        setLoading(false);
      });
  }, [router]);

  useEffect(() => {
    if (user) {
      loadEmployeeData();
      
      const chatInterval = setInterval(() => {
        loadChatMessages();
      }, 5000);

      return () => clearInterval(chatInterval);
    }
  }, [user]);

  const loadEmployeeData = async () => {
    try {
      setLoading(true);
      
      // Load tasks
      const taskRes = await fetch('/api/tasks');
      const taskData = await taskRes.json();
      setTasks(taskData.tasks || []);

      // Load leaves
      const leaveRes = await fetch('/api/leaves');
      const leaveData = await leaveRes.json();
      setLeaves(leaveData.leaves || []);

      // Load announcements
      const annRes = await fetch('/api/announcements');
      const annData = await annRes.json();
      setAnnouncements(annData.announcements || []);

      // Load notifications
      const notRes = await fetch('/api/notifications');
      const notData = await notRes.json();
      setNotifications(notData.notifications || []);

      // Load attendance & check today status
      const attRes = await fetch('/api/attendance');
      const attData = await attRes.json();
      setAttendance(attData.attendance || []);

      const todayStr = new Date().toISOString().split('T')[0];
      const todayRecord = (attData.attendance || []).find((log: any) => log.date.split('T')[0] === todayStr);
      if (todayRecord) {
        setTodayLog(todayRecord);
        setIsCheckedIn(!todayRecord.check_out);
      } else {
        setTodayLog(null);
        setIsCheckedIn(false);
      }

      await loadChatMessages();

    } catch (err) {
      console.error('Error loading employee logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadChatMessages = async () => {
    try {
      const chatRes = await fetch('/api/chat');
      const chatData = await chatRes.json();
      setChatMessages(chatData.messages || []);
    } catch (err) {
      console.error('Error polling team chat:', err);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('sems_user');
    router.push('/frontend/login?role=EMPLOYEE');
  };

  useEffect(() => {
    if (activeTab !== 'chat') return;
    loadChatMessages();
    const interval = setInterval(loadChatMessages, 3000);
    return () => clearInterval(interval);
  }, [activeTab]);

  // Check In / Check Out trigger
  const triggerAttendanceAction = async () => {
    const action = isCheckedIn ? 'check_out' : 'check_in';
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });

    if (res.ok) {
      alert(`Successfully ${isCheckedIn ? 'Checked Out' : 'Checked In'}`);
      loadEmployeeData();
    } else {
      const data = await res.json();
      alert(data.error || 'Failed to register attendance');
    }
  };

  // Submit Leave request
  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leaveForm),
    });

    if (res.ok) {
      alert('Leave application submitted successfully.');
      setLeaveForm({ type: 'Annual', start_date: '', end_date: '', reason: '' });
      loadEmployeeData();
    } else {
      const data = await res.json();
      alert(data.error || 'Failed to submit leave.');
    }
  };

  // Upload Profile Picture
  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setUploadingPic(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'profile');

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      alert('Profile picture uploaded successfully.');
      if (user?.employeeDetails) {
        user.employeeDetails.profile_pic = data.url;
      }
      loadEmployeeData();
    } else {
      alert('Failed to upload picture.');
    }
    setUploadingPic(false);
  };

  // Send Chat message
  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: chatInput }),
    });

    if (res.ok) {
      setChatInput('');
      loadChatMessages();
    }
  };

  // Clear notifications
  const clearNotifications = async () => {
    const res = await fetch('/api/notifications', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });

    if (res.ok) {
      loadEmployeeData();
    }
  };

  // Update task progress or submit for review
  const updateTask = async (status?: 'IN_PROGRESS' | 'REVIEW') => {
    if (!selectedTask) return;

    const payload = {
      id: selectedTask.id,
      progress: taskProgress,
      status: status || selectedTask.status,
    };

    const res = await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      alert('Task updated successfully.');
      setSelectedTask(null);
      loadEmployeeData();
    } else {
      alert('Failed to update task.');
    }
  };

  // Post Comment on Task
  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !taskComment.trim()) return;

    const res = await fetch('/api/tasks/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task_id: selectedTask.id, comment: taskComment }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.comment) {
        setSelectedTask((prev: any) => ({
          ...prev,
          comments: [...(prev.comments || []).filter(Boolean), data.comment],
        }));
      }
      setTaskComment('');
      loadEmployeeData();
    }
  };

  // Upload Task attachment
  const uploadAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !taskFile) return;

    setUploadingFile(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(taskFile);
      });

      const res = await fetch('/api/tasks/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          taskId: selectedTask.id,
          fileName: taskFile.name,
          mimeType: taskFile.type || 'application/octet-stream',
          dataUri,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.file) {
        setSelectedTask((prev: any) => ({
          ...prev,
          attachments: [data.file, ...(prev.attachments || []).filter(Boolean)],
        }));
        setTaskFile(null);
        loadEmployeeData();
        alert('File attached successfully.');
      } else {
        alert(data.error || 'Failed to upload file attachment.');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to upload file attachment.');
    } finally {
      setUploadingFile(false);
    }
  };

  // AI Performance Evaluation
  const runPerformanceAudit = async () => {
    if (!user?.employeeDetails) return;
    setAiPerfLoading(true);
    setAiPerfAdvice(null);
    try {
      const res = await fetch(`/api/ai?action=performance_summary&employeeId=${user.employeeDetails.id}`);
      const data = await res.json();
      setAiPerfAdvice(data.summary);
    } catch {
      setAiPerfAdvice('Failed to load performance advisor summary.');
    } finally {
      setAiPerfLoading(false);
    }
  };

  // Trigger personal CSV reports
  const triggerExport = (type: string) => {
    window.open(`/api/reports?type=${type}&format=csv`, '_blank');
  };

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center">
        <div className="text-white text-lg font-mono tracking-widest animate-pulse">
          CONNECTING TO WORKSPACE...
        </div>
      </div>
    );
  }

  const activeTasks = tasks.filter(t => t.status !== 'COMPLETED');
  const completedTasks = tasks.filter(t => t.status === 'COMPLETED');

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-[#f3f4f6] flex flex-col md:flex-row">
      
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-[#111115] border-r border-white/5 flex flex-col justify-between p-6">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter">
              I
            </div>
            <span className="font-extrabold text-lg tracking-wider text-white">SEMS DESK</span>
          </div>

          <nav className="flex flex-col gap-2">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'overview' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Building size={18} /> Desk Overview
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'tasks' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileText size={18} /> My Tasks
            </button>
            <button
              onClick={() => setActiveTab('leaves')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'leaves' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Calendar size={18} /> Apply Leaves
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'chat' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <MessageSquare size={18} /> Team Chat
            </button>
            <button
              onClick={() => setActiveTab('news')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'news' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Award size={18} /> News & Alerts
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'reports' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileText size={18} /> My Attendance
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-white/5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="relative group cursor-pointer">
              <img 
                src={user?.employeeDetails?.profile_pic || 'https://via.placeholder.com/150'} 
                alt="profile" 
                className="w-10 h-10 rounded-full border border-white/10"
              />
              <label className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Upload size={12} className="text-white" />
                <input type="file" onChange={uploadAvatar} className="hidden" accept="image/*" />
              </label>
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {user?.employeeDetails?.first_name} {user?.employeeDetails?.last_name}
              </div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider">{user?.employeeDetails?.designation}</div>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold text-white transition-colors"
          >
            <LogOut size={14} /> Log Out
          </button>
        </div>
      </aside>

      {/* Main dashboard view */}
      <main className="flex-1 p-6 md:p-10 space-y-8 overflow-y-auto max-h-screen">
        
        {/* Tab 1: Desk Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold text-white">
                  Welcome Back, {user?.employeeDetails?.first_name || (user as any)?.first_name || (user as any)?.full_name || 'Employee'}!
                </h1>
                <p className="text-gray-400 text-sm mt-1">Check today's shift log and update your active deliverables.</p>
              </div>

              {/* Check in / Check out buttons */}
              <div className="flex items-center gap-3 bg-[#111115] border border-white/5 p-2 rounded-2xl">
                <div className="text-right px-2">
                  <div className="text-[10px] text-gray-400 uppercase font-bold">Shift Log</div>
                  <div className="text-xs text-white font-medium">
                    {todayLog ? `In: ${new Date(todayLog.check_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}` : 'Not Checked In'}
                  </div>
                </div>
                <button
                  onClick={triggerAttendanceAction}
                  className={`py-2 px-5 rounded-xl text-xs font-bold transition-all ${
                    isCheckedIn 
                      ? 'bg-amber-600 hover:bg-amber-500 text-white' 
                      : 'bg-red-600 hover:bg-red-500 text-white'
                  }`}
                >
                  {isCheckedIn ? 'Check Out' : 'Check In'}
                </button>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Active Tasks</span>
                <div className="text-3xl font-extrabold text-white mt-1">{activeTasks.length}</div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Completed Tasks</span>
                <div className="text-3xl font-extrabold text-white mt-1">{completedTasks.length}</div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Leave Taken This Month</span>
                <div className="text-3xl font-extrabold text-white mt-1">
                  {(() => {
                    const currentMonth = new Date().toISOString().slice(0, 7);
                    const days = leaves
                      .filter((l: any) => String(l.status || '').toUpperCase() === 'APPROVED' && String(l.start_date || '').slice(0, 7) === currentMonth)
                      .reduce((sum: number, l: any) => {
                        if (typeof l.days === 'number') return sum + l.days;
                        if (!l.start_date || !l.end_date) return sum + 1;
                        const diff = Math.floor((new Date(l.end_date).getTime() - new Date(l.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        return sum + Math.max(1, diff);
                      }, 0);
                    return `${days} ${days === 1 ? 'Day' : 'Days'}`;
                  })()}
                </div>
              </div>
              <div className="glass p-6 rounded-2xl border-emerald-500/20">
                <span className="text-emerald-400 text-xs uppercase font-medium">Shift Status</span>
                <div className="text-3xl font-extrabold text-emerald-400 mt-1">
                  {isCheckedIn ? 'ACTIVE' : todayLog ? 'COMPLETED' : 'OFFLINE'}
                </div>
              </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Daily Tasks */}
              <div className="lg:col-span-2 glass p-6 rounded-2xl space-y-4">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <Briefcase size={18} className="text-red-500" />
                  Your Active Sprint
                </h3>
                <div className="space-y-3">
                  {activeTasks.length === 0 ? (
                    <p className="text-xs text-gray-500">All tasks completed! Contact Team Lead for new assignments.</p>
                  ) : (
                    activeTasks.map(task => (
                      <div key={task.id} className="p-4 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-white text-sm">{task.title}</h4>
                          <p className="text-xs text-gray-400">Deadline: {new Date(task.deadline).toLocaleDateString()}</p>
                        </div>
                        <button 
                          onClick={() => { setSelectedTask(task); setTaskProgress(task.progress); setActiveTab('tasks'); }}
                          className="py-1 px-3 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold"
                        >
                          Update
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Notification Center */}
              <div className="glass p-6 rounded-2xl space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-white text-lg flex items-center gap-2">
                    <Clock size={18} className="text-purple-400" />
                    Alerts
                  </h3>
                  {notifications.filter(n => !n.is_read).length > 0 && (
                    <button onClick={clearNotifications} className="text-[10px] text-red-500 font-bold uppercase">
                      Clear All
                    </button>
                  )}
                </div>
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-gray-500">No new alerts.</p>
                  ) : (
                    notifications.map(n => (
                      <div key={n.id} className={`p-3 bg-white/5 border rounded-xl text-xs space-y-1 ${n.is_read ? 'border-white/5 opacity-60' : 'border-red-500/10'}`}>
                        <div className="font-bold text-white">{n.title}</div>
                        <div className="text-gray-400 text-[11px] leading-relaxed">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: My Tasks */}
        {activeTab === 'tasks' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Sprint Deliverables</h1>
              
              <div className="space-y-4">
                {tasks.map((task) => (
                  <div key={task.id} className="glass p-6 rounded-2xl space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-white text-lg">{task.title}</h4>
                        <p className="text-xs text-gray-400 mt-1">{task.description}</p>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase ${
                        task.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400' :
                        task.status === 'REVIEW' ? 'bg-amber-500/10 text-amber-500' :
                        task.status === 'IN_PROGRESS' ? 'bg-blue-500/10 text-blue-400' :
                        'bg-gray-500/10 text-gray-400'
                      }`}>
                        {task.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-gray-500 border-t border-white/5 pt-4">
                      <span>Progress: {task.progress}%</span>
                      <span>Deadline: {new Date(task.deadline).toLocaleDateString()}</span>
                      {task.status !== 'COMPLETED' && task.status !== 'REVIEW' && (
                        <button 
                          onClick={() => { setSelectedTask(task); setTaskProgress(task.progress); }}
                          className="py-1 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-white font-bold"
                        >
                          Open Workspace
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Task workspace edit modal */}
            <div className="space-y-6">
              {selectedTask ? (
                <div className="glass p-6 rounded-2xl space-y-6 border border-white/10">
                  <div>
                    <span className="text-[10px] bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full font-bold uppercase">Task Workspace</span>
                    <h3 className="text-lg font-bold text-white mt-2">{selectedTask.title}</h3>
                  </div>

                  {/* Progress slide */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-gray-400">Progress Tracker</span>
                      <span className="text-white">{taskProgress}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={taskProgress} 
                      onChange={(e) => setTaskProgress(parseInt(e.target.value, 10))}
                      className="w-full h-1 bg-[#111115] rounded-lg appearance-none cursor-pointer accent-red-600"
                    />
                    <button 
                      onClick={() => updateTask(taskProgress === 100 ? 'REVIEW' : 'IN_PROGRESS')}
                      className="py-1.5 w-full bg-red-600/10 hover:bg-red-600/20 text-red-500 text-xs font-bold rounded-lg transition-colors border border-red-500/10"
                    >
                      {taskProgress === 100 ? 'Submit for Review' : 'Save Progress'}
                    </button>
                  </div>

                  {/* File upload */}
                  <div className="space-y-2 border-t border-white/5 pt-4">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Attach Document / File</label>
                    <form onSubmit={uploadAttachment} className="flex gap-2">
                      <input 
                        type="file" 
                        onChange={(e) => setTaskFile(e.target.files?.[0] || null)}
                        className="bg-transparent text-xs file:bg-white/5 file:border-0 file:text-white file:px-3 file:py-1 file:rounded file:cursor-pointer text-gray-400 flex-1 focus:outline-none" 
                      />
                      <button 
                        type="submit" 
                        disabled={uploadingFile}
                        className="p-2 bg-red-600 hover:bg-red-500 rounded-lg text-white disabled:opacity-50"
                      >
                        <Upload size={14} />
                      </button>
                    </form>
                    
                    {/* Attachments list */}
                    <div className="space-y-1.5 pt-2 max-h-[100px] overflow-y-auto">
                      {selectedTask.attachments?.map((f: any) => (
                        <a key={f.id} href={f.file_url} target="_blank" className="flex items-center gap-1.5 text-xs text-red-500 hover:underline">
                          <Paperclip size={10} /> {f.file_name}
                        </a>
                      ))}
                    </div>
                  </div>

                  {/* Comments */}
                  <div className="space-y-3 border-t border-white/5 pt-4">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Sprint Sync Comments</label>
                    
                    <div className="space-y-2 max-h-[120px] overflow-y-auto pr-1 text-xs">
                      {(selectedTask.comments || []).filter(Boolean).map((c: any, idx: number) => (
                        <div key={c.id || idx} className="p-2 bg-white/5 rounded-lg border border-white/5">
                          <div className="font-bold text-white text-[10px]">{c.first_name || c.author || c.email || 'User'} ({c.role}):</div>
                          <div className="text-gray-400 mt-0.5">{c.comment}</div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={postComment} className="flex gap-1">
                      <input 
                        required
                        type="text" 
                        value={taskComment} 
                        onChange={(e) => setTaskComment(e.target.value)}
                        placeholder="Add comment..." 
                        className="flex-1 bg-[#111115] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-500" 
                      />
                      <button type="submit" className="p-1.5 bg-red-600 hover:bg-red-500 rounded-lg text-white">
                        <Send size={12} />
                      </button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="glass p-6 rounded-2xl text-center py-16 text-gray-500 border border-white/10">
                  <Briefcase size={36} className="mx-auto text-gray-600 mb-2" />
                  <h4 className="font-bold text-white">Task Workspace</h4>
                  <p className="text-xs">Select "Open Workspace" on a task to adjust checklist metrics, post attachments, or read feedback.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Apply Leaves */}
        {activeTab === 'leaves' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">My Leave Requests</h1>
              <div className="space-y-4">
                {leaves.map((leave) => (
                  <div key={leave.id} className="glass p-6 rounded-2xl space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-white">{leave.type} Leave</h4>
                        <span className="text-xs text-gray-400">
                          {new Date(leave.start_date).toLocaleDateString()} to {new Date(leave.end_date).toLocaleDateString()}
                        </span>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase ${
                        leave.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400' :
                        leave.status === 'REJECTED' ? 'bg-red-500/10 text-red-400' :
                        'bg-amber-500/10 text-amber-500'
                      }`}>
                        {leave.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 italic">"{leave.reason}"</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg">Request Leave Slot</h3>
                <form onSubmit={handleLeaveSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Category Type</label>
                    <select 
                      value={leaveForm.type}
                      onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                    >
                      <option value="Annual">Annual Leave</option>
                      <option value="Medical">Medical / Sick Leave</option>
                      <option value="Casual">Casual Leave</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Start Date</label>
                      <input 
                        required 
                        type="date" 
                        value={leaveForm.start_date}
                        onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">End Date</label>
                      <input 
                        required 
                        type="date" 
                        value={leaveForm.end_date}
                        onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Reason</label>
                    <textarea 
                      required 
                      rows={3} 
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none" 
                    />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-bold transition-all">
                    Submit Leave Request
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Team Chat */}
        {activeTab === 'chat' && (
          <div className="glass rounded-2xl border border-white/5 flex flex-col h-[550px] overflow-hidden">
            <div className="p-4 bg-[#111115] border-b border-white/5 flex items-center gap-2 text-white font-bold">
              <Users className="text-red-500" size={20} />
              <span>Frontend Team Workspace Chat</span>
              <span className="text-[10px] bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full font-bold ml-auto uppercase tracking-widest">
                Team Sync Room
              </span>
            </div>

            {/* Message History */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-12">No messages in workspace chat yet.</p>
              ) : (
                chatMessages.map((chat, idx) => (
                  <div key={idx} className={`flex ${chat.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}>
                    <div className={`p-4 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
                      chat.sender_id === user?.id 
                        ? 'bg-red-600 text-white rounded-tr-none' 
                        : 'bg-white/5 text-gray-300 border border-white/5 rounded-tl-none'
                    }`}>
                      <div className="text-[9px] text-white/55 font-bold uppercase tracking-wider mb-1">
                        {chat.first_name || chat.email} ({chat.role})
                      </div>
                      <p>{chat.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendChat} className="p-4 bg-[#111115] border-t border-white/5 flex gap-2">
              <input
                required
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Message team teammates..."
                className="flex-1 bg-[#0a0a0b] border border-white/10 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
              <button type="submit" className="p-2.5 bg-red-600 hover:bg-red-500 rounded-xl text-white transition-colors">
                <Send size={16} />
              </button>
            </form>
          </div>
        )}

        {/* Tab 5: News & Alerts */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            <h1 className="text-3xl font-extrabold text-white">Company Announcements</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {announcements.length === 0 ? (
                <div className="md:col-span-2 glass p-10 rounded-2xl text-center text-gray-500 border border-white/5 text-sm">
                  No announcements posted yet.
                </div>
              ) : (
                announcements.map((a) => {
                  const isImg =
                    String(a.mime_type || '').startsWith('image/') ||
                    /\.(png|jpe?g|gif|webp|bmp)$/i.test(String(a.file_name || a.file_url || ''));
                  return (
                    <div key={a.id} className="glass p-6 rounded-2xl space-y-4 border border-white/5 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 rounded-full filter blur-xl"></div>
                      <div className="flex justify-between items-center text-xs text-gray-500">
                        <span className="bg-red-500/10 text-red-400 px-2 py-0.5 rounded-full font-bold uppercase">
                          {a.target_label || a.target_role || 'ANNOUNCEMENT'}
                        </span>
                        <span>{new Date(a.created_at).toLocaleDateString()}</span>
                      </div>
                      <h3 className="text-lg font-bold text-white leading-snug">{a.title}</h3>
                      <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">{a.content}</p>
                      {a.file_url && (
                        <div className="pt-1">
                          {isImg ? (
                            <a href={a.file_url} target="_blank" rel="noreferrer">
                              <img
                                src={a.file_url}
                                alt={a.file_name || 'Announcement image'}
                                className="max-h-56 rounded-xl border border-white/10 object-contain bg-black/30"
                              />
                            </a>
                          ) : (
                            <a
                              href={a.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-red-400"
                            >
                              <Paperclip size={12} /> {a.file_name || 'Download File'}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 7: My Attendance */}
        {activeTab === 'reports' && (() => {
          const todayStr = new Date().toISOString().slice(0, 10);
          const todayRecord = attendance.find((a: any) => String(a.work_date || a.date || '').slice(0, 10) === todayStr && !a.is_leave_day);
          const isActiveToday = Boolean(todayRecord && !todayRecord.check_out);
          const isCompletedToday = Boolean(todayRecord && todayRecord.check_out);

          const triggerActive = async () => {
            const res = await fetch('/api/attendance', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'active' }),
            });
            const data = await res.json();
            if (res.ok) {
              alert(data.message || 'You are now Active.');
              loadEmployeeData();
            } else {
              alert(data.error || 'Failed to mark Active.');
            }
          };

          const triggerInactive = async () => {
            const res = await fetch('/api/attendance', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'inactive' }),
            });
            const data = await res.json();
            if (res.ok) {
              alert(data.message || 'You are now Inactive.');
              loadEmployeeData();
            } else {
              alert(data.error || 'Failed to turn Inactive.');
            }
          };

          return (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold text-white">My Attendance</h1>
                  <p className="text-gray-400 text-sm mt-1">
                    Click <span className="text-emerald-400 font-semibold">Active</span> when starting work and <span className="text-amber-400 font-semibold">Inactive</span> when done. Days without clicking Active are counted as a Leave Day.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={triggerActive}
                    disabled={isActiveToday || isCompletedToday}
                    className="py-2.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={triggerInactive}
                    disabled={!isActiveToday}
                    className="py-2.5 px-6 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Inactive
                  </button>
                </div>
              </div>

              {/* Today Status Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="glass p-6 rounded-2xl">
                  <span className="text-xs text-gray-400 uppercase font-medium">Today&apos;s Status</span>
                  <div className={`text-2xl font-extrabold mt-1 ${
                    isActiveToday ? 'text-emerald-400' : isCompletedToday ? 'text-sky-400' : 'text-red-400'
                  }`}>
                    {isActiveToday ? 'ACTIVE' : isCompletedToday ? 'COMPLETED' : 'LEAVE DAY'}
                  </div>
                </div>
                <div className="glass p-6 rounded-2xl">
                  <span className="text-xs text-gray-400 uppercase font-medium">Check In Time</span>
                  <div className="text-2xl font-extrabold text-white mt-1">
                    {todayRecord?.check_in ? new Date(todayRecord.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </div>
                </div>
                <div className="glass p-6 rounded-2xl">
                  <span className="text-xs text-gray-400 uppercase font-medium">Check Out Time</span>
                  <div className="text-2xl font-extrabold text-white mt-1">
                    {todayRecord?.check_out ? new Date(todayRecord.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </div>
                </div>
                <div className="glass p-6 rounded-2xl">
                  <span className="text-xs text-gray-400 uppercase font-medium">Hours Worked</span>
                  <div className="text-2xl font-extrabold text-white mt-1">
                    {todayRecord?.working_hours != null ? `${todayRecord.working_hours} hrs` : '0.00 hrs'}
                  </div>
                </div>
              </div>

              {/* Attendance Log Table */}
              <div className="glass rounded-2xl overflow-hidden border border-white/5">
                <table className="w-full border-collapse text-left text-sm text-gray-400">
                  <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                    <tr>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Active Time</th>
                      <th className="px-6 py-4">Inactive Time</th>
                      <th className="px-6 py-4">Hours</th>
                      <th className="px-6 py-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {attendance.map((log: any) => (
                      <tr key={log.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-bold text-white">
                          {new Date(log.date || log.work_date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          {log.check_in ? new Date(log.check_in).toLocaleTimeString() : '—'}
                        </td>
                        <td className="px-6 py-4">
                          {log.check_out ? new Date(log.check_out).toLocaleTimeString() : '—'}
                        </td>
                        <td className="px-6 py-4">
                          {log.working_hours != null ? `${log.working_hours} hrs` : '0.00 hrs'}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase ${
                            log.status === 'ACTIVE' || log.status === 'PRESENT' ? 'bg-emerald-500/10 text-emerald-400' :
                            log.status === 'COMPLETED' ? 'bg-sky-500/10 text-sky-400' :
                            'bg-red-500/10 text-red-400'
                          }`}>
                            {log.status === 'LEAVE' ? 'LEAVE DAY' : log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

      </main>
    </div>
  );
}
