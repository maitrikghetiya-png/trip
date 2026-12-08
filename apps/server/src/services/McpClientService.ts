import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface DiscoveredMcpTool {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}

export interface McpCallOutcome<T = unknown> {
  toolName: string;
  status: 'success' | 'error';
  durationMs: number;
  data: T;
  error?: string;
}

export class McpClientService {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private connectPromise: Promise<Client> | null = null;

  private getServerRootPath(): string {
    return path.resolve(__dirname, '../../../mcp-server');
  }

  private getServerEntryPath(): string {
    return (
      process.env.TRIPPIVOT_MCP_ENTRY ||
      path.resolve(this.getServerRootPath(), 'dist/index.js')
    );
  }

  async connect(): Promise<Client> {
    if (this.client) return this.client;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = (async () => {
      const entry = this.getServerEntryPath();
      const transport = new StdioClientTransport({
        command: 'node',
        args: [entry],
        cwd: this.getServerRootPath(),
        stderr: 'pipe',
      });
      const client = new Client(
        { name: 'trippivot-ai-agent-client', version: '1.0.0' },
        { capabilities: {} }
      );
      client.onclose = () => {
        this.client = null;
        this.transport = null;
      };
      await client.connect(transport);
      this.transport = transport;
      this.client = client;
      return client;
    })();

    try {
      return await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  async discoverTools(): Promise<DiscoveredMcpTool[]> {
    const client = await this.connect();
    const res = await client.listTools();
    return res.tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: (t.inputSchema ?? {}) as Record<string, unknown>,
    }));
  }

  async callTool<T = unknown>(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<McpCallOutcome<T>> {
    const start = Date.now();
    try {
      const client = await this.connect();
      const res = await client.callTool({
        name: toolName,
        arguments: args,
      });

      const durationMs = Date.now() - start;
      const contentArr = Array.isArray(res.content) ? res.content : [];
      const firstText = contentArr.find(
        (c): c is { type: 'text'; text: string } =>
          typeof c === 'object' && c !== null && c.type === 'text' && typeof c.text === 'string'
      );

      let parsed: unknown = firstText?.text ?? res;
      if (firstText?.text) {
        try {
          parsed = JSON.parse(firstText.text);
        } catch {
          parsed = firstText.text;
        }
      }

      if (res.isError) {
        return {
          toolName,
          status: 'error',
          durationMs,
          data: parsed as T,
          error: typeof parsed === 'string' ? parsed : JSON.stringify(parsed),
        };
      }

      return {
        toolName,
        status: 'success',
        durationMs,
        data: parsed as T,
      };
    } catch (err) {
      return {
        toolName,
        status: 'error',
        durationMs: Date.now() - start,
        data: null as T,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close().catch(() => {});
      this.client = null;
    }
    if (this.transport) {
      await this.transport.close().catch(() => {});
      this.transport = null;
    }
  }
}
