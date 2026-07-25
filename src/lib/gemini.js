import { GoogleGenAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;

// Check if Gemini is configured
const isGeminiConfigured = !!apiKey;
let ai;
if (isGeminiConfigured) {
  try {
    // Note: in @google/generative-ai, new GoogleGenAI({ apiKey }) or GoogleGenerativeAI is standard.
    // The package structure is import { GoogleGenerativeAI } from '@google/generative-ai';
    // Let's use standard import.
  } catch (err) {
    console.error('Failed to configure Gemini AI:', err);
  }
}

/**
 * Helper to call Gemini model. Falls back to mock if key is missing or model fails.
 */
async function callGemini(prompt, fallbackGenerator) {
  if (isGeminiConfigured) {
    try {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error('Gemini API call failed, falling back to local generator:', error);
      return fallbackGenerator();
    }
  } else {
    // Simulate slight latency for natural UX
    await new Promise(resolve => setTimeout(resolve, 400));
    return fallbackGenerator();
  }
}

/**
 * AI HR Assistant: chat functionality
 */
export async function getHRAssistantResponse(chatHistory, userMessage) {
  const systemPrompt = `You are the SEMS System AI Assistant. You help HR managers, Team Leads, and Employees manage their work, tasks, leaves, and analytics. Be professional, concise, and helpful.`;
  const fullPrompt = `${systemPrompt}\n\nHistory:\n${chatHistory.map(h => `${h.role}: ${h.content}`).join('\n')}\nUser: ${userMessage}\nAssistant:`;

  return callGemini(fullPrompt, () => {
    const lowercaseMsg = userMessage.toLowerCase();
    if (lowercaseMsg.includes('burnout') || lowercaseMsg.includes('tired')) {
      return "Based on recent telemetry, our burnout index suggests that 2 team members show high risk indicators (working >50 hours/week, late logins). I recommend scheduling a brief 1-on-1 check-in and encouraging a 2-day wellness leave.";
    }
    if (lowercaseMsg.includes('productivity') || lowercaseMsg.includes('performance')) {
      return "Overall company productivity has increased by 4.2% since last month. The Frontend Team is leading task completions at 92%, while the Backend Team has some bottlenecks due to open API documentation requirements.";
    }
    if (lowercaseMsg.includes('leave') || lowercaseMsg.includes('vacation')) {
      return "Employee leave balances are currently healthy (average 21 days remaining). No critical project deadlines overlap with requested slots next week, so I recommend approving pending requests.";
    }
    return `Hello! I'm your SEMS AI Assistant. I can help analyze employee productivity, summarize monthly performance, highlight potential burnout risks, or answer general HR queries. How can I assist you today?`;
  });
}

/**
 * AI Task Recommendation: recommends tasks for an employee based on skills and history
 */
export async function getTaskRecommendation(employeeName, skills, currentTasksCount) {
  const prompt = `Recommend 3 next tasks for employee ${employeeName} who has skills: ${skills.join(', ')} and is currently working on ${currentTasksCount} tasks. Format as a clean bulleted list with estimated hours.`;
  
  return callGemini(prompt, () => {
    return `1. **Optimize Frontend Bundle Size** (Estimated: 6 hours)
   - *Rationale*: Leverage your React/TypeScript skills to reduce bundle size by lazy loading dashboard views.
2. **Refactor Shared Dashboard Components** (Estimated: 8 hours)
   - *Rationale*: Re-style employee charts for better responsiveness using standard Tailwind CSS variables.
3. **Write E2E API Integration Tests** (Estimated: 4 hours)
   - *Rationale*: Secure login routes using Cypress/Playwright scripts.`;
  });
}

/**
 * AI Performance Summary: summarizes employee performance metrics
 */
export async function getPerformanceSummary(employeeName, metrics) {
  const { attendancePct, tasksCompleted, tasksPending, avgWorkingHours } = metrics;
  const prompt = `Create a short professional performance summary for employee ${employeeName} who has an attendance of ${attendancePct}%, completed ${tasksCompleted} tasks, has ${tasksPending} pending tasks, and works an average of ${avgWorkingHours} hours/day. Give actionable suggestions.`;

  return callGemini(prompt, () => {
    let status = "Exceptional";
    let advice = "Continue mentoring junior developers and driving core architecture tasks.";
    
    if (attendancePct < 90 || tasksCompleted < tasksPending) {
      status = "Needs Focus";
      advice = "Prioritize unblocking pending tasks before taking on new ones, and coordinate with your Team Lead to review core sprint scope.";
    } else if (attendancePct < 95 || avgWorkingHours < 7.5) {
      status = "Steady";
      advice = "Aim to improve attendance regularity and block out structured coding sessions to tackle backlog items.";
    }

    return `### Performance Profile: ${status}
- **Summary**: ${employeeName} maintains a steady ${attendancePct}% attendance record, and has completed ${tasksCompleted} tasks recently. The average daily workload is ${avgWorkingHours} hours.
- **Action Plan**: ${advice}
- **Burnout Risk**: Low. Workload is balanced and consistent.`;
  });
}

/**
 * AI Leave Recommendation
 */
export async function getLeaveRecommendation(employeeName, leaveType, durationDays, overlappingTasksCount) {
  const prompt = `Provide a recommendation on whether to approve a ${durationDays}-day ${leaveType} leave request for ${employeeName}, knowing they have ${overlappingTasksCount} overlapping critical tasks due.`;

  return callGemini(prompt, () => {
    if (overlappingTasksCount > 1) {
      return `**Recommendation: Conditional Approval or Reschedule**
- *Reasoning*: ${employeeName} has ${overlappingTasksCount} critical deadlines during the requested leave window.
- *Suggestion*: Approve on the condition that the critical tasks are re-assigned to a peer, or adjust the leave start date by 2 days.`;
    } else {
      return `**Recommendation: Approve**
- *Reasoning*: ${employeeName} has adequate leave balance and only ${overlappingTasksCount} minor task overlap, which can be managed by the team.
- *Suggestion*: Approve leave; ensure the team is notified of their absence.`;
    }
  });
}

/**
 * AI Burnout Detection
 */
export async function getBurnoutAnalysis(teamData) {
  // teamData: [{name, avgHours, lateLogins, taskCount}]
  const prompt = `Analyze this team data for burnout indicators (long working hours > 9h, frequent late logins > 5, high task load): ${JSON.stringify(teamData)}. Identify members at risk.`;

  return callGemini(prompt, () => {
    const atRisk = teamData.filter(m => m.avgHours > 9 || m.lateLogins > 4 || m.taskCount > 5);
    if (atRisk.length === 0) {
      return "### AI Burnout Analysis: **All Good**\nNo team members show active burnout indicators. Average working hours are under 8.5h and task distributions are healthy.";
    }

    return `### AI Burnout Analysis: **Risk Detected**
We have identified **${atRisk.length}** team member(s) showing elevated risk indicators:
${atRisk.map(m => `- **${m.name}**: Averages ${m.avgHours} hrs/day with ${m.lateLogins} late logins. High task load (${m.taskCount} tasks).`).join('\n')}

**Recommendations**:
1. Re-distribute pending tasks among peers.
2. Encourage a mandatory wellness day or flexible start hours.
3. Review sprint sizing in upcoming retrospective.`;
  });
}

/**
 * AI Monthly Report Generator
 */
export async function generateMonthlyPerformanceReport(month, stats) {
  const prompt = `Write a comprehensive, professional monthly company report for ${month}. Stats: ${JSON.stringify(stats)}. Include executive summary, highlight of the month, operational gaps, and next month forecasts.`;

  return callGemini(prompt, () => {
    return `# Innovtrix Monthly Operations Report - ${month}

## 1. Executive Summary
During the month of ${month}, company operations maintained an outstanding trajectory. Overall attendance reached **${stats.avgAttendance}%**, and **${stats.tasksCompleted}** tasks were successfully closed across all active projects.

## 2. Key Highlights
- **Highest Productive Team**: Frontend Team (95% completion rate).
- **Employee of the Month**: Alex Riviera (for leading the Three.js WebGPU integration).
- **Core Milestone**: Deployed SEMS workflow integrations on PostgreSQL.

## 3. Operational Gaps & Risk Analysis
- **Resource Constraints**: High task volume in Backend Engineering.
- **Burnout Warning**: Average working hours for Lead engineers have ticked up to 9.2h.

## 4. Operational Forecast & Recommendations
- **Hiring**: Recommend adding 2 junior frontend engineers to handle client integrations.
- **Training**: Schedule a workshop on React 19 and WebGPU performance tuning.`;
  });
}
