import { randomUUID } from 'node:crypto';
import type { TripPivotRepository } from '../db/repository.js';
import type { Collaborator, TripComment } from '../types/domain.js';

const AVATAR_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

export interface GroupVoteOption {
  id: string;
  tripId: string;
  kind: 'transport' | 'activity';
  title: string;
  detail: string;
  voters: string[];
  votes: number;
}

export class CollaborationService {
  private groupOptions: Map<string, GroupVoteOption[]> = new Map();
  private finalApprovalByTrip: Map<string, { approvedBy: string; approvedAt: string; optionId: string }> =
    new Map();

  constructor(private readonly repo: TripPivotRepository) {
    this.groupOptions.set('trip-euro-summit', [
      {
        id: 'grp-opt-eurostar',
        tripId: 'trip-euro-summit',
        kind: 'transport',
        title: 'Eurostar High-Speed Direct (Paris -> Amsterdam)',
        detail: '$129 · 3h 20m · 0 transfers (DEMO DATA)',
        voters: ['Maya Chen', 'Elena Rostova'],
        votes: 2,
      },
      {
        id: 'grp-opt-tgv-ic',
        tripId: 'trip-euro-summit',
        kind: 'transport',
        title: 'TGV + Intercity via Brussels (Paris -> Amsterdam)',
        detail: '$96 · 4h 20m · 1 transfer (DEMO DATA)',
        voters: ['Liam Patel'],
        votes: 1,
      },
      {
        id: 'grp-act-canal',
        tripId: 'trip-euro-summit',
        kind: 'activity',
        title: 'Evening Canal Boat & Team Debrief',
        detail: '$35/person · 18:30 Amsterdam Centraal (DEMO DATA)',
        voters: ['Maya Chen'],
        votes: 1,
      },
    ]);
  }

  listCollaborators(tripId: string): Collaborator[] {
    return this.repo.listCollaborators(tripId);
  }

  async addCollaborator(input: {
    tripId: string;
    name: string;
    email: string;
    role?: 'organizer' | 'traveler' | 'viewer';
    preferences?: string;
  }): Promise<Collaborator> {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const existing = this.repo.listCollaborators(input.tripId);
    const col: Collaborator = {
      id: `col-${randomUUID().slice(0, 8)}`,
      tripId: input.tripId,
      name: input.name,
      email: input.email,
      role: input.role ?? 'traveler',
      avatarColor: AVATAR_COLORS[existing.length % AVATAR_COLORS.length],
      preferences: input.preferences ?? 'Flexible multi-modal traveler',
      joinedAt: new Date().toISOString(),
    };
    return this.repo.saveCollaborator(col);
  }

  listComments(tripId: string): TripComment[] {
    return this.repo.listComments(tripId);
  }

  async addComment(input: {
    tripId: string;
    authorName: string;
    message: string;
    recoveryOptionId?: string;
  }): Promise<TripComment> {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const comment: TripComment = {
      id: `cmt-${randomUUID().slice(0, 8)}`,
      tripId: input.tripId,
      authorName: input.authorName,
      message: input.message,
      recoveryOptionId: input.recoveryOptionId,
      createdAt: new Date().toISOString(),
    };
    return this.repo.saveComment(comment);
  }

  listVoteOptions(tripId: string): GroupVoteOption[] {
    return (this.groupOptions.get(tripId) ?? []).map((o) => ({
      ...o,
      voters: [...o.voters],
      votes: o.voters.length,
    }));
  }

  castGroupVote(input: { tripId: string; optionId: string; voterName: string }): GroupVoteOption[] {
    const list = this.groupOptions.get(input.tripId);
    if (!list) {
      throw new Error(`No group voting options found for trip: ${input.tripId}`);
    }
    const target = list.find((o) => o.id === input.optionId);
    if (!target) {
      throw new Error(`Voting option not found: ${input.optionId}`);
    }
    if (!target.voters.includes(input.voterName)) {
      target.voters.push(input.voterName);
    }
    target.votes = target.voters.length;
    return this.listVoteOptions(input.tripId);
  }

  getFinalApproval(tripId: string) {
    return this.finalApprovalByTrip.get(tripId) ?? null;
  }

  approveFinalGroupPlan(input: { tripId: string; optionId: string; approverName: string }) {
    const members = this.listCollaborators(input.tripId);
    const organizer = members.find(
      (m) => m.name.toLowerCase() === input.approverName.toLowerCase() && m.role === 'organizer'
    );
    if (members.length > 0 && !organizer) {
      throw new Error(
        'OWNER_REQUIRED: Only a trip organizer/owner can approve the final group plan.'
      );
    }
    const approval = {
      approvedBy: input.approverName,
      approvedAt: new Date().toISOString(),
      optionId: input.optionId,
    };
    this.finalApprovalByTrip.set(input.tripId, approval);
    return approval;
  }
}
