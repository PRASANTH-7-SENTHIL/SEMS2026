'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { 
  Building, Users, Briefcase, Award, FileText, Bot, LogOut, Plus, 
  Trash2, Edit3, ShieldAlert, Sparkles, Send, CheckCircle, BarChart3, 
  TrendingUp, Calendar, Video, Clock, MessageSquare, AlertTriangle, HelpCircle, KeyRound
} from 'lucide-react';

interface User {
  id: string;
  email: string;
  role: string;
  employeeDetails: {
    id: number;
    first_name: string;
    last_name: string;
    designation: string;
    team_id: number;
    department_id: number;
  } | null;
}

export default function LeadDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'employees' | 'tasks' | 'leaves' | 'attendance' | 'chat' | 'announcements' | 'meetings'>('overview');

  // Lists
  const [employees, setEmployees] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  
  // Forms
  const [empForm, setEmpForm] = useState({ name: '', email: '', designation: '', password: '' });
  const [generatedEmp, setGeneratedEmp] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [confirmDeleteName, setConfirmDeleteName] = useState('');
  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [newEmpPassword, setNewEmpPassword] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [taskForm, setTaskForm] = useState({ title: '', description: '', assigned_to: '', deadline: '' });
  const [reviewComment, setReviewComment] = useState('');
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  const [meetingForm, setMeetingForm] = useState({ title: '', description: '', date_time: '', duration_minutes: 30, join_url: '' });

  const [chatInput, setChatInput] = useState('');

  // AI recommendations
  const [aiLeaveAdvice, setAiLeaveAdvice] = useState<string | null>(null);
  const [aiLeaveLoading, setAiLeaveLoading] = useState(false);
  const [aiTaskAdvice, setAiTaskAdvice] = useState<string | null>(null);
  const [aiTaskLoading, setAiTaskLoading] = useState(false);
  const [aiBurnoutAdvice, setAiBurnoutAdvice] = useState<string | null>(null);
  const [aiBurnoutLoading, setAiBurnoutLoading] = useState(false);

  // Authentication check and load data
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) {
          router.push('/frontend/login?role=LEAD');
          throw new Error('Unauthenticated');
        }
        return res.json();
      })
      .then((data) => {
        if (data.user.role !== 'LEAD' && data.user.role !== 'TEAM_LEAD') {
          router.push('/frontend/login?role=LEAD');
        } else {
          setUser(data.user);
        }
      })
      .catch(() => {
        setLoading(false);
      });
  }, [router]);

  // Load datasets when user details are retrieved
  useEffect(() => {
    if (user) {
      loadDashboardData();
      
      // Setup chat polling or retrieve initial list
      const chatInterval = setInterval(() => {
        loadChatMessages();
      }, 5000);

      return () => clearInterval(chatInterval);
    }
  }, [user]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch Employees
      const empRes = await fetch('/api/employees');
      const empData = await empRes.json();
      setEmployees(empData.employees || []);

      // Fetch Tasks
      const tasksRes = await fetch('/api/tasks');
      const tasksData = await tasksRes.json();
      setTasks(tasksData.tasks || []);

      // Fetch Leaves
      const leavesRes = await fetch('/api/leaves');
      const leavesData = await leavesRes.json();
      setLeaves(leavesData.leaves || []);

      // Fetch Attendance
      const attRes = await fetch('/api/attendance', { credentials: 'include', cache: 'no-store' });
      const attData = attRes.ok ? await attRes.json().catch(() => ({})) : {};
      setAttendance(attData.attendance || []);

      // Fetch Announcements
      const annRes = await fetch('/api/announcements', { credentials: 'include', cache: 'no-store' });
      const annData = annRes.ok ? await annRes.json().catch(() => ({})) : {};
      setAnnouncements(annData.announcements || []);

      // Fetch Chat
      await loadChatMessages();

      // Mock static meetings lists
      setMeetings([
        { id: 1, title: 'Sprint Retrospective', description: 'Review sprint deliverables', date_time: '2026-07-20T10:00:00Z', duration_minutes: 45, join_url: 'https://meet.google.com/xyz-abc' },
        { id: 2, title: 'Three.js Visual Tuning', description: 'Tuning WebGPU shader bloom properties', date_time: '2026-07-22T14:30:00Z', duration_minutes: 30, join_url: 'https://meet.google.com/abc-xyz' }
      ]);

    } catch (err) {
      console.error('Error fetching lead data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadChatMessages = async () => {
    try {
      const chatRes = await fetch('/api/chat', { credentials: 'include', cache: 'no-store' });
      const chatData = chatRes.ok ? await chatRes.json().catch(() => ({})) : {};
      setChatMessages(chatData.messages || []);
    } catch (err) {
      console.error('Error polling chat:', err);
    }
  };

  useEffect(() => {
    if (activeTab !== 'chat') return;
    loadChatMessages();
    const interval = setInterval(loadChatMessages, 3000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('sems_user');
    router.push('/frontend/login?role=LEAD');
  };

  // Register Employee
  const handleEmpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratedEmp(null);
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...empForm,
        team_name: (user as any)?.team_name || null,
        department: (user as any)?.department || 'Engineering'
      }),
    });

    const data = await res.json();
    if (res.ok) {
      setGeneratedEmp(data.generated);
      setEmpForm({ name: '', email: '', designation: '', password: '' });
      loadDashboardData();
    } else {
      alert(data.error || 'Failed to create employee');
    }
  };

  // Delete Employee Permanently (requires typing exact employee name)
  const handleConfirmDeleteEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    const expectedName = `${deleteTarget.first_name || ''} ${deleteTarget.last_name || ''}`.trim();
    if (confirmDeleteName.trim() !== expectedName) {
      alert(`Please type "${expectedName}" exactly to confirm permanent deletion.`);
      return;
    }
    setActionBusy(true);
    try {
      const empId = deleteTarget.emp_id || deleteTarget.employee_id;
      const res = await fetch(`/api/employees/${empId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to delete employee.');
        return;
      }
      alert(data.message || `Deleted "${expectedName}" permanently.`);
      setDeleteTarget(null);
      setConfirmDeleteName('');
      loadDashboardData();
    } finally {
      setActionBusy(false);
    }
  };

  // Reset Employee Password
  const handleResetEmployeePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newEmpPassword.length < 6) {
      alert('New password must be at least 6 characters long.');
      return;
    }
    setActionBusy(true);
    try {
      const empId = resetTarget.emp_id || resetTarget.employee_id;
      const res = await fetch(`/api/employees/${empId}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newEmpPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to reset password.');
        return;
      }
      alert(data.message || `Password reset successfully for ${empId}.`);
      setResetTarget(null);
      setNewEmpPassword('');
    } finally {
      setActionBusy(false);
    }
  };

  // Create Task
  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskForm),
    });

    if (res.ok) {
      setTaskForm({ title: '', description: '', assigned_to: '', deadline: '' });
      loadDashboardData();
      alert('Task created and employee notified.');
    } else {
      alert('Failed to assign task.');
    }
  };

  // Process Task Review (Approve/Reject)
  const processTaskReview = async (taskId: number, status: 'COMPLETED' | 'REVISION') => {
    // 1. Update task status
    const updateRes = await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: taskId, status }),
    });

    if (updateRes.ok) {
      // 2. Add review comment if provided
      if (reviewComment.trim()) {
        await fetch('/api/tasks/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ task_id: taskId, comment: `[Review Comment] ${reviewComment}` }),
        });
      }
      setReviewComment('');
      setSelectedTask(null);
      loadDashboardData();
      alert(`Task review completed: mark as ${status.toLowerCase()}`);
    } else {
      alert('Failed to update task review.');
    }
  };

  // Process Leave (Approve/Reject)
  const processLeave = async (leaveId: number, status: 'APPROVED' | 'REJECTED') => {
    const res = await fetch('/api/leaves', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: leaveId, status }),
    });

    if (res.ok) {
      loadDashboardData();
      setAiLeaveAdvice(null);
      alert(`Leave request ${status.toLowerCase()}`);
    } else {
      const data = await res.json();
      alert(data.error || 'Failed to update leave request.');
    }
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

  // AI recommendation calls
  const fetchLeaveAdvice = async (leaveId: number) => {
    setAiLeaveLoading(true);
    setAiLeaveAdvice(null);
    try {
      const res = await fetch(`/api/ai?action=leave_recommendation&leaveId=${leaveId}`);
      const data = await res.json();
      setAiLeaveAdvice(data.recommendation);
    } catch {
      setAiLeaveAdvice('Unable to generate AI Leave advice.');
    } finally {
      setAiLeaveLoading(false);
    }
  };

  const fetchTaskAdvice = async (empId: number) => {
    setAiTaskLoading(true);
    setAiTaskAdvice(null);
    try {
      const res = await fetch(`/api/ai?action=task_recommendation&employeeId=${empId}`);
      const data = await res.json();
      setAiTaskAdvice(data.recommendation);
    } catch {
      setAiTaskAdvice('Unable to generate AI task recommendations.');
    } finally {
      setAiTaskLoading(false);
    }
  };

  const runBurnoutCheck = async () => {
    setAiBurnoutLoading(true);
    setAiBurnoutAdvice(null);
    try {
      const res = await fetch('/api/ai?action=burnout_detection');
      const data = await res.json();
      setAiBurnoutAdvice(data.analysis);
    } catch {
      setAiBurnoutAdvice('Failed to complete team burnout audit.');
    } finally {
      setAiBurnoutLoading(false);
    }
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

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-[#f3f4f6] flex flex-col md:flex-row">
      
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-[#111115] border-r border-white/5 flex flex-col justify-between p-6">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter">
              I
            </div>
            <span className="font-extrabold text-lg tracking-wider text-white">INNOVTRIX TEAM</span>
          </div>

          <nav className="flex flex-col gap-2">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'overview' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <BarChart3 size={18} /> Team Overview
            </button>
            <button
              onClick={() => setActiveTab('employees')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'employees' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Users size={18} /> Manage Team
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'tasks' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileText size={18} /> Sprint Tasks
            </button>
            <button
              onClick={() => setActiveTab('leaves')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'leaves' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Calendar size={18} /> Approve Leaves
            </button>
            <button
              onClick={() => setActiveTab('attendance')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'attendance' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Clock size={18} /> Attendance Logs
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
              onClick={() => setActiveTab('announcements')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'announcements' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Award size={18} /> Announcements
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-white/5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-600/10 border border-red-500/30 flex items-center justify-center font-bold text-red-500 text-sm">
              TL
            </div>
            <div>
              <div className="text-sm font-bold text-white">{(user as any)?.full_name || (user as any)?.name || 'Alex Riviera'}</div>
              <div className="text-[10px] text-purple-400 font-mono font-bold">Registration ID: {(user as any)?.team_lead_id || (user as any)?.id || 'TL0001'}</div>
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

      {/* Main content area */}
      <main className="flex-1 p-6 md:p-10 space-y-8 overflow-y-auto max-h-screen">
        
        {/* Tab 1: Team Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass p-6 rounded-2xl border border-purple-500/20 bg-purple-950/10">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                    {(user as any)?.team_name ? `${(user as any).team_name} Overview` : 'Team Overview'}
                  </h1>
                  <span className="text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2.5 py-0.5 rounded-full font-semibold">
                    Team Lead
                  </span>
                </div>
                <p className="text-gray-400 text-sm mt-1">
                  Logged in as <span className="text-white font-medium">{(user as any)?.full_name || (user as any)?.name || 'Team Lead'}</span>
                </p>
              </div>
              <div className="bg-[#111115] border border-white/10 px-4 py-2.5 rounded-xl flex items-center gap-3">
                <div className="text-right">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Registration ID</div>
                  <div className="text-lg font-mono font-bold text-purple-400">{(user as any)?.team_lead_id || (user as any)?.id || 'TL0001'}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Team Members</span>
                <div className="text-3xl font-extrabold text-white mt-1">{employees.length}</div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Tasks Closed</span>
                <div className="text-3xl font-extrabold text-white mt-1">
                  {tasks.filter(t => t.status === 'COMPLETED').length}
                </div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-medium">Pending Review</span>
                <div className="text-3xl font-extrabold text-amber-500 mt-1">
                  {tasks.filter(t => t.status === 'REVIEW').length}
                </div>
              </div>
              <div className="glass p-6 rounded-2xl border-purple-500/20">
                <span className="text-purple-400 text-xs uppercase font-medium">Daily Presence</span>
                <div className="text-3xl font-extrabold text-purple-400 mt-1">100%</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Review requests */}
              <div className="glass p-6 rounded-2xl space-y-4">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <AlertTriangle size={18} className="text-amber-500" />
                  Needs Review
                </h3>
                <div className="space-y-3">
                  {tasks.filter(t => t.status === 'REVIEW').length === 0 ? (
                    <p className="text-xs text-gray-500">All task submissions are up to date.</p>
                  ) : (
                    tasks.filter(t => t.status === 'REVIEW').map(task => (
                      <div key={task.id} className="p-4 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-white text-sm">{task.title}</h4>
                          <p className="text-xs text-gray-400">Assigned: {task.assignee_first_name} {task.assignee_last_name}</p>
                        </div>
                        <button 
                          onClick={() => { setSelectedTask(task); setActiveTab('tasks'); }}
                          className="py-1 px-3 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-all"
                        >
                          Review
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Leave approvals */}
              <div className="glass p-6 rounded-2xl space-y-4">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <Calendar size={18} className="text-red-500" />
                  Pending Leaves
                </h3>
                <div className="space-y-3">
                  {leaves.filter(l => l.status === 'PENDING').length === 0 ? (
                    <p className="text-xs text-gray-500">No pending leave applications.</p>
                  ) : (
                    leaves.filter(l => l.status === 'PENDING').map(leave => (
                      <div key={leave.id} className="p-4 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-white text-sm">{leave.first_name} {leave.last_name}</h4>
                          <p className="text-xs text-gray-400">{leave.type} leave • {leave.reason}</p>
                        </div>
                        <button 
                          onClick={() => { setActiveTab('leaves'); }}
                          className="py-1 px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg text-xs font-semibold"
                        >
                          View
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Manage Employees */}
        {activeTab === 'employees' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Your Team Members</h1>
              <div className="glass rounded-2xl overflow-hidden border border-white/5">
                <table className="w-full border-collapse text-left text-sm text-gray-400">
                  <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                    <tr>
                      <th className="px-6 py-4">Emp ID</th>
                      <th className="px-6 py-4">Name</th>
                      <th className="px-6 py-4">Designation</th>
                      <th className="px-6 py-4">Total Leave Taken</th>
                      <th className="px-6 py-4">AI Recs</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {employees.map((emp) => {
                      const empFullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim();
                      const totalLeaveTaken = leaves
                        .filter((l) => (l.employee_id === emp.emp_id || l.employee_id === emp.employee_id) && String(l.status || '').toUpperCase() === 'APPROVED')
                        .reduce((sum, l) => {
                          if (!l.start_date || !l.end_date) return sum + 1;
                          const diff = Math.floor((new Date(l.end_date).getTime() - new Date(l.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1;
                          return sum + Math.max(1, diff);
                        }, 0);
                      return (
                      <tr key={emp.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-bold text-white">{emp.emp_id}</td>
                        <td className="px-6 py-4 text-white font-medium">{empFullName}</td>
                        <td className="px-6 py-4">{emp.designation}</td>
                        <td className="px-6 py-4">{totalLeaveTaken} Days</td>
                        <td className="px-6 py-4">
                          <button 
                            onClick={() => fetchTaskAdvice(emp.id)}
                            className="p-1.5 bg-red-600/10 hover:bg-red-600/20 text-red-500 rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                          >
                            <Sparkles size={12} /> Suggest Task
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(emp);
                                setNewEmpPassword('');
                              }}
                              title="Reset Account Password"
                              className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg text-xs inline-flex items-center gap-1 transition-colors"
                            >
                              <KeyRound size={12} /> Reset Password
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget(emp);
                                setConfirmDeleteName('');
                              }}
                              title={`Delete ${empFullName} Permanently`}
                              className="p-1.5 bg-red-600/10 hover:bg-red-600/20 text-red-400 rounded-lg text-xs inline-flex items-center gap-1 transition-colors"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Task advice box */}
              {aiTaskAdvice && (
                <div className="glass p-6 rounded-2xl border border-red-500/20 space-y-3 relative overflow-hidden">
                  <h4 className="font-bold text-white flex items-center gap-2">
                    <Sparkles size={16} className="text-red-500" />
                    AI Task Recommender Recommendations
                  </h4>
                  <pre className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed font-sans">{aiTaskAdvice}</pre>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg">Add Employee to Team</h3>
                <form onSubmit={handleEmpSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Name (Required)</label>
                    <input 
                      required 
                      type="text" 
                      placeholder="e.g. John Doe"
                      value={empForm.name}
                      onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Mail / Email (Required)</label>
                    <input 
                      required 
                      type="email" 
                      placeholder="e.g. john@gmail.com"
                      value={empForm.email}
                      onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Designation (Required)</label>
                    <input 
                      required 
                      type="text" 
                      placeholder="e.g. Frontend Developer"
                      value={empForm.designation}
                      onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Password (Required)</label>
                    <input 
                      required 
                      type="password" 
                      placeholder="e.g. @emp10000"
                      value={empForm.password}
                      onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-bold transition-all">
                    Register Employee & Generate Creds
                  </button>
                </form>

                {generatedEmp && (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-2 mt-4">
                    <h4 className="text-emerald-400 text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle size={14} /> Employee Generated:
                    </h4>
                    <div className="text-xs space-y-1 font-mono text-gray-300">
                      <div>Employee ID: {generatedEmp.empId}</div>
                      <div>Username: {generatedEmp.email}</div>
                      <div>Password: {generatedEmp.password}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Sprint Tasks */}
        {activeTab === 'tasks' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Sprint Deliverables</h1>
              
              {selectedTask && (
                <div className="glass p-6 rounded-2xl border border-amber-500/20 space-y-4">
                  <div>
                    <span className="text-[10px] bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded-full font-bold">SUBMISSION REVIEW</span>
                    <h3 className="text-xl font-bold text-white mt-2">{selectedTask.title}</h3>
                    <p className="text-xs text-gray-400 mt-1">{selectedTask.description}</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Review / Revision comments</label>
                    <textarea 
                      rows={3} 
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Comment for revision block details..."
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none"
                    ></textarea>
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => processTaskReview(selectedTask.id, 'REVISION')}
                      className="flex-1 py-2 bg-red-600/10 hover:bg-red-600/20 text-red-500 border border-red-500/20 rounded-xl text-xs font-bold transition-colors"
                    >
                      Request Revision
                    </button>
                    <button 
                      onClick={() => processTaskReview(selectedTask.id, 'COMPLETED')}
                      className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      Approve & Complete
                    </button>
                  </div>
                </div>
              )}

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
                      <span>Assignee: {task.assignee_first_name} {task.assignee_last_name}</span>
                      <span>Progress: {task.progress}%</span>
                      <span>Deadline: {task.deadline ? new Date(task.deadline).toLocaleDateString() : '—'}</span>
                    </div>

                    <div className="mt-3 border-t border-white/5 pt-3 space-y-2">
                      <div className="text-[10px] text-gray-400 uppercase font-semibold">Attached Files &amp; Photos</div>
                      {Array.isArray(task.attachments) && task.attachments.filter(Boolean).length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {task.attachments.filter(Boolean).map((f: any, idx: number) => {
                            const isImg =
                              String(f.mime_type || '').startsWith('image/') ||
                              /\.(png|jpe?g|gif|webp|bmp)$/i.test(String(f.file_name || f.file_url || ''));
                            return (
                              <a
                                key={f.id || idx}
                                href={f.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-2 p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-red-400 hover:text-red-300 transition-colors"
                              >
                                {isImg && (
                                  <img
                                    src={f.file_url}
                                    alt={f.file_name}
                                    className="w-10 h-10 object-cover rounded border border-white/10"
                                  />
                                )}
                                <span className="truncate max-w-[180px]">{f.file_name}</span>
                              </a>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-500 italic">No files or photos attached yet.</p>
                      )}
                    </div>

                    {Array.isArray(task.comments) && task.comments.filter(Boolean).length > 0 && (
                      <div className="mt-3 border-t border-white/5 pt-3 space-y-2">
                        <div className="text-[10px] text-gray-400 uppercase font-semibold">Employee Work Updates</div>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {task.comments.filter(Boolean).map((c: any, idx: number) => (
                            <div key={c.id || idx} className="p-2 bg-white/5 rounded-lg border border-white/5 text-xs">
                              <span className="font-bold text-white text-[10px]">{c.first_name || c.author || c.email || 'User'} ({c.role}): </span>
                              <span className="text-gray-300">{c.comment}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg">Assign New Task</h3>
                <form onSubmit={handleTaskSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Task Title</label>
                    <input 
                      required 
                      type="text" 
                      value={taskForm.title}
                      onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Assign Employee</label>
                    <select 
                      required 
                      value={taskForm.assigned_to}
                      onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                    >
                      <option value="">Select Assignee</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Deadline</label>
                    <input 
                      required 
                      type="date" 
                      value={taskForm.deadline}
                      onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Task Details</label>
                    <textarea 
                      rows={3} 
                      value={taskForm.description}
                      onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none" 
                    />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-bold transition-all">
                    Assign Sprint Task
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Leave Approvals */}
        {activeTab === 'leaves' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Leave Requests</h1>
              <div className="space-y-4">
                {leaves.map((leave) => (
                  <div key={leave.id} className="glass p-6 rounded-2xl space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-white text-lg">{leave.first_name} {leave.last_name} <span className="text-xs font-mono text-gray-500">({leave.employee_id})</span></h4>
                        <p className="text-xs text-gray-400 mt-1">
                          {leave.type} leave requested: {new Date(leave.start_date).toLocaleDateString()} to {new Date(leave.end_date).toLocaleDateString()}
                          {leave.days ? ` (${leave.days} day${leave.days > 1 ? 's' : ''})` : ''}
                        </p>
                        <div className="mt-2 inline-flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 font-semibold">
                            Already taken this month: {leave.monthly_leave_taken ?? 0} Day{(leave.monthly_leave_taken ?? 0) === 1 ? '' : 's'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300">
                            Total leave taken: {leave.total_leave_taken ?? 0} Day{(leave.total_leave_taken ?? 0) === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-300 font-serif italic mt-2">"{leave.reason}"</p>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase ${
                        leave.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400' :
                        leave.status === 'REJECTED' ? 'bg-red-500/10 text-red-400' :
                        'bg-amber-500/10 text-amber-500'
                      }`}>
                        {leave.status}
                      </span>
                    </div>

                    {leave.status === 'PENDING' && (
                      <div className="flex gap-3 border-t border-white/5 pt-4">
                        <button 
                          onClick={() => fetchLeaveAdvice(leave.id)}
                          className="py-1.5 px-3 bg-red-600/10 hover:bg-red-600/20 text-red-500 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Sparkles size={12} /> AI Recommendation
                        </button>
                        <button 
                          onClick={() => processLeave(leave.id, 'REJECTED')}
                          className="py-1.5 px-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg text-xs font-semibold ml-auto"
                        >
                          Reject
                        </button>
                        <button 
                          onClick={() => processLeave(leave.id, 'APPROVED')}
                          className="py-1.5 px-4 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold"
                        >
                          Approve
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <Bot size={18} className="text-red-500" />
                  AI Leave Assistant
                </h3>
                {aiLeaveLoading ? (
                  <div className="text-center py-6 text-xs text-gray-500 animate-pulse">Running resource checks...</div>
                ) : aiLeaveAdvice ? (
                  <div className="p-4 bg-white/5 border border-white/5 rounded-xl text-xs leading-relaxed text-gray-300 font-sans whitespace-pre-wrap">
                    {aiLeaveAdvice}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 text-center py-6">Select "AI Recommendation" on a pending request to run resource-conflict audits.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Attendance Logs */}
        {activeTab === 'attendance' && (
          <div className="space-y-6">
            <h1 className="text-3xl font-extrabold text-white">Daily Team Attendance Logs</h1>
            <div className="glass rounded-2xl overflow-hidden border border-white/5">
              <table className="w-full border-collapse text-left text-sm text-gray-400">
                <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Employee</th>
                    <th className="px-6 py-4">Check In</th>
                    <th className="px-6 py-4">Check Out</th>
                    <th className="px-6 py-4">Hours</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {attendance.map((log) => (
                    <tr key={log.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 font-bold text-white">
                        {new Date(log.date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-white font-medium">{log.first_name} {log.last_name}</td>
                      <td className="px-6 py-4">{log.check_in ? new Date(log.check_in).toLocaleTimeString() : '—'}</td>
                      <td className="px-6 py-4">{log.check_out ? new Date(log.check_out).toLocaleTimeString() : '—'}</td>
                      <td className="px-6 py-4">{log.working_hours != null ? `${log.working_hours} hrs` : '0.00 hrs'}</td>
                      <td className="px-6 py-4">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          log.status === 'PRESENT' || log.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400' :
                          log.status === 'COMPLETED' ? 'bg-sky-500/10 text-sky-400' :
                          'bg-red-500/10 text-red-500'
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
        )}

        {/* Tab 6: Team Chat */}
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
                placeholder="Share code snippet, check in update, task roadblocks..."
                className="flex-1 bg-[#0a0a0b] border border-white/10 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
              <button type="submit" className="p-2.5 bg-red-600 hover:bg-red-500 rounded-xl text-white transition-colors">
                <Send size={16} />
              </button>
            </form>
          </div>
        )}

        {/* Tab 7: Meetings */}
        {activeTab === 'meetings' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Scheduled Team Meetings</h1>
              <div className="space-y-4">
                {meetings.map((meeting) => (
                  <div key={meeting.id} className="glass p-6 rounded-2xl space-y-3 flex justify-between items-center">
                    <div className="space-y-1">
                      <h3 className="font-bold text-white text-lg">{meeting.title}</h3>
                      <p className="text-xs text-gray-400">{meeting.description}</p>
                      <div className="flex gap-4 text-xs text-gray-500 pt-2 items-center">
                        <span className="flex items-center gap-1"><Clock size={12} /> {meeting.duration_minutes} Mins</span>
                        <span>•</span>
                        <span>{new Date(meeting.date_time).toLocaleString()}</span>
                      </div>
                    </div>
                    <a 
                      href={meeting.join_url} 
                      target="_blank"
                      className="py-2 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:scale-105"
                    >
                      <Video size={14} /> Join Video
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg">Schedule Sprint Meeting</h3>
                <form onSubmit={(e) => { e.preventDefault(); alert('Meeting scheduled.'); }} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Title</label>
                    <input required type="text" className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Date & Time</label>
                    <input required type="datetime-local" className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Video Link (Google Meet/Teams)</label>
                    <input required type="url" placeholder="https://meet.google.com/..." className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-bold transition-colors">
                    Schedule Call
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

      {/* Announcements Tab */}
      {activeTab === 'announcements' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white">Announcements</h1>
            <p className="text-gray-400 text-sm mt-1">Company broadcasts and targeted messages from your HR administrator.</p>
          </div>
          {announcements.length === 0 ? (
            <div className="glass p-12 rounded-2xl text-center text-gray-500 border border-white/5 text-sm">
              No announcements available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {announcements.map((a: any) => {
                const isImg =
                  String(a.mime_type || '').startsWith('image/') ||
                  /\.(png|jpe?g|gif|webp|bmp)$/i.test(String(a.file_name || a.file_url || ''));
                return (
                  <div key={a.id} className="glass p-6 rounded-2xl space-y-4 border border-white/5">
                    <div className="flex justify-between items-center text-xs text-gray-500 gap-2">
                      <span className="bg-red-500/10 text-red-400 px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px]">
                        {a.target_label || a.target_role || 'ANNOUNCEMENT'}
                      </span>
                      <span>{new Date(a.created_at).toLocaleString()}</span>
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
                            <FileText size={12} /> {a.file_name || 'Download File'}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      </main>

      {/* Delete Employee Permanently Modal */}
      {deleteTarget && (() => {
        const expectedName = `${deleteTarget.first_name || ''} ${deleteTarget.last_name || ''}`.trim();
        const matches = confirmDeleteName.trim() === expectedName;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <form
              onSubmit={handleConfirmDeleteEmployee}
              className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[#0d0f14] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Trash2 size={18} className="text-red-500" />
                    Delete Permanently (&ldquo;{expectedName}&rdquo;)
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    This action permanently deletes <span className="text-white font-semibold">{deleteTarget.emp_id || deleteTarget.employee_id}</span> and cannot be undone.
                  </p>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] text-gray-400 uppercase font-semibold">
                  Enter &ldquo;<span className="text-white">{expectedName}</span>&rdquo; to confirm delete
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  placeholder={expectedName}
                  value={confirmDeleteName}
                  onChange={(e) => setConfirmDeleteName(e.target.value)}
                  className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setConfirmDeleteName('');
                  }}
                  className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!matches || actionBusy}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {actionBusy ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Reset Employee Password Modal */}
      {resetTarget && (() => {
        const empName = `${resetTarget.first_name || ''} ${resetTarget.last_name || ''}`.trim();
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <form
              onSubmit={handleResetEmployeePassword}
              className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#0d0f14] p-6 space-y-4 shadow-2xl"
            >
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound size={18} className="text-amber-400" />
                  Reset Account Password
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Set a new password for <span className="text-white font-semibold">{empName}</span> ({resetTarget.emp_id || resetTarget.employee_id}).
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] text-gray-400 uppercase font-semibold">
                  New Password (min 6 characters)
                </label>
                <input
                  required
                  autoFocus
                  minLength={6}
                  type="password"
                  placeholder="Enter new password"
                  value={newEmpPassword}
                  onChange={(e) => setNewEmpPassword(e.target.value)}
                  className="w-full bg-[#111115] border border-white/10 focus:border-amber-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(null);
                    setNewEmpPassword('');
                  }}
                  className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newEmpPassword.length < 6 || actionBusy}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {actionBusy ? 'Updating...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
