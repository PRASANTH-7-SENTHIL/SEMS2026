export function getHRAssistantResponse(chatHistory: any[], userMessage: string): Promise<string>;
export function getTaskRecommendation(employeeName: string, skills: string[], currentTasksCount: number): Promise<string>;
export function getPerformanceSummary(employeeName: string, metrics: { attendancePct: number, tasksCompleted: number, tasksPending: number, avgWorkingHours: number }): Promise<string>;
export function getLeaveRecommendation(employeeName: string, leaveType: string, durationDays: number, overlappingTasksCount: number): Promise<string>;
export function getBurnoutAnalysis(teamData: any[]): Promise<string>;
export function generateMonthlyPerformanceReport(month: string, stats: any): Promise<string>;
