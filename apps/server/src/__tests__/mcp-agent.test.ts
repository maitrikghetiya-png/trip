import { describe, it, expect, afterAll } from 'vitest';
import { McpClientService } from '../services/McpClientService.js';
import { McpAgentService } from '../services/McpAgentService.js';

describe('McpAgentService with Real NitroStack MCP Server Connection', () => {
  const mcpClient = new McpClientService();
  const agent = new McpAgentService(mcpClient);

  afterAll(async () => {
    await mcpClient.close();
  });

  it('discovers all 18 NitroStack MCP tools and executes sequential Goa recovery checks honestly', async () => {
    const tools = await mcpClient.discoverTools();
    expect(tools.length).toBe(18);
    expect(tools.map((t) => t.name)).toContain('search_flight_fares');
    expect(tools.map((t) => t.name)).toContain('compare_transport_options');
    expect(tools.map((t) => t.name)).toContain('lookup_train_catalog');
    expect(tools.map((t) => t.name)).toContain('rebuild_itinerary');

    const reply = await agent.handlePrompt(
      'My flight to Goa is cancelled. Find another way to reach Goa.'
    );

    expect(reply.discoveredToolsCount).toBe(18);
    const calledNames = reply.toolCalls.map((t) => t.toolName);

    expect(calledNames).toContain('create_trip');
    expect(calledNames).toContain('update_trip_itinerary');
    expect(calledNames).toContain('check_trip_disruption');
    expect(calledNames).toContain('calculate_trip_impact');
    expect(calledNames).toContain('search_trains');
    expect(calledNames).toContain('search_buses');
    expect(calledNames).toContain('search_flights');
    expect(calledNames).toContain('compare_transport_options');
    expect(calledNames).toContain('rebuild_itinerary');
  }, 60000);
});
