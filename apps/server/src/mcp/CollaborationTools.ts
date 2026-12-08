import 'reflect-metadata';
import { ToolDecorator as Tool, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import type { CollaborationService } from '../services/CollaborationService.js';
import type { RecoveryService } from '../services/RecoveryService.js';

export class CollaborationTools {
  constructor(
    private readonly collaborationService: CollaborationService,
    private readonly recoveryService: RecoveryService
  ) {}

  @Tool({
    name: 'list_collaborators',
    title: 'List Trip Collaborators',
    description: 'List travelers and organizers collaborating on a trip.',
    inputSchema: z.object({
      tripId: z.string().min(1),
    }),
  })
  async listCollaborators(input: { tripId: string }, _ctx?: ExecutionContext) {
    return {
      collaborators: this.collaborationService.listCollaborators(input.tripId),
      comments: this.collaborationService.listComments(input.tripId),
    };
  }

  @Tool({
    name: 'add_comment',
    title: 'Add Trip Comment',
    description: 'Post a collaboration comment on a trip or recovery option.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      authorName: z.string().min(1),
      message: z.string().min(1),
      recoveryOptionId: z.string().optional(),
    }),
  })
  async addComment(
    input: {
      tripId: string;
      authorName: string;
      message: string;
      recoveryOptionId?: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.collaborationService.addComment(input);
  }

  @Tool({
    name: 'vote_recovery_option',
    title: 'Vote on Recovery Option',
    description: 'Cast a group vote for a proposed SmartRoute recovery option.',
    inputSchema: z.object({
      planId: z.string().min(1),
      optionId: z.string().min(1),
    }),
  })
  async voteRecoveryOption(
    input: { planId: string; optionId: string },
    _ctx?: ExecutionContext
  ) {
    return this.recoveryService.voteForOption(input.planId, input.optionId);
  }
}
