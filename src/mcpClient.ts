import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class MCPClient {
  private client: Client;
  private transport: StdioClientTransport | null = null;
  private tools: Array<{ name: string; description: string; inputSchema: any }> = [];

  constructor() {
    this.client = new Client(
      {
        name: 'langchain-mcp-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );
  }

  async connect() {
    try {
      // Spawn the MCP server as a child process
      // In development, use tsx; in production, use compiled JS
      const isDevelopment = process.env.NODE_ENV !== 'production';
      const serverPath = isDevelopment 
        ? path.join(__dirname, 'mcpServer.ts')
        : path.join(__dirname, 'mcpServer.js');
      
      this.transport = new StdioClientTransport({
        command: isDevelopment ? 'tsx' : 'node',
        args: [serverPath],
      });

      await this.client.connect(this.transport);

      // List available tools
      const toolsResult = await this.client.listTools();
      this.tools = toolsResult.tools.map((tool) => ({
        name: tool.name,
        description: tool.description || '',
        inputSchema: tool.inputSchema,
      }));

      console.log('Connected to MCP server with tools:', this.tools.map((t) => t.name));
    } catch (error) {
      console.error('Failed to connect to MCP server:', error);
      throw error;
    }
  }

  async callTool(name: string, args: Record<string, any>): Promise<string> {
    if (!this.transport) {
      throw new Error('Not connected to MCP server. Call connect() first.');
    }

    try {
      const result = await this.client.callTool({
        name,
        arguments: args,
      });

      // Extract text content from the result
      if (result.content && result.content.length > 0) {
        const textContent = result.content.find((c: any) => c.type === 'text');
        if (textContent) {
          return textContent.text;
        }
      }

      return JSON.stringify(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Error calling tool ${name}: ${errorMessage}`);
    }
  }

  getAvailableTools() {
    return this.tools;
  }

  async disconnect() {
    if (this.transport) {
      await this.client.close();
      this.transport = null;
    }
  }
}

