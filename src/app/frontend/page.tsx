'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { 
  Building, 
  Users, 
  Briefcase, 
  Target, 
  Eye, 
  MapPin, 
  Mail, 
  Phone, 
  FileText,
  Calendar,
  ChevronRight,
  TrendingUp,
  Award,
  ArrowRight,
  Play,
  Menu,
  X
} from 'lucide-react';

// Dynamic import of Three.js canvas
const ThreeCanvas = dynamic(() => import('@/components/common/ThreeCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-screen bg-[#0a0a0b] flex items-center justify-center">
      <div className="text-white text-lg font-mono tracking-widest animate-pulse">
        INITIALIZING GRAPHICS ENGINE...
      </div>
    </div>
  ),
});

interface CompanyData {
  company: {
    name: string;
    logo: string;
    about: string;
    mission: string;
    vision: string;
    statistics: {
      employee_count: number;
      project_count: number;
      performance_overview: number;
      department_count: number;
      team_count: number;
    };
  };
  departments: Array<{ id: number; name: string; description: string }>;
  teams: Array<{ id: number; name: string; department_name: string }>;
  announcements: Array<{ id: number; title: string; content: string; created_at: string }>;
  careers: Array<{ id: number; title: string; department: string; location: string }>;
  contact: { email: string; phone: string; address: string };
}

export default function LandingPage() {
  const [data, setData] = useState<CompanyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [applyJob, setApplyJob] = useState<string | null>(null);
  const [applyForm, setApplyForm] = useState({ name: '', email: '', resume: '' });
  const [applied, setApplied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inquiryForm, setInquiryForm] = useState({ name: '', email: '', message: '' });
  const [inquirySending, setInquirySending] = useState(false);

  useEffect(() => {
    fetch('/api/company')
      .then((res) => res.json())
      .then((d) => {
        if (!d.error) {
          setData(d);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load company details', err);
        setLoading(false);
      });
  }, []);

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied(true);
    setTimeout(() => {
      setApplyJob(null);
      setApplied(false);
      setApplyForm({ name: '', email: '', resume: '' });
    }, 2000);
  };

  const navLinks = [
    { label: 'Overview', href: '#overview' },
    { label: 'Departments', href: '#departments' },
    { label: 'Teams', href: '#teams' },
    { label: 'Careers', href: '#careers' },
    { label: 'Contact', href: '#contact' },
  ];

  const partners = [
    { name: 'Innovtrix Core', label: 'ENTERPRISE AI' },
    { name: 'SpaceX Telemetry', label: 'CLOUD DATA' },
    { name: 'Google Cloud', label: 'INFRASTRUCTURE' },
    { name: 'Microsoft Azure', label: 'SECURITY' },
    { name: 'NVIDIA AI', label: 'ACCELERATION' },
  ];

  return (
    <div className="relative min-h-screen bg-[#0a0a0b] text-[#f3f4f6] selection:bg-red-500/30 font-sans overflow-x-hidden">
      
      {/* SECTION 1: Responsive Glassmorphic Hero Banner */}
      <section className="w-full isolate min-h-screen overflow-hidden relative flex flex-col justify-between">
        
        {/* Background 3D Engine & Ambient Gradient */}
        <div className="absolute inset-0 z-0">
          <ThreeCanvas />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#0a0a0b]" />
        </div>

        {/* Top Floating Glass Capsule Navigation Header */}
        <header className="z-20 pt-6 relative px-6 max-w-7xl mx-auto w-full">
          <div className="flex items-center justify-between">
            
            {/* Brand Logo */}
            <Link href="/frontend" className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-bold text-white tracking-tighter text-xl shadow-lg shadow-red-600/30 group-hover:scale-105 transition-transform">
                I
              </div>
              <span className="font-extrabold text-xl tracking-wider text-white">INNOVTRIX</span>
            </Link>

            {/* Desktop Nav Links & Login Pill */}
            <nav className="hidden md:flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1.5 ring-1 ring-white/10 backdrop-blur-md">
                {navLinks.map((link, index) => (
                  <a
                    key={index}
                    href={link.href}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white/80 hover:text-white transition-colors hover:bg-white/5 rounded-full"
                  >
                    {link.label}
                  </a>
                ))}
                
                <Link
                  href="/frontend/login?role=EMPLOYEE"
                  className="ml-2 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-neutral-900 hover:bg-white/90 transition-all shadow-md hover:scale-105"
                >
                  Employee Login
                  <ArrowRight size={14} />
                </Link>

                <Link
                  href="/frontend/login?role=HR"
                  className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 transition-all shadow-md shadow-red-600/20 hover:scale-105"
                >
                  HR Admin
                </Link>
              </div>
            </nav>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur text-white"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          {/* Mobile Dropdown Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden mt-4 p-4 rounded-2xl glass border border-white/10 space-y-3 animate-fade-slide-in-1">
              {navLinks.map((link, index) => (
                <a
                  key={index}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-white/90 hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                <Link
                  href="/frontend/login?role=EMPLOYEE"
                  className="w-full text-center py-2 text-xs font-bold text-black bg-white rounded-full"
                >
                  Employee Login
                </Link>
                <Link
                  href="/frontend/login?role=LEAD"
                  className="w-full text-center py-2 text-xs font-bold text-white bg-purple-600 rounded-full"
                >
                  Team Lead Login
                </Link>
                <Link
                  href="/frontend/login?role=HR"
                  className="w-full text-center py-2 text-xs font-bold text-white bg-red-600 rounded-full"
                >
                  HR Admin Login
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Hero Central Content Area */}
        <div className="z-10 relative max-w-7xl mx-auto px-6 pt-24 pb-16 text-center flex-1 flex flex-col justify-center items-center">
          
          {/* Badge Pill */}
          <div className="mb-6 inline-flex items-center gap-3 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15 backdrop-blur animate-fade-slide-in-1">
            <span className="inline-flex items-center text-[10px] font-bold text-neutral-900 bg-white rounded-full py-0.5 px-2.5 uppercase tracking-wider">
              NEW
            </span>
            <span className="text-xs font-semibold text-white/90">
              Smart Employee Management System 2026
            </span>
          </div>

          {/* Headline */}
          <h1 className="sm:text-5xl md:text-6xl lg:text-7xl leading-tight text-4xl text-white tracking-tight font-extrabold max-w-4xl animate-fade-slide-in-2">
            Smart Workforce Intelligence
            <br />
            <span className="bg-gradient-to-r from-red-500 via-rose-400 to-purple-400 bg-clip-text text-transparent">
              Into the Future of Enterprise
            </span>
          </h1>

          {/* Subheading Description */}
          <p className="sm:text-lg animate-fade-slide-in-3 text-base text-white/80 max-w-2xl mt-6 mx-auto leading-relaxed">
            Experience next-generation enterprise telemetry, intelligent workforce analytics, automated role hierarchies, and real-time team collaboration.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row sm:gap-4 mt-10 gap-3 items-center justify-center animate-fade-slide-in-4 w-full sm:w-auto">
            <Link
              href="/frontend/login?role=EMPLOYEE"
              className="inline-flex items-center justify-center gap-2 hover:bg-white/20 text-sm font-bold text-white bg-white/10 ring-white/20 ring-1 rounded-full py-3.5 px-7 backdrop-blur transition-all shadow-lg shadow-black/40 hover:scale-105 w-full sm:w-auto"
            >
              Access Workspace Portal
              <ArrowRight size={16} />
            </Link>
            <a
              href="#overview"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600/90 hover:bg-red-500 px-7 py-3.5 text-sm font-bold text-white transition-all shadow-lg shadow-red-600/30 hover:scale-105 w-full sm:w-auto"
            >
              <Play size={14} className="fill-white" /> Explore Telemetry
            </a>
          </div>

          {/* Partner Agency Badges */}
          <div className="mx-auto mt-16 max-w-5xl w-full">
            <p className="animate-fade-slide-in-1 text-xs text-white/60 uppercase font-semibold tracking-widest text-center mb-6">
              Partnering with leading enterprise networks worldwide
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 animate-fade-slide-in-2 text-white/70 items-center justify-items-center gap-4">
              {partners.map((partner, index) => (
                <div
                  key={index}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-center backdrop-blur text-[11px] font-bold tracking-wider hover:border-red-500/40 hover:text-white transition-all"
                >
                  <div className="text-white font-semibold">{partner.name}</div>
                  <div className="text-[9px] text-red-400 font-mono">{partner.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Company Metrics & Telemetry Overview */}
      <section id="overview" className="relative z-20 py-24 px-6 md:px-12 xl:px-24 bg-[#0a0a0b] border-t border-white/5">
        <div className="max-w-7xl mx-auto space-y-32">
          
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-12 h-12 border-4 border-red-500/30 border-t-red-600 rounded-full animate-spin"></div>
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Live Enterprise Telemetry...</span>
            </div>
          ) : !data ? (
            <div className="text-center py-12 text-gray-500">
              Failed to connect to backend database. Please ensure backend dev server is active.
            </div>
          ) : (
            <>
              {/* About, Mission & Vision Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="glass p-8 rounded-3xl flex flex-col justify-between hover:border-white/20 transition-all hover:-translate-y-1 duration-300">
                  <div className="space-y-4">
                    <div className="p-3 bg-red-500/10 rounded-2xl w-fit text-red-500 border border-red-500/20">
                      <Building size={28} />
                    </div>
                    <h3 className="text-2xl font-bold tracking-tight text-white">About Innovtrix</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">
                      {data.company.about}
                    </p>
                  </div>
                  <ChevronRight className="text-white/20 mt-6 self-end" />
                </div>

                <div className="glass p-8 rounded-3xl flex flex-col justify-between hover:border-white/20 transition-all hover:-translate-y-1 duration-300">
                  <div className="space-y-4">
                    <div className="p-3 bg-purple-500/10 rounded-2xl w-fit text-purple-400 border border-purple-500/20">
                      <Target size={28} />
                    </div>
                    <h3 className="text-2xl font-bold tracking-tight text-white">Our Mission</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">
                      {data.company.mission}
                    </p>
                  </div>
                  <ChevronRight className="text-white/20 mt-6 self-end" />
                </div>

                <div className="glass p-8 rounded-3xl flex flex-col justify-between hover:border-white/20 transition-all hover:-translate-y-1 duration-300">
                  <div className="space-y-4">
                    <div className="p-3 bg-emerald-500/10 rounded-2xl w-fit text-emerald-400 border border-emerald-500/20">
                      <Eye size={28} />
                    </div>
                    <h3 className="text-2xl font-bold tracking-tight text-white">Our Vision</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">
                      {data.company.vision}
                    </p>
                  </div>
                  <ChevronRight className="text-white/20 mt-6 self-end" />
                </div>
              </div>

              {/* Company Metrics Grid */}
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <span className="text-red-500 text-xs font-bold tracking-widest uppercase">Live Metrics</span>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-white">Enterprise Telemetry</h2>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                  <div className="glass p-6 rounded-2xl text-center space-y-2 hover:border-white/20 transition-colors">
                    <span className="text-gray-400 text-xs uppercase font-medium">Departments</span>
                    <div className="text-3xl font-extrabold text-white">{data.company.statistics.department_count}</div>
                  </div>
                  <div className="glass p-6 rounded-2xl text-center space-y-2 hover:border-white/20 transition-colors">
                    <span className="text-gray-400 text-xs uppercase font-medium">Teams</span>
                    <div className="text-3xl font-extrabold text-white">{data.company.statistics.team_count}</div>
                  </div>
                  <div className="glass p-6 rounded-2xl text-center space-y-2 hover:border-white/20 transition-colors">
                    <span className="text-gray-400 text-xs uppercase font-medium">Active Headcount</span>
                    <div className="text-3xl font-extrabold text-white">{data.company.statistics.employee_count}</div>
                  </div>
                  <div className="glass p-6 rounded-2xl text-center space-y-2 hover:border-white/20 transition-colors">
                    <span className="text-gray-400 text-xs uppercase font-medium">Sprints & Projects</span>
                    <div className="text-3xl font-extrabold text-white">{data.company.statistics.project_count}</div>
                  </div>
                  <div className="glass col-span-2 md:col-span-1 p-6 rounded-2xl text-center space-y-2 hover:border-white/20 transition-colors border-red-500/20">
                    <span className="text-red-500 text-xs uppercase font-bold tracking-wider">KPI Index</span>
                    <div className="text-3xl font-extrabold text-red-500">{data.company.statistics.performance_overview}%</div>
                  </div>
                </div>
              </div>

              {/* Departments & Teams Section */}
              <div id="departments" className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-8">
                <div className="space-y-6">
                  <h3 className="text-2xl font-bold text-white flex items-center gap-3">
                    <Building size={22} className="text-red-500" />
                    Departments
                  </h3>
                  <div className="space-y-4">
                    {data.departments.map((dept) => (
                      <div key={dept.id} className="glass p-5 rounded-2xl space-y-1 hover:border-white/20 transition-all">
                        <h4 className="font-bold text-white">{dept.name}</h4>
                        <p className="text-xs text-gray-400">{dept.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div id="teams" className="space-y-6">
                  <h3 className="text-2xl font-bold text-white flex items-center gap-3">
                    <Users size={22} className="text-purple-400" />
                    Operational Teams
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {data.teams.map((team) => (
                      <div key={team.id} className="glass p-5 rounded-2xl flex items-center justify-between border-l-2 border-l-purple-500 hover:border-white/20 transition-all">
                        <div>
                          <h4 className="font-bold text-white text-sm">{team.name}</h4>
                          <span className="text-[10px] text-gray-400 uppercase font-medium">{team.department_name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Announcements Section */}
              {data.announcements.length > 0 && (
                <div className="space-y-8 pt-8">
                  <h3 className="text-2xl font-bold text-white flex items-center gap-3">
                    <Award size={22} className="text-amber-500" />
                    Latest Broadcasts
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {data.announcements.map((a) => (
                      <div key={a.id} className="glass p-6 rounded-2xl space-y-3 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 rounded-full filter blur-xl"></div>
                        <span className="text-[10px] bg-red-500/10 text-red-400 px-2.5 py-0.5 rounded-full font-bold">
                          NEWS
                        </span>
                        <h4 className="font-bold text-white leading-snug">{a.title}</h4>
                        <p className="text-xs text-gray-400 leading-relaxed line-clamp-3">
                          {a.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Careers Opportunities */}
              <div id="careers" className="space-y-8 pt-8">
                <div className="text-center space-y-2">
                  <h3 className="text-2xl md:text-3xl font-bold text-white flex items-center justify-center gap-3">
                    <Briefcase size={24} className="text-red-500" />
                    Career Opportunities
                  </h3>
                  <p className="text-sm text-gray-400">Shape the future of enterprise software. Apply to join Innovtrix.</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {data.careers.map((job) => (
                    <div key={job.id} className="glass p-6 rounded-3xl flex flex-col justify-between space-y-4 hover:border-white/20 transition-colors">
                      <div className="space-y-1">
                        <h4 className="font-bold text-white">{job.title}</h4>
                        <div className="flex items-center gap-3 text-xs text-gray-400">
                          <span>{job.department}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MapPin size={12} /> {job.location}
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={() => setApplyJob(job.title)}
                        className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-semibold border border-white/10 transition-colors"
                      >
                        Apply Position
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Contact Information & Map Form */}
              <div id="contact" className="grid grid-cols-1 lg:grid-cols-2 gap-12 border-t border-white/5 pt-16">
                <div className="space-y-6">
                  <h3 className="text-2xl font-bold text-white">Contact Innovtrix Operations</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    Have questions regarding SEMS integration, enterprise roles, or employment verification? Reach out directly.
                  </p>
                  
                  <div className="space-y-4 text-sm text-gray-300">
                    <div className="flex items-center gap-3">
                      <Mail size={16} className="text-red-500" />
                      <span>{data?.contact?.email || 'prasanthsenthilkumar09@gmail.com'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone size={16} className="text-red-500" />
                      <span>{data?.contact?.phone || '7200608333'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin size={16} className="text-red-500" />
                      <span className="leading-relaxed">{data?.contact?.address || 'salem,tamilnadu'}</span>
                    </div>
                  </div>
                </div>

                <div className="glass p-8 rounded-3xl space-y-4">
                  <h4 className="font-bold text-white text-lg">Send Direct Inquiry</h4>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setInquirySending(true);
                      try {
                        const res = await fetch('/api/inquiries', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(inquiryForm),
                        });
                        const d = await res.json().catch(() => ({}));
                        if (res.ok) {
                          alert('Inquiry sent successfully! Our HR team will review it shortly.');
                          setInquiryForm({ name: '', email: '', message: '' });
                        } else {
                          alert(d.error || 'Failed to send inquiry.');
                        }
                      } catch {
                        alert('Network error. Please try again.');
                      } finally {
                        setInquirySending(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 uppercase font-semibold">Your Name</label>
                        <input
                          required
                          type="text"
                          value={inquiryForm.name}
                          onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 uppercase font-semibold">Your Email</label>
                        <input
                          required
                          type="email"
                          value={inquiryForm.email}
                          onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                          className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 uppercase font-semibold">Message</label>
                      <textarea
                        required
                        rows={3}
                        value={inquiryForm.message}
                        onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                        className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none resize-none"
                      ></textarea>
                    </div>
                    <button
                      type="submit"
                      disabled={inquirySending}
                      className="w-full py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-red-600/20 disabled:opacity-50"
                    >
                      {inquirySending ? 'Sending...' : 'Send Message'}
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}

        </div>
      </section>

      {/* Apply Job Modal */}
      {applyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass p-8 rounded-3xl w-full max-w-md space-y-6 relative border border-white/10">
            <div>
              <h3 className="text-xl font-bold text-white">Apply Position</h3>
              <p className="text-xs text-gray-400 mt-1">{applyJob}</p>
            </div>
            
            {applied ? (
              <div className="text-center py-6 space-y-2 text-emerald-400">
                <p className="font-bold">Application Submitted!</p>
                <p className="text-xs text-gray-400">Our HR team will contact you shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase font-semibold">Full Name</label>
                  <input 
                    required 
                    type="text" 
                    value={applyForm.name}
                    onChange={(e) => setApplyForm({ ...applyForm, name: e.target.value })}
                    className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase font-semibold">Email Address</label>
                  <input 
                    required 
                    type="email" 
                    value={applyForm.email}
                    onChange={(e) => setApplyForm({ ...applyForm, email: e.target.value })}
                    className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase font-semibold">Resume link / details</label>
                  <textarea 
                    required 
                    rows={3} 
                    value={applyForm.resume}
                    onChange={(e) => setApplyForm({ ...applyForm, resume: e.target.value })}
                    placeholder="Provide a link to your resume or paste summary..."
                    className="w-full bg-[#111115] border border-white/10 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none resize-none text-xs"
                  ></textarea>
                </div>
                <div className="flex gap-3 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setApplyJob(null)}
                    className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-semibold border border-white/10 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    Submit Resume
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="py-8 text-center text-xs text-gray-600 border-t border-white/5 relative z-20">
        &copy; {new Date().getFullYear()} Innovtrix Technologies. Powered by SEMS System. All rights reserved.
      </footer>
    </div>
  );
}
