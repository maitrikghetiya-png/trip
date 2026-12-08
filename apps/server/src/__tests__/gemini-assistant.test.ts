import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { McpClientService } from '../services/McpClientService.js';
import { TripPivotRepository } from '../db/repository.js';
import { TripService } from '../services/TripService.js';
import { GeminiAssistantService, GeminiConfigError } from '../services/GeminiAssistantService.js';

describe('GeminiAssistantService Configuration & Error Handling', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  let repo: TripPivotRepository;
  let tripService: TripService;
  let mcpClient: McpClientService;
  let gemini: GeminiAssistantService;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    repo = new TripPivotRepository();
    tripService = new TripService(repo);
    mcpClient = new McpClientService();
    gemini = new GeminiAssistantService(mcpClient, tripService);
  });

  afterEach(() => {
    if (originalKey !== undefined) process.env.GEMINI_API_KEY = originalKey;
    else delete process.env.GEMINI_API_KEY;
    if (originalModel !== undefined) process.env.GEMINI_MODEL = originalModel;
    else delete process.env.GEMINI_MODEL;
  });

  it('uses configurable GEMINI_MODEL with gemini-3.5-flash-lite default', () => {
    expect(gemini.getModelName()).toBe('gemini-3.5-flash-lite');
    process.env.GEMINI_MODEL = 'gemini-2.5-pro';
    expect(gemini.getModelName()).toBe('gemini-2.5-pro');
  });

  it('throws GeminiConfigError instead of returning fake AI responses when GEMINI_API_KEY is missing', async () => {
    await expect(
      gemini.handleChat({
        prompt: 'My flight to Goa is cancelled.',
        activeTripId: 'trip-blr-goa',
      })
    ).rejects.toThrow(GeminiConfigError);

    await expect(
      gemini.handleChat({
        prompt: 'Compare routes',
      })
    ).rejects.toThrow(/GEMINI_API_KEY is missing/);
  });
});
