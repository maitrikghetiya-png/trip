import type {
  AssistantReply,
  BudgetSummary,
  Collaborator,
  Disruption,
  DisruptionType,
  Expense,
  ExpenseCategory,
  ImpactAnalysis,
  McpToolExecutionLog,
  RecoveryPlanWidgetPayload,
  RouteComparisonPayload,
  RouteCoverageReport,
  TransportMode,
  Trip,
  TripComment,
} from '../types/domain';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!res.ok) {
        throw new Error(`Backend unreachable or returned invalid response (HTTP ${res.status}).`);
      }
      throw new Error('Invalid JSON response from server.');
    }
  }
  if (!res.ok) {
    throw new Error(
      (typeof data.error === 'string' && data.error) ||
        `Backend connection failed (HTTP ${res.status}). Ensure the API server is running.`
    );
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      storage: { backend: string; connected: boolean; note: string };
      mcpToolsCount: number;
      demoMode: boolean;
    }>('/api/health'),

  mcpTools: () =>
    request<{
      serverName: string;
      framework: string;
      tools: Array<{ name: string; title?: string; description: string; widgetName?: string }>;
      logs: McpToolExecutionLog[];
    }>('/api/mcp/tools'),

  routeCoverage: () => request<RouteCoverageReport>('/api/coverage/routes'),

  listTrips: () => request<{ trips: Trip[] }>('/api/trips'),

  getTrip: (tripId: string) =>
    request<{
      trip: Trip;
      disruptions: Disruption[];
      recoveryPlans: Array<{ id: string; status: string; options: RecoveryPlanWidgetPayload['options']; impactAnalysis: ImpactAnalysis }>;
    }>(`/api/trips/${tripId}`),

  createTrip: (input: {
    title: string;
    description?: string;
    origin: string;
    destination: string;
    startDate: string;
    endDate: string;
    budgetUsd: number;
    originIata?: string;
    destinationIata?: string;
    originRailCode?: string;
    destinationRailCode?: string;
  }) =>
    request<{ trip: Trip }>('/api/trips', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  addSegment: (
    tripId: string,
    input: {
      mode: TransportMode;
      provider: string;
      carrierCode: string;
      origin: string;
      destination: string;
      departureTime: string;
      arrivalTime: string;
      durationMinutes: number;
      costUsd: number;
      notes?: string;
    }
  ) =>
    request<{ trip: Trip }>(`/api/trips/${tripId}/segments`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  removeSegment: (tripId: string, segmentId: string) =>
    request<{ trip: Trip }>(`/api/trips/${tripId}/segments/${segmentId}`, {
      method: 'DELETE',
    }),

  lookupTrainCatalog: (params: { origin?: string; destination?: string; trainNumber?: string }) => {
    const qs = new URLSearchParams();
    if (params.origin) qs.set('origin', params.origin);
    if (params.destination) qs.set('destination', params.destination);
    if (params.trainNumber) qs.set('trainNumber', params.trainNumber);
    return request<{
      source: string;
      notice: string;
      collectedAt: string;
      isLiveStatus: false;
      totalCatalogRecords: number;
      matches: Array<{
        trainNumber: string;
        trainName: string;
        startingStation: string;
        destinationStation: string;
        sourceUrl: string;
        collectedAt: string;
      }>;
    }>(`/api/catalog/trains?${qs.toString()}`);
  },

  compareRoutes: (input: {
    origin: string;
    destination: string;
    date: string;
    modes?: TransportMode[];
    maxBudgetUsd?: number;
  }) =>
    request<{
      toolName: string;
      result: RouteComparisonPayload;
      widget?: { type: 'route-comparison'; payload: RouteComparisonPayload };
      durationMs: number;
    }>('/api/transport/compare', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  smartRouteMcpRecovery: (input: {
    tripId: string;
    itineraryItemId: string;
    type: DisruptionType;
    delayMinutes?: number;
    reason: string;
  }) =>
    request<{
      discoveredToolsCount: number;
      toolCalls: Array<{ toolName: string; status: 'success' | 'error'; durationMs: number; summary: string }>;
      impactAnalysis: ImpactAnalysis;
      beforeAfter: {
        beforeItems: Array<{ id: string; mode: TransportMode; carrierCode: string; origin: string; destination: string; durationMinutes: number; costUsd: number; status: string }>;
        afterItems: Array<{ id: string; mode: TransportMode; carrierCode: string; origin: string; destination: string; durationMinutes: number; costUsd: number; status: string }>;
        beforeTotalDurationMinutes: number;
        afterTotalDurationMinutes: number;
        durationDeltaMinutes: number;
        beforeTotalCostUsd: number;
        afterTotalCostUsd: number;
        costDeltaUsd: number;
      };
      impactGraph: {
        nodes: Array<{ id: string; kind: string; label: string; detail: string; status: string }>;
        edges: Array<{ from: string; to: string; relation: string }>;
      };
      recommendationReason: string;
      plan: RecoveryPlanWidgetPayload;
    }>('/api/recovery/smartroute', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  reportDisruption: (input: {
    tripId: string;
    segmentId: string;
    type: DisruptionType;
    delayMinutes?: number;
    reason: string;
  }) =>
    request<{
      impactAnalysis: ImpactAnalysis;
      recoveryWidget: { type: 'recovery-plan'; payload: RecoveryPlanWidgetPayload };
      plan: RecoveryPlanWidgetPayload;
    }>('/api/recovery/disrupt', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  generateRecoveryPlan: (tripId: string, disruptionId?: string) =>
    request<{
      toolName: string;
      result: RecoveryPlanWidgetPayload;
      widget?: { type: 'recovery-plan'; payload: RecoveryPlanWidgetPayload };
    }>('/api/recovery/plan', {
      method: 'POST',
      body: JSON.stringify({ tripId, disruptionId }),
    }),

  applyRecoveryPlan: (input: {
    planId: string;
    optionId: string;
    explicitUserApproval: boolean;
    approvedBy: string;
  }) =>
    request<{ plan: unknown; trip: Trip; message: string }>('/api/recovery/apply', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  voteRecoveryOption: (planId: string, optionId: string) =>
    request<{ plan: { options: RecoveryPlanWidgetPayload['options'] } }>('/api/recovery/vote', {
      method: 'POST',
      body: JSON.stringify({ planId, optionId }),
    }),

  getBudget: (
    tripId: string,
    filter?: { category?: ExpenseCategory; startDate?: string; endDate?: string }
  ) => {
    const params = new URLSearchParams();
    if (filter?.category) params.set('category', filter.category);
    if (filter?.startDate) params.set('startDate', filter.startDate);
    if (filter?.endDate) params.set('endDate', filter.endDate);
    const qs = params.toString();
    return request<BudgetSummary>(`/api/budget/${tripId}${qs ? `?${qs}` : ''}`);
  },

  setTripBudget: (tripId: string, budgetUsd: number) =>
    request<{ trip: Trip; summary: BudgetSummary }>(`/api/budget/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify({ budgetUsd }),
    }),

  addExpense: (
    tripId: string,
    input: {
      category: ExpenseCategory;
      description: string;
      amountUsd: number;
      paidBy: string;
    }
  ) =>
    request<{ expense: Expense }>(`/api/budget/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateExpense: (
    tripId: string,
    expenseId: string,
    input: {
      category?: ExpenseCategory;
      description?: string;
      amountUsd?: number;
      paidBy?: string;
    }
  ) =>
    request<{ expense: Expense }>(`/api/budget/${tripId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  getCollaboration: (tripId: string) =>
    request<{
      collaborators: Collaborator[];
      comments: TripComment[];
      voteOptions: Array<{
        id: string;
        tripId: string;
        kind: 'transport' | 'activity';
        title: string;
        detail: string;
        voters: string[];
        votes: number;
      }>;
      finalApproval: { approvedBy: string; approvedAt: string; optionId: string } | null;
      demoCollaborationMode: boolean;
      demoNotice: string;
    }>(`/api/collaboration/${tripId}`),

  addCollaborator: (
    tripId: string,
    input: { name: string; email: string; role?: 'organizer' | 'traveler' | 'viewer'; preferences?: string }
  ) =>
    request<{ collaborator: Collaborator }>(`/api/collaboration/${tripId}/members`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  castGroupVote: (tripId: string, optionId: string, voterName: string) =>
    request<{
      voteOptions: Array<{
        id: string;
        tripId: string;
        kind: 'transport' | 'activity';
        title: string;
        detail: string;
        voters: string[];
        votes: number;
      }>;
    }>(`/api/collaboration/${tripId}/votes`, {
      method: 'POST',
      body: JSON.stringify({ optionId, voterName }),
    }),

  approveFinalGroupPlan: (tripId: string, optionId: string, approverName: string) =>
    request<{ finalApproval: { approvedBy: string; approvedAt: string; optionId: string } }>(
      `/api/collaboration/${tripId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ optionId, approverName }),
      }
    ),

  addComment: (
    tripId: string,
    input: { authorName: string; message: string; recoveryOptionId?: string }
  ) =>
    request<{ comment: TripComment }>(`/api/collaboration/${tripId}/comments`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  chatAssistant: (
    prompt: string,
    activeTripId?: string,
    history?: Array<{ role: 'user' | 'assistant'; text: string }>
  ) =>
    request<AssistantReply>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt, activeTripId, history }),
    }),
};
