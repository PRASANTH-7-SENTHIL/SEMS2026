'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { 
  Building, Users, Briefcase, Award, FileText, Bot, LogOut, Plus, 
  Trash2, Edit3, ShieldAlert, Sparkles, Send, CheckCircle, BarChart3, TrendingUp,
  CheckSquare, FolderOpen, Folder, Upload, Eye, EyeOff, UserCheck, Menu, X
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line 
} from 'recharts';

interface User {
  id: string;
  email: string;
  role: string;
  name?: string;
  employeeDetails: {
    first_name: string;
    last_name: string;
    designation: string;
  } | null;
}

export default function HRDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'departments' | 'teams' | 'leads' | 'employees' | 'announcements' | 'reports' | 'ai' | 'tasks' | 'files' | 'deleted'>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Stats State
  const [stats, setStats] = useState({
    employees: 0,
    departments: 0,
    teams: 0,
    attendance: 94,
    completedTasks: 0,
    pendingTasks: 0,
  });

  // DB Lists
  const [departments, setDepartments] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [employeesList, setEmployeesList] = useState<any[]>([]);
  const [tasksList, setTasksList] = useState<any[]>([]);
  const [filesList, setFilesList] = useState<any[]>([]);
  const [deletedLogs, setDeletedLogs] = useState<any[]>([]);

  // Form Modals / Input fields
  const [deptForm, setDeptForm] = useState({ id: '', name: '', description: '' });
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [teamForm, setTeamForm] = useState({
    id: '',
    name: '',
    department_id: '',
    lead_id: '',
    lead_full_name: '',
    lead_email: '',
    lead_password: '',
    lead_confirm_password: '',
    status: 'Active'
  });
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [leadForm, setLeadForm] = useState({ first_name: '', last_name: '', email: '', designation: '', team_id: '' });
  const [unifiedForm, setUnifiedForm] = useState({
    teamName: '',
    leadName: '',
    department: '',
    loginId: '',
    password: ''
  });
  const [showLeadPassword, setShowLeadPassword] = useState(false);
  const [generatedLead, setGeneratedLead] = useState<any | null>(null);
  const [showLeadRegisterModal, setShowLeadRegisterModal] = useState(false);
  
  // Tasks assignment
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigned_to: '',
    deadline: '',
    status: 'PENDING',
    progress: 0
  });
  const [showTaskModal, setShowTaskModal] = useState(false);

  // Upload utility
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  // Communications / Comments Broadcaster
  const [commForm, setCommForm] = useState({
    type: 'overall', // 'overall', 'team', 'lead', 'employee'
    message: '',
    target_id: '' // team_id, lead user_id, or employee user_id
  });
  const [commMsg, setCommMsg] = useState('');

  // AI Assistant Chat state
  const [aiChat, setAiChat] = useState<Array<{ role: 'User' | 'Assistant'; content: string }>>([
    { role: 'Assistant', content: 'Hello! I am your SEMS AI Agent. I can help analyze operational telemetry, draft monthly summaries, or analyze team burnout. How can I help you today?' }
  ]);
  const [aiMessage, setAiMessage] = useState('');
  const [aiChatLoading, setAiChatLoading] = useState(false);

  // AI Generated Report state
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [aiReportLoading, setAiReportLoading] = useState(false);

  // Authentication check and load data
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) {
          router.push('/frontend/login?role=HR');
          throw new Error('Unauthenticated');
        }
        return res.json();
      })
      .then((data) => {
        if (data.user.role !== 'HR') {
          router.push('/frontend/login?role=HR');
        } else {
          setUser(data.user);
          loadAllData();
        }
      })
      .catch(() => {
        setLoading(false);
      });
  }, [router]);

  const loadAllData = async () => {
    try {
      setLoading(true);
      // Load departments
      const deptsRes = await fetch('/api/departments');
      const deptsData = await deptsRes.json();
      setDepartments(deptsData.departments || []);

      // Load teams
      const teamsRes = await fetch('/api/teams');
      const teamsData = await teamsRes.json();
      const rawTeams = teamsData.teams || [];

      // Load leads
      const leadsRes = await fetch('/api/team-leads');
      const leadsData = await leadsRes.json();
      setLeads(leadsData.leads || []);

      // Load announcements
      const annRes = await fetch('/api/announcements');
      const annData = await annRes.json();
      setAnnouncements(annData.announcements || []);

      // Load employees
      const empsRes = await fetch('/api/employees');
      const empsData = await empsRes.json();
      const allEmps = empsData.employees || [];
      setEmployeesList(allEmps);

      // Map teams with dynamic employee count (matching team name or team lead registration ID)
      const mappedTeams = rawTeams.map((team: any) => {
        const teamEmps = allEmps.filter((e: any) => {
          if (!e.team_name) return false;
          const empTeam = e.team_name.trim().toLowerCase();
          const cardName = (team.name || '').trim().toLowerCase();
          const cardLeadId = (team.lead_id || '').trim().toLowerCase();
          return empTeam === cardName || (cardLeadId && empTeam === cardLeadId);
        });
        return { ...team, employee_count: teamEmps.length };
      });
      setTeams(mappedTeams);

      // Load tasks
      const tasksRes = await fetch('/api/tasks');
      const tasksData = await tasksRes.json();
      const allTasks = tasksData.tasks || [];
      setTasksList(allTasks);

      // Load deleted audit logs
      const logsRes = await fetch('/api/deleted-logs');
      const logsData = await logsRes.json();
      setDeletedLogs(logsData.logs || []);

      const completed = allTasks.filter((t: any) => t.status === 'COMPLETED').length;
      const pending = allTasks.filter((t: any) => t.status !== 'COMPLETED').length;

      setStats({
        employees: allEmps.length,
        departments: deptsData.departments?.length || 0,
        teams: teamsData.teams?.length || 0,
        attendance: 100,
        completedTasks: completed,
        pendingTasks: pending,
      });
    } catch (err) {
      console.error('Error loading admin dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('sems_user');
    router.push('/frontend/login?role=HR');
  };

  // Departments CRUD
  const saveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = deptForm.id ? 'PUT' : 'POST';
    const res = await fetch('/api/departments', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(deptForm),
    });

    if (res.ok) {
      setDeptForm({ id: '', name: '', description: '' });
      setShowDeptModal(false);
      loadAllData();
    } else {
      const d = await res.json();
      alert(d.error || 'Failed to save department');
    }
  };

  const deleteDepartment = async (id: number) => {
    if (!confirm('Are you sure you want to delete this department?')) return;
    const res = await fetch(`/api/departments?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadAllData();
    } else {
      alert('Failed to delete department.');
    }
  };

  // Teams CRUD
  const saveTeam = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validations (only for new teams)
    if (!teamForm.id) {
      // 1. Password and Confirm Password match
      if (teamForm.lead_password !== teamForm.lead_confirm_password) {
        alert('Password and Confirm Password match check failed. They must be identical.');
        return;
      }

      // 2. Team Name is unique
      const isTeamNameExists = teams.some(t => t.name.toLowerCase().trim() === teamForm.name.toLowerCase().trim());
      if (isTeamNameExists) {
        alert('Team Name already exists. Please choose a unique name.');
        return;
      }

      // 3. Team Lead Login ID (Email) is unique (if provided)
      if (teamForm.lead_email) {
        const isEmailExists = leads.some(l => l.email && l.email.toLowerCase().trim() === teamForm.lead_email.toLowerCase().trim());
        if (isEmailExists) {
          alert('Team Lead Login ID (Email) already exists. Please choose a unique email.');
          return;
        }
      }
    }

    let leadId = teamForm.lead_id;

    // Create a new Team Lead if creating a new team
    if (!teamForm.id) {
      if (!teamForm.lead_full_name) {
        alert('Team Lead Full Name is required.');
        return;
      }
      if (!teamForm.lead_password) {
        alert('Password is required.');
        return;
      }

      // Split full name into first and last name
      const nameParts = teamForm.lead_full_name.trim().split(/\s+/);
      const first_name = nameParts[0];
      const last_name = nameParts.slice(1).join(' ') || 'Lead';

      try {
        const leadRes = await fetch('/api/team-leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            first_name,
            last_name,
            email: teamForm.lead_email || undefined,
            password: teamForm.lead_password,
            designation: 'Team Lead',
            department_id: teamForm.department_id ? parseInt(teamForm.department_id, 10) : null
          }),
        });

        if (!leadRes.ok) {
          const d = await leadRes.json();
          alert('Failed to register Team Lead: ' + (d.error || 'Unknown error'));
          return;
        }

        const leadData = await leadRes.json();
        leadId = leadData.lead.user_id; // Extract the user_id from the response
      } catch (err) {
        console.error(err);
        alert('Error creating Team Lead.');
        return;
      }
    }

    const payload = {
      id: teamForm.id,
      name: teamForm.name,
      department_id: teamForm.department_id,
      lead_id: leadId,
      status: teamForm.status
    };

    const method = teamForm.id ? 'PUT' : 'POST';
    const res = await fetch('/api/teams', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      if (!teamForm.id) {
        alert('Team and Team Lead account created successfully.');
      } else {
        alert('Team updated successfully.');
      }
      setTeamForm({
        id: '',
        name: '',
        department_id: '',
        lead_id: '',
        lead_full_name: '',
        lead_email: '',
        lead_password: '',
        lead_confirm_password: '',
        status: 'Active'
      });
      setShowTeamModal(false);
      loadAllData();
    } else {
      const d = await res.json();
      alert(d.error || 'Failed to save team');
    }
  };

  const deleteTeam = async (id: number) => {
    if (!confirm('Are you sure you want to delete this team? This will completely delete both the team and its associated Team Lead.')) return;
    const res = await fetch(`/api/teams?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setTeams((prev) => prev.filter((t) => t.id !== id && t.team_id !== id));
      await loadAllData();
    } else {
      alert('Failed to delete team.');
    }
  };

  const deleteLead = async (leadId: string) => {
    if (!confirm('Are you sure you want to delete this team lead? (Note: This will delete only the Team Lead account, leaving the team intact.)')) return;
    const res = await fetch(`/api/team-leads?id=${leadId}`, { method: 'DELETE' });
    if (res.ok) {
      setLeads((prev) => prev.filter((l) => l.team_lead_id !== leadId && String(l.id) !== String(leadId)));
      await loadAllData();
    } else {
      alert('Failed to delete Team Lead.');
    }
  };

  // Unified Team and Team Lead registration
  const handleUnifiedRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratedLead(null);

    const res = await fetch('/api/teams/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        team_name: unifiedForm.teamName,
        full_name: unifiedForm.leadName,
        login_id: unifiedForm.loginId,
        email: unifiedForm.loginId,
        password: unifiedForm.password,
        confirm_password: unifiedForm.password,
        department: unifiedForm.department,
        status: 'Active'
      }),
    });

    const data = await res.json();
    if (res.ok) {
      setGeneratedLead(data.teamLead);
      alert(`Team and Team Lead account created successfully!\nRegistration ID: ${data.teamLead?.team_lead_id || 'Created'}`);
      setUnifiedForm({ teamName: '', leadName: '', department: '', loginId: '', password: '' });
      loadAllData();
    } else {
      alert(data.error || 'Failed to register team & team lead.');
    }
  };



  // Targeted Comments / Broadcaster
  const handleCommSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommMsg('');
    if (!commForm.message || !commForm.message.trim()) {
      alert('Please enter a comment.');
      return;
    }

    try {
      if (commForm.type === 'overall') {
        const res = await fetch('/api/announcements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'HR Broadcast Alert', content: commForm.message, target_role: 'ALL' }),
        });
        if (res.ok) {
          setCommMsg('Overall broadcast announcement published!');
          setCommForm({ type: 'overall', message: '', target_id: '' });
          loadAllData();
        } else {
          alert('Failed to publish broadcast announcement.');
        }
      } 
      else if (commForm.type === 'team') {
        if (!commForm.target_id) {
          alert('Please select a target team.');
          return;
        }
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `[HR Admin Comment]: ${commForm.message}`, teamId: commForm.target_id }),
        });
        if (res.ok) {
          setCommMsg('Comment posted to team chat successfully!');
          setCommForm({ type: 'overall', message: '', target_id: '' });
        } else {
          alert('Failed to post comment to team chat.');
        }
      } 
      else if (commForm.type === 'lead' || commForm.type === 'employee') {
        if (!commForm.target_id) {
          alert('Please select a target recipient.');
          return;
        }
        const res = await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: commForm.target_id,
            title: 'HR Admin Direct Comment',
            message: commForm.message,
            type: 'ALERT',
            link: '#'
          }),
        });
        if (res.ok) {
          setCommMsg(`Direct comment sent successfully!`);
          setCommForm({ type: 'overall', message: '', target_id: '' });
        } else {
          alert('Failed to send direct comment.');
        }
      }
    } catch (err) {
      console.error(err);
      alert('Error sending communication.');
    }
  };

  // Assign Task from HR Dashboard
  const saveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.title || !taskForm.assigned_to || !taskForm.deadline) {
      alert('Please fill in Title, Assignee, and Deadline.');
      return;
    }

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskForm.title,
          description: taskForm.description,
          assigned_to: parseInt(taskForm.assigned_to, 10),
          deadline: taskForm.deadline,
          status: taskForm.status,
          progress: parseInt(taskForm.progress as any || 0, 10)
        })
      });

      if (res.ok) {
        setTaskForm({ title: '', description: '', assigned_to: '', deadline: '', status: 'PENDING', progress: 0 });
        setShowTaskModal(false);
        loadAllData();
        alert('Task assigned successfully!');
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to assign task');
      }
    } catch (err) {
      console.error(err);
      alert('Error assigning task');
    }
  };

  // Delete Employee
  const deleteEmployee = async (empId: string, empName: string) => {
    if (!confirm(`Are you sure you want to delete employee ${empName} (${empId})?`)) return;
    try {
      const res = await fetch(`/api/employees/${empId}`, { method: 'DELETE' });
      if (res.ok) {
        setEmployeesList((prev) => prev.filter((e) => e.emp_id !== empId));
        loadAllData();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to delete employee');
      }
    } catch (err) {
      console.error('Error deleting employee:', err);
    }
  };

  // File Upload trigger
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploadLoading(true);
    setUploadedUrl(null);
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'document');

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setUploadedUrl(data.url);
        setFilesList(prev => [{ name: file.name, url: data.url, type: file.type, uploaded_at: new Date() }, ...prev]);
        alert('File uploaded successfully!');
      } else {
        alert(data.error || 'Upload failed');
      }
    } catch (err) {
      console.error(err);
      alert('Upload failed');
    } finally {
      setUploadLoading(false);
    }
  };

  // CSV Report download trigger
  const triggerReportDownload = (type: string) => {
    window.open(`/api/reports?type=${type}&format=csv`, '_blank');
  };

  // AI chat call
  const sendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiMessage.trim()) return;

    const userMsg = aiMessage;
    setAiChat((prev) => [...prev, { role: 'User', content: userMsg }]);
    setAiMessage('');
    setAiChatLoading(true);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: aiChat }),
      });
      const data = await res.json();
      setAiChat((prev) => [...prev, { role: 'Assistant', content: data.response }]);
    } catch {
      alert('AI service is offline. Using default rule fallback.');
    } finally {
      setAiChatLoading(false);
    }
  };

  // AI report generator trigger
  const generateMonthlySummaryReport = async () => {
    setAiReportLoading(true);
    setAiReport(null);
    try {
      const res = await fetch('/api/ai?action=monthly_report&month=July+2026');
      const data = await res.json();
      setAiReport(data.report);
    } catch {
      alert('AI Monthly generation failed.');
    } finally {
      setAiReportLoading(false);
    }
  };

  // Recharts Chart Mock telemetry
  const chartData = [
    { name: 'Jan', performance: 88, attendance: 92 },
    { name: 'Feb', performance: 90, attendance: 93 },
    { name: 'Mar', performance: 89, attendance: 91 },
    { name: 'Apr', performance: 91, attendance: 94 },
    { name: 'May', performance: 93, attendance: 95 },
    { name: 'Jun', performance: 94, attendance: 94 },
  ];

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center">
        <div className="text-white text-lg font-mono tracking-widest animate-pulse">
          CONNECTING TO DATABASE...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-[#f3f4f6] flex flex-col md:flex-row relative">
      
      {/* Mobile top header bar */}
      <div className="md:hidden bg-[#111115] border-b border-white/5 p-4 flex items-center justify-between z-40 sticky top-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter">
            I
          </div>
          <span className="font-extrabold text-lg tracking-wider text-white">SEMS ADMIN</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 bg-white/5 border border-white/10 rounded-xl text-white hover:bg-white/10 transition-colors"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile overlay backdrop */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)} 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
        />
      )}

      {/* Sidebar navigation */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-72 md:w-64 bg-[#111115] border-r border-white/5 
        flex flex-col justify-between p-6 overflow-y-auto transition-transform duration-300 ease-in-out
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter">
                I
              </div>
              <span className="font-extrabold text-lg tracking-wider text-white">SEMS ADMIN</span>
            </div>
            <button 
              onClick={() => setMobileMenuOpen(false)} 
              className="md:hidden p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="flex flex-col gap-2">
            <button
              onClick={() => { setActiveTab('overview'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'overview' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <BarChart3 size={18} /> Overview
            </button>
            <button
              onClick={() => { setActiveTab('departments'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'departments' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Building size={18} /> Departments
            </button>
            <button
              onClick={() => { setActiveTab('teams'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'teams' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Users size={18} /> Teams
            </button>
            <button
              onClick={() => { setActiveTab('leads'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'leads' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Briefcase size={18} /> Team Leads
            </button>
            <button
              onClick={() => { setActiveTab('employees'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'employees' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <UserCheck size={18} /> Team Members
            </button>
            <button
              onClick={() => { setActiveTab('announcements'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'announcements' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Award size={18} /> Announcements
            </button>
            <button
              onClick={() => { setActiveTab('reports'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'reports' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileText size={18} /> Exports
            </button>
            <button
              onClick={() => { setActiveTab('tasks'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'tasks' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <CheckSquare size={18} /> Tasks
            </button>
            <button
              onClick={() => { setActiveTab('files'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'files' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FolderOpen size={18} /> Files & Media
            </button>
            <button
              onClick={() => { setActiveTab('deleted'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'deleted' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Trash2 size={18} /> Deleted IDs Log
            </button>
            <button
              onClick={() => { setActiveTab('ai'); setMobileMenuOpen(false); }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all border border-red-500/10 ${
                activeTab === 'ai' ? 'bg-red-600 text-white' : 'text-red-500 hover:bg-red-500/5'
              }`}
            >
              <Bot size={18} /> AI Assistant
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-white/5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-600/10 border border-red-500/30 flex items-center justify-center font-bold text-red-500 text-sm">
              HR
            </div>
            <div>
              <div className="text-sm font-bold text-white">{user?.name || 'Prasanth'}</div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider">HR Manager</div>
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

      {/* Main dashboard content area */}
      <main className="flex-1 p-6 md:p-10 space-y-8 overflow-y-auto max-h-screen">
        
        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Innovtrix Corporate Analytics</h1>
              <p className="text-gray-400 text-sm mt-1">Live metrics across departments, operational efficiency, and database statistics.</p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="glass p-6 rounded-2xl space-y-1">
                <span className="text-xs text-gray-400 uppercase font-medium">Headcount</span>
                <div className="text-3xl font-extrabold text-white">{stats.employees}</div>
              </div>
              <div className="glass p-6 rounded-2xl space-y-1">
                <span className="text-xs text-gray-400 uppercase font-medium">Departments</span>
                <div className="text-3xl font-extrabold text-white">{stats.departments}</div>
              </div>
              <div className="glass p-6 rounded-2xl space-y-1">
                <span className="text-xs text-gray-400 uppercase font-medium">Teams Organized</span>
                <div className="text-3xl font-extrabold text-white">{stats.teams}</div>
              </div>
              <div className="glass p-6 rounded-2xl space-y-1 border-red-500/20">
                <span className="text-red-500 text-xs uppercase font-bold tracking-wider">KPI Rating</span>
                <div className="text-3xl font-extrabold text-red-500">{stats.attendance}%</div>
              </div>
            </div>

            {/* Recharts Analytics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="glass p-6 rounded-2xl space-y-4">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <TrendingUp size={18} className="text-red-500" />
                  Monthly Performance Index
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="name" stroke="#6b7280" fontSize={12} />
                      <YAxis stroke="#6b7280" fontSize={12} />
                      <Tooltip contentStyle={{ backgroundColor: '#111115', border: '1px solid rgba(255,255,255,0.1)' }} />
                      <Line type="monotone" dataKey="performance" stroke="#dc2626" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass p-6 rounded-2xl space-y-4">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <Users size={18} className="text-purple-400" />
                  Average Attendance Telemetry
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="name" stroke="#6b7280" fontSize={12} />
                      <YAxis stroke="#6b7280" fontSize={12} />
                      <Tooltip contentStyle={{ backgroundColor: '#111115', border: '1px solid rgba(255,255,255,0.1)' }} />
                      <Bar dataKey="attendance" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Departments */}
        {activeTab === 'departments' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Department Management</h1>
                <p className="text-gray-400 text-sm mt-1">Organize operational departments across Innovtrix.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {departments.map((dept) => (
                <div key={dept.id} className="glass p-6 rounded-2xl flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold text-white">{dept.name}</h3>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => deleteDepartment(dept.id)}
                          className="p-2 bg-red-500/10 hover:bg-red-500/25 rounded-lg text-red-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-gray-400 leading-relaxed">{dept.description}</p>
                  </div>
                  <div className="flex gap-4 border-t border-white/5 pt-4 text-xs text-gray-500">
                    <span>Teams: {dept.team_count || 0}</span>
                    <span>Employees: {dept.employee_count || 0}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Department Modal */}
            {showDeptModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="glass p-8 rounded-2xl w-full max-w-md space-y-6 relative border border-white/10">
                  <h3 className="text-xl font-bold text-white">
                    {deptForm.id ? 'Edit Department' : 'Create Department'}
                  </h3>
                  <form onSubmit={saveDepartment} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Department Name</label>
                      <input 
                        required 
                        type="text" 
                        value={deptForm.name} 
                        onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Description</label>
                      <textarea 
                        rows={3} 
                        value={deptForm.description} 
                        onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none" 
                      />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button 
                        type="button" 
                        onClick={() => setShowDeptModal(false)}
                        className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-semibold border border-white/10"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold">
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Teams */}
        {activeTab === 'teams' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Team Management</h1>
                <p className="text-gray-400 text-sm mt-1">Organize operational sub-teams and assign departments.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {teams.map((team) => (
                <div key={team.id} className="glass p-6 rounded-2xl flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white">{team.name}</h3>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => deleteTeam(team.id)}
                          className="p-1 bg-red-500/10 hover:bg-red-500/25 rounded-md text-red-500"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <span className="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded-full font-bold uppercase">
                      {team.department_name}
                    </span>
                  </div>
                  <div className="border-t border-white/5 pt-4 text-xs text-gray-400 space-y-1">
                    <div>Lead: <span className="text-white font-medium">{team.lead_full_name || 'Unassigned'}</span></div>
                    <div>Registration ID: <span className="font-mono text-purple-400 font-bold">{team.lead_id || 'N/A'}</span></div>
                    <div>Teammates: {team.employee_count || 0}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Team Modal */}
            {showTeamModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="glass p-8 rounded-2xl w-full max-w-md space-y-6 relative border border-white/10">
                  <h3 className="text-xl font-bold text-white">
                    {teamForm.id ? 'Edit Team' : 'Create Team'}
                  </h3>
                  <form onSubmit={saveTeam} className="space-y-4">
                    {/* Team Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Name (Required)</label>
                      <input 
                        required 
                        type="text" 
                        value={teamForm.name} 
                        onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>

                    {/* Department */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Department (Required)</label>
                      <select 
                        required 
                        value={teamForm.department_id}
                        onChange={(e) => setTeamForm({ ...teamForm, department_id: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="">Select Department</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* For NEW Team: display registration fields for Team Lead */}
                    {!teamForm.id && (
                      <>
                        <div className="space-y-1">
                          <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Lead Full Name (Required)</label>
                          <input 
                            required 
                            type="text" 
                            placeholder="e.g. David Miller"
                            value={teamForm.lead_full_name}
                            onChange={(e) => setTeamForm({ ...teamForm, lead_full_name: e.target.value })}
                            className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Lead Email (Optional)</label>
                          <input 
                            type="email" 
                            placeholder="e.g. david.lead@gmail.com"
                            value={teamForm.lead_email}
                            onChange={(e) => setTeamForm({ ...teamForm, lead_email: e.target.value })}
                            className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-gray-400 uppercase font-semibold">Password (Required)</label>
                            <input 
                              required 
                              type="password" 
                              placeholder="Min 6 characters"
                              value={teamForm.lead_password}
                              onChange={(e) => setTeamForm({ ...teamForm, lead_password: e.target.value })}
                              className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-gray-400 uppercase font-semibold">Confirm Password (Required)</label>
                            <input 
                              required 
                              type="password" 
                              placeholder="Confirm password"
                              value={teamForm.lead_confirm_password}
                              onChange={(e) => setTeamForm({ ...teamForm, lead_confirm_password: e.target.value })}
                              className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {/* For EDITING Team: select existing lead */}
                    {teamForm.id && (
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Lead</label>
                        <select 
                          value={teamForm.lead_id}
                          onChange={(e) => setTeamForm({ ...teamForm, lead_id: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                        >
                          <option value="">Select Team Lead (Optional)</option>
                          {leads.map((l) => (
                            <option key={l.user_id} value={l.user_id}>{l.first_name} {l.last_name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Team Status */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Status</label>
                      <select 
                        value={teamForm.status}
                        onChange={(e) => setTeamForm({ ...teamForm, status: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button 
                        type="button" 
                        onClick={() => setShowTeamModal(false)}
                        className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-semibold border border-white/10"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold">
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Team Leads */}
        {activeTab === 'leads' && (
          <div className="space-y-6">
            {/* Header with Top-Right Register Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Registered Team Leads</h1>
                <p className="text-gray-400 text-sm mt-1">
                  Manage registered Team Leads and access credentials across your departments.
                </p>
              </div>
              <button
                onClick={() => setShowLeadRegisterModal(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-red-600/30 transition-all hover:scale-105 shrink-0"
              >
                <Plus size={16} /> Register Team & Lead
              </button>
            </div>

            {/* Full-width Registered Team Leads Table */}
            <div className="glass rounded-2xl overflow-x-auto border border-white/5 shadow-2xl">
              <table className="w-full border-collapse text-left text-sm text-gray-400">
                <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">LEAD ID</th>
                    <th className="px-6 py-4">NAME</th>
                    <th className="px-6 py-4">DESIGNATION</th>
                    <th className="px-6 py-4">TEAM ASSIGN</th>
                    <th className="px-6 py-4">ACTION</th>
                    <th className="px-6 py-4">EMAIL ID</th>
                    <th className="px-6 py-4">PASSWORD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 font-bold text-white">{lead.team_lead_id}</td>
                      <td className="px-6 py-4 text-white font-medium">{lead.full_name}</td>
                      <td className="px-6 py-4">{lead.designation || 'Team Lead'}</td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-bold bg-purple-500/10 text-purple-400 px-2.5 py-1 rounded-full">
                          {lead.team_name || 'No Team Assigned'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => deleteLead(lead.team_lead_id)}
                          className="p-1.5 bg-red-500/10 hover:bg-red-500/25 rounded-lg text-red-500 transition-colors"
                          title="Delete Team Lead login ID and account"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                      <td className="px-6 py-4 text-gray-300 font-mono text-xs">{lead.email || lead.login_id}</td>
                      <td className="px-6 py-4 text-emerald-400 font-mono text-xs font-bold">{lead.password || '@tl10000'}</td>
                    </tr>
                  ))}
                  {leads.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-gray-500 text-sm">
                        No team leads registered yet. Click "+ Register Team & Lead" at top-right to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Registration Modal Popup Dialog Box */}
            {showLeadRegisterModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
                <div className="glass max-w-md w-full p-6 rounded-3xl border border-white/15 space-y-5 shadow-2xl relative">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <h3 className="font-extrabold text-white text-lg flex items-center gap-2">
                      <Plus className="text-red-500" size={18} /> Register Team & Lead
                    </h3>
                    <button 
                      onClick={() => setShowLeadRegisterModal(false)}
                      className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/10"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <form onSubmit={async (e) => {
                    await handleUnifiedRegister(e);
                    setShowLeadRegisterModal(false);
                  }} className="space-y-4">
                    {/* Team Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Name (Required)</label>
                      <input 
                        required 
                        type="text" 
                        placeholder="e.g. Alpha Team"
                        value={unifiedForm.teamName}
                        onChange={(e) => setUnifiedForm({ ...unifiedForm, teamName: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>

                    {/* Team Lead Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Team Lead Name (Required)</label>
                      <input 
                        required 
                        type="text" 
                        placeholder="e.g. David Miller"
                        value={unifiedForm.leadName}
                        onChange={(e) => setUnifiedForm({ ...unifiedForm, leadName: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>

                    {/* Department Dropdown */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Department (Required)</label>
                      <select 
                        required 
                        value={unifiedForm.department}
                        onChange={(e) => setUnifiedForm({ ...unifiedForm, department: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="">Select Department</option>
                        <option value="Software Development">Software Development</option>
                        <option value="Quality Assurance (QA)">Quality Assurance (QA)</option>
                        <option value="DevOps & Cloud">DevOps & Cloud</option>
                        <option value="UI/UX Design">UI/UX Design</option>
                        <option value="Data Science & AI/ML">Data Science & AI/ML</option>
                        <option value="Cyber Security">Cyber Security</option>
                        <option value="Database Administration (DBA)">Database Administration (DBA)</option>
                        <option value="IT Support">IT Support</option>
                        <option value="Project Management (PMO)">Project Management (PMO)</option>
                        <option value="Business Analysis (BA)">Business Analysis (BA)</option>
                      </select>
                    </div>

                    {/* Login ID / Email */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Login ID (Email ID - Required)</label>
                      <input 
                        required 
                        type="email" 
                        placeholder="e.g. lead@gmail.com"
                        value={unifiedForm.loginId}
                        onChange={(e) => setUnifiedForm({ ...unifiedForm, loginId: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>

                    {/* Password with Eye icon toggle */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Password (Required)</label>
                      <div className="relative">
                        <input 
                          required 
                          type={showLeadPassword ? 'text' : 'password'} 
                          placeholder="Min 6 characters"
                          value={unifiedForm.password}
                          onChange={(e) => setUnifiedForm({ ...unifiedForm, password: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg pl-3 pr-10 py-2 text-sm text-white focus:outline-none" 
                        />
                        <button 
                          type="button" 
                          onClick={() => setShowLeadPassword(!showLeadPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                        >
                          {showLeadPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button 
                        type="button"
                        onClick={() => setShowLeadRegisterModal(false)}
                        className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-semibold border border-white/10"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-all">
                        Register Team & Lead
                      </button>
                    </div>
                  </form>

                  {generatedLead && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2 text-white">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                        <CheckCircle size={14} /> Team & Lead Created
                      </div>
                      <div className="text-xs space-y-1 text-gray-300">
                        <div>Registration ID: <span className="font-mono text-purple-400 font-bold">{generatedLead.team_lead_id}</span></div>
                        <div>Team Name: <span className="font-semibold text-white">{generatedLead.team_name}</span></div>
                        <div>Lead Name: <span className="text-white">{generatedLead.full_name}</span></div>
                        <div>Login ID: <span className="text-white font-mono">{generatedLead.login_id}</span></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4.5: Team Members (Employees) */}
        {activeTab === 'employees' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Registered Team Members</h1>
                <p className="text-gray-400 text-sm mt-1">
                  Live roster of team members added by Team Leads under your managed teams.
                </p>
              </div>
              <div className="text-xs text-gray-400 bg-white/5 border border-white/10 px-3.5 py-2 rounded-xl">
                Total Members: <span className="text-white font-bold">{employeesList.length}</span>
              </div>
            </div>

            <div className="glass rounded-2xl overflow-hidden border border-white/5">
              <table className="w-full border-collapse text-left text-sm text-gray-400">
                <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">Employee ID</th>
                    <th className="px-6 py-4">Full Name</th>
                    <th className="px-6 py-4">Email</th>
                    <th className="px-6 py-4">Assigned Team</th>
                    <th className="px-6 py-4">Department</th>
                    <th className="px-6 py-4">Designation</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {employeesList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-10 text-center text-gray-500 font-medium">
                        No team members registered yet. When a Team Lead adds a member, they appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    employeesList.map((emp) => (
                      <tr key={emp.emp_id || emp.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-bold text-white font-mono">{emp.emp_id}</td>
                        <td className="px-6 py-4 text-white font-medium">
                          {emp.first_name} {emp.last_name || ''}
                        </td>
                        <td className="px-6 py-4 text-gray-300 font-mono text-xs">{emp.email}</td>
                        <td className="px-6 py-4">
                          <span className="text-xs font-bold bg-purple-500/10 text-purple-400 px-2.5 py-1 rounded-full">
                            {emp.team_name || 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-gray-300">{emp.department || 'Engineering'}</td>
                        <td className="px-6 py-4 text-xs text-gray-300">{emp.designation || 'Software Engineer'}</td>
                        <td className="px-6 py-4">
                          <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full uppercase">
                            {emp.status || 'Active'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => deleteEmployee(emp.emp_id, `${emp.first_name} ${emp.last_name || ''}`)}
                            className="p-1.5 bg-red-500/10 hover:bg-red-500/25 rounded-lg text-red-500 transition-colors"
                            title="Delete Employee account"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 5: Announcements */}
        {activeTab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h1 className="text-3xl font-extrabold text-white">Announcements</h1>
              <div className="space-y-4">
                {announcements.map((a) => (
                  <div key={a.id} className="glass p-6 rounded-2xl space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded-full font-bold uppercase">
                        Target: {a.target_role}
                      </span>
                      <span className="text-xs text-gray-500">{new Date(a.created_at).toLocaleDateString()}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{a.title}</h3>
                    <p className="text-sm text-gray-400 leading-relaxed">{a.content}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl space-y-4 border border-white/10">
                <h3 className="font-bold text-white text-lg">Communication Hub</h3>
                {commMsg && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs">
                    {commMsg}
                  </div>
                )}
                <form onSubmit={handleCommSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Post Target Category</label>
                    <select 
                      value={commForm.type}
                      onChange={(e) => setCommForm({ ...commForm, type: e.target.value, target_id: '' })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                    >
                      <option value="overall">Overall (Company Broadcast)</option>
                      <option value="team">Team Chat Room Comment</option>
                      <option value="lead">Targeted Team Lead Alert</option>
                      <option value="employee">Targeted Employee Alert</option>
                    </select>
                  </div>

                  {/* Target selectors based on categories */}
                  {commForm.type === 'team' && (
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Select Target Team</label>
                      <select 
                        required
                        value={commForm.target_id}
                        onChange={(e) => setCommForm({ ...commForm, target_id: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="">Choose Team</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {commForm.type === 'lead' && (
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Select Target Team Lead</label>
                      <select 
                        required
                        value={commForm.target_id}
                        onChange={(e) => setCommForm({ ...commForm, target_id: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="">Choose Team Lead</option>
                        {leads.map((l) => (
                          <option key={l.user_id} value={l.user_id}>{l.first_name} {l.last_name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {commForm.type === 'employee' && (
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Select Target Employee</label>
                      <select 
                        required
                        value={commForm.target_id}
                        onChange={(e) => setCommForm({ ...commForm, target_id: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="">Choose Employee</option>
                        {employeesList.map((emp) => (
                          <option key={emp.user_id} value={emp.user_id}>{emp.first_name} {emp.last_name} ({emp.emp_id})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase font-semibold">Comment Message</label>
                    <textarea 
                      required 
                      rows={5} 
                      placeholder="Type your comment, announcement, or alert message here..."
                      value={commForm.message}
                      onChange={(e) => setCommForm({ ...commForm, message: e.target.value })}
                      className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none" 
                    />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-bold transition-all shadow-lg shadow-red-600/10">
                    Publish / Dispatch Comment
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Reports Export */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Generate Operational Reports</h1>
              <p className="text-gray-400 text-sm mt-1">Compile live datasets from PostgreSQL. Export formats: CSV (Excel Compatible).</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Attendance Logs</h3>
                  <p className="text-xs text-gray-400">Check-in and check-out intervals, late marks, and total hours worked.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('attendance')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>

              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Task Assignments</h3>
                  <p className="text-xs text-gray-400">Track task completion rates, deadlines, and current progress metrics.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('task')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>

              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Leave History</h3>
                  <p className="text-xs text-gray-400">Leave requests, type categories, approval actions, and remaining balances.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('leave')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>

              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Employee Roster</h3>
                  <p className="text-xs text-gray-400">List of all active Employee IDs, designations, contact numbers, and teams.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('employee')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>

              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Operational Teams</h3>
                  <p className="text-xs text-gray-400">Compiled listing of teams, their assigned Leads, and headcount statistics.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('team')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>

              <div className="glass p-6 rounded-2xl flex flex-col justify-between h-48 border border-white/5 hover:border-red-500/20 transition-all">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-lg">Department Audits</h3>
                  <p className="text-xs text-gray-400">Audit counts of nested teams and total employees under each department.</p>
                </div>
                <button 
                  onClick={() => triggerReportDownload('department')}
                  className="py-2.5 w-full bg-[#111115] hover:bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold transition-colors"
                >
                  Export CSV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 7: AI Assistant Chat & Monthly Summary */}
        {activeTab === 'ai' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* AI Assistant Chatbot */}
            <div className="glass rounded-2xl border border-white/5 flex flex-col h-[550px] overflow-hidden">
              <div className="p-4 bg-[#111115] border-b border-white/5 flex items-center gap-2 text-white font-bold">
                <Bot className="text-red-500" size={20} />
                <span>SEMS AI Consultant Chat</span>
                <span className="text-[9px] bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full font-bold ml-auto uppercase tracking-widest">
                  GEMINI ACTIVE
                </span>
              </div>

              {/* Message History */}
              <div className="flex-1 p-4 overflow-y-auto space-y-4">
                {aiChat.map((chat, idx) => (
                  <div key={idx} className={`flex ${chat.role === 'User' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`p-4 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
                      chat.role === 'User' 
                        ? 'bg-red-600 text-white rounded-tr-none' 
                        : 'bg-white/5 text-gray-300 border border-white/5 rounded-tl-none'
                    }`}>
                      <div className="text-[10px] text-white/55 font-bold uppercase tracking-wider mb-1">
                        {chat.role}
                      </div>
                      <p>{chat.content}</p>
                    </div>
                  </div>
                ))}
                {aiChatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-tl-none text-xs text-gray-500 tracking-wider animate-pulse flex items-center gap-2">
                      <Sparkles size={14} className="animate-spin text-red-500" />
                      AI IS THINKING...
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={sendChatMessage} className="p-4 bg-[#111115] border-t border-white/5 flex gap-2">
                <input
                  required
                  type="text"
                  value={aiMessage}
                  onChange={(e) => setAiMessage(e.target.value)}
                  placeholder="Ask about team burnout, kpi analysis, leave overlaps..."
                  className="flex-1 bg-[#0a0a0b] border border-white/10 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                />
                <button type="submit" className="p-2.5 bg-red-600 hover:bg-red-500 rounded-xl text-white transition-colors">
                  <Send size={16} />
                </button>
              </form>
            </div>

            {/* AI monthly operations report */}
            <div className="glass p-6 rounded-2xl flex flex-col justify-between border border-white/5 h-[550px] overflow-hidden">
              <div className="space-y-4 overflow-y-auto flex-1 pr-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-white text-lg flex items-center gap-2">
                      <Sparkles size={18} className="text-red-500" />
                      AI Executive Operations Report
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">Auto-generates operations gaps, performance summaries, and forecasts.</p>
                  </div>
                </div>

                {aiReportLoading ? (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-500 gap-2">
                    <div className="w-10 h-10 border-4 border-red-500/20 border-t-red-600 rounded-full animate-spin"></div>
                    <span className="text-xs font-bold tracking-wider animate-pulse uppercase">Compiling telemetry...</span>
                  </div>
                ) : aiReport ? (
                  <div className="p-5 bg-white/5 rounded-xl border border-white/5 space-y-4 text-sm leading-relaxed text-gray-300 font-sans">
                    <pre className="whitespace-pre-wrap font-sans text-xs">{aiReport}</pre>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-center text-gray-500 space-y-3">
                    <Bot size={40} className="text-gray-600" />
                    <div>
                      <p className="text-sm font-bold text-gray-400">No Report Generated</p>
                      <p className="text-xs">Compile this month's operations and metrics using the button below.</p>
                    </div>
                  </div>
                )}
              </div>

              <button 
                onClick={generateMonthlySummaryReport}
                className="py-3 mt-6 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-colors"
              >
                Compile Operations Summary
              </button>
            </div>
          </div>
        )}

        {/* Tab 8: Tasks */}
        {activeTab === 'tasks' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Sprint Tasks</h1>
                <p className="text-gray-400 text-sm mt-1">Assign, audit, and track project tasks directly for any employee in the company.</p>
              </div>
              <button 
                onClick={() => {
                  setTaskForm({ title: '', description: '', assigned_to: '', deadline: '', status: 'PENDING', progress: 0 });
                  setShowTaskModal(true);
                }}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold py-2.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-red-600/20"
              >
                <Plus size={16} /> Assign Task
              </button>
            </div>

            <div className="glass rounded-2xl overflow-hidden border border-white/5">
              <table className="w-full border-collapse text-left text-sm text-gray-400">
                <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">Task Title</th>
                    <th className="px-6 py-4">Assignee</th>
                    <th className="px-6 py-4">Deadline</th>
                    <th className="px-6 py-4">Progress</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {tasksList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-gray-500 font-medium">No tasks assigned yet. Click "Assign Task" to get started.</td>
                    </tr>
                  ) : (
                    tasksList.map((t) => (
                      <tr key={t.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-bold text-white">
                          <div>{t.title}</div>
                          <div className="text-[10px] text-gray-500 font-normal mt-0.5">{t.description}</div>
                        </td>
                        <td className="px-6 py-4 text-white font-medium">
                          {t.assignee_first_name || 'N/A'} {t.assignee_last_name || ''} ({t.assignee_emp_id || 'N/A'})
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">{t.deadline}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-[#111115] h-2 rounded-full overflow-hidden border border-white/5">
                              <div className="bg-red-600 h-full transition-all" style={{ width: `${t.progress}%` }}></div>
                            </div>
                            <span className="text-xs font-mono font-bold text-white">{t.progress}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                            t.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : t.status === 'IN_PROGRESS'
                              ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                              : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                          }`}>
                            {t.status === 'PENDING' ? 'TO DO' : t.status === 'IN_PROGRESS' ? 'IN PROGRESS' : 'COMPLETED'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Task Creation Modal */}
            {showTaskModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="glass p-8 rounded-2xl w-full max-w-md space-y-6 relative border border-white/10">
                  <h3 className="text-xl font-bold text-white">Assign Employee Task</h3>
                  <form onSubmit={saveTask} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Task Title</label>
                      <input 
                        required 
                        type="text" 
                        placeholder="e.g. Test Production Build"
                        value={taskForm.title} 
                        onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Description</label>
                      <textarea 
                        rows={3} 
                        placeholder="Provide details about expectations and scope..."
                        value={taskForm.description} 
                        onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none resize-none" 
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
                        <option value="">Select Employee</option>
                        {employeesList.map((e) => (
                          <option key={e.id} value={e.id}>{e.first_name} {e.last_name} ({e.emp_id} - {e.designation})</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 uppercase font-semibold">Due Date</label>
                        <input 
                          required 
                          type="date" 
                          value={taskForm.deadline} 
                          onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none" 
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 uppercase font-semibold">Initial Status</label>
                        <select 
                          value={taskForm.status}
                          onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none"
                        >
                          <option value="PENDING">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-gray-400 uppercase font-semibold">
                        <span>Progress</span>
                        <span className="font-bold text-white">{taskForm.progress}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" 
                        max="100"
                        value={taskForm.progress} 
                        onChange={(e) => setTaskForm({ ...taskForm, progress: parseInt(e.target.value, 10) })}
                        className="w-full accent-red-600 cursor-pointer bg-white/10" 
                      />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button 
                        type="button" 
                        onClick={() => setShowTaskModal(false)}
                        className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-semibold border border-white/10"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-red-600/10">
                        Assign Task
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 9: File Upload & Manager */}
        {/* Tab 10: Files & Document Center */}
        {activeTab === 'files' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Files & Document Center</h1>
              <p className="text-gray-400 text-sm mt-1">Upload company assets, user documentation, and project attachment files securely to Cloudinary.</p>
            </div>

            {/* Team Workspace Folders Grid */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Folder className="text-red-500" size={18} />
                <span>My Team Workspace Folders</span>
                <span className="text-xs bg-red-500/10 text-red-400 px-2.5 py-0.5 rounded-full font-bold">
                  {teams.length} Folders
                </span>
              </h2>
              {teams.length === 0 ? (
                <div className="glass p-6 rounded-2xl text-center text-gray-500 text-sm border border-white/5">
                  No team folders created yet. When you register a Team & Team Lead, a dedicated folder will appear here automatically.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {teams.map((team) => (
                    <div key={team.id} className="glass p-5 rounded-2xl border border-white/10 hover:border-red-500/30 transition-all space-y-3 group">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-500/30 flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform">
                            <Folder size={20} />
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-sm">{team.name}</h4>
                            <p className="text-[10px] text-purple-400 font-mono font-bold">
                              {team.lead_id || 'TL Workspace'}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] bg-white/5 text-gray-300 border border-white/10 px-2 py-0.5 rounded-full">
                          {team.department_name || 'Department'}
                        </span>
                      </div>

                      <div className="text-xs text-gray-400 border-t border-white/5 pt-3 space-y-1">
                        <div className="flex justify-between">
                          <span>Team Lead:</span>
                          <span className="text-white font-medium">{team.lead_full_name || 'Assigned Lead'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Managed By:</span>
                          <span className="text-emerald-400 font-semibold">{user?.name || 'HR Admin'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="glass p-6 rounded-2xl border border-white/10 space-y-4 h-fit">
                <h3 className="font-bold text-white text-lg flex items-center gap-2">
                  <Upload size={18} className="text-red-500" />
                  Upload Asset
                </h3>
                <div className="border border-dashed border-white/10 rounded-xl p-8 text-center bg-[#111115] hover:border-red-500/30 transition-all relative animate-pulse">
                  <input 
                    type="file" 
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                    disabled={uploadLoading}
                  />
                  {uploadLoading ? (
                    <div className="space-y-2">
                      <div className="w-8 h-8 border-2 border-red-500/20 border-t-red-600 rounded-full animate-spin mx-auto"></div>
                      <p className="text-xs text-red-400 font-bold uppercase tracking-wider animate-pulse">Uploading to Cloudinary...</p>
                    </div>
                  ) : (
                    <div className="space-y-2 text-gray-400">
                      <Upload className="mx-auto text-gray-500" size={32} />
                      <p className="text-sm font-bold text-white">Click or drag file here</p>
                      <p className="text-[10px]">Supports PDF, PNG, JPG, ZIP (max 10MB)</p>
                    </div>
                  )}
                </div>

                {uploadedUrl && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-1">
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Upload Complete:</span>
                    <input 
                      readOnly 
                      type="text" 
                      value={uploadedUrl}
                      onClick={(e) => { (e.target as HTMLInputElement).select(); }}
                      className="w-full bg-[#0a0a0b] border border-white/10 rounded px-2 py-1 text-[10px] text-gray-300 focus:outline-none font-mono" 
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-2 glass rounded-2xl border border-white/5 overflow-hidden">
                <div className="p-4 bg-[#111115] border-b border-white/5 text-white font-bold text-sm">
                  Document Repository ({filesList.length} files)
                </div>
                <table className="w-full border-collapse text-left text-sm text-gray-400">
                  <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                    <tr>
                      <th className="px-6 py-4">Filename</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Upload Timestamp</th>
                      <th className="px-6 py-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filesList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-10 text-center text-gray-500 font-medium">No files uploaded in this session.</td>
                      </tr>
                    ) : (
                      filesList.map((file, idx) => (
                        <tr key={idx} className="hover:bg-white/5 transition-colors">
                          <td className="px-6 py-4 font-bold text-white">{file.name}</td>
                          <td className="px-6 py-4 text-xs font-mono text-gray-500 uppercase">{file.type}</td>
                          <td className="px-6 py-4 text-xs font-mono">{file.uploaded_at.toLocaleTimeString()}</td>
                          <td className="px-6 py-4">
                            <a 
                              href={file.url} 
                              target="_blank" 
                              rel="noreferrer"
                              className="text-xs font-bold text-red-500 hover:text-red-400 transition-colors"
                            >
                              Open URL
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 10: Deleted IDs Log */}
        {activeTab === 'deleted' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Deleted IDs & System Audit Log</h1>
              <p className="text-gray-400 text-sm mt-1">Permanent memory archive of all deleted Team Lead IDs, Teams, Employees, and system deletion events.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-semibold">Total Deleted Logs</span>
                <div className="text-3xl font-extrabold text-white mt-1">{deletedLogs.length}</div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-semibold">Deleted Lead IDs</span>
                <div className="text-3xl font-extrabold text-purple-400 mt-1">
                  {deletedLogs.filter(l => l.item_type === 'TEAM_LEAD').length}
                </div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-semibold">Deleted Teams</span>
                <div className="text-3xl font-extrabold text-red-400 mt-1">
                  {deletedLogs.filter(l => l.item_type === 'TEAM').length}
                </div>
              </div>
              <div className="glass p-6 rounded-2xl">
                <span className="text-xs text-gray-400 uppercase font-semibold">System Audit Status</span>
                <div className="text-xs font-bold text-emerald-400 mt-3 flex items-center gap-1.5">
                  <CheckCircle size={14} /> ACTIVE PERSISTENT STORE
                </div>
              </div>
            </div>

            <div className="glass rounded-2xl overflow-hidden border border-white/5">
              <table className="w-full border-collapse text-left text-sm text-gray-400">
                <thead className="bg-[#111115] text-xs uppercase font-bold text-white border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">Deleted ID</th>
                    <th className="px-6 py-4">Item Type</th>
                    <th className="px-6 py-4">Name / Details</th>
                    <th className="px-6 py-4">Deleted By</th>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4">Reason / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {deletedLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-gray-500 font-medium">
                        No deletion records logged yet. All future deletion actions will be persistently recorded here.
                      </td>
                    </tr>
                  ) : (
                    deletedLogs.map((log, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-purple-400">
                          {log.deleted_id || 'N/A'}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                            log.item_type === 'TEAM_LEAD'
                              ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                              : log.item_type === 'TEAM'
                              ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                              : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                          }`}>
                            {log.item_type}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-white font-medium">{log.name || 'N/A'}</td>
                        <td className="px-6 py-4 text-xs font-semibold text-gray-300">{log.deleted_by || 'HR Admin'}</td>
                        <td className="px-6 py-4 text-xs font-mono text-gray-400">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-xs text-gray-400">{log.reason || 'Deleted'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
