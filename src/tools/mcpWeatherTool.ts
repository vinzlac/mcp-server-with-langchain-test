import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { MCPClient } from '../mcpClient.js';

let mcpClientInstance: MCPClient | null = null;

async function getMCPClient(): Promise<MCPClient> {
  if (!mcpClientInstance) {
    mcpClientInstance = new MCPClient();
    await mcpClientInstance.connect();
  }
  return mcpClientInstance;
}

// Extract schema to avoid deep type instantiation issues
// Build schema in steps to avoid TypeScript's deep type inference
// @ts-ignore - TypeScript has issues with deep Zod type inference
const postalCodeSchema: any = z.string().nullable().optional();
// @ts-ignore - TypeScript has issues with deep Zod type inference
const weatherSchema: any = z.object({
  city: z.string().describe('Le nom de la ville (optionnellement avec code postal ou pays, ex: "Paris" ou "Paris,fr")'),
  postalCode: postalCodeSchema.describe('Code postal (optionnel)'),
});

export const mcpWeatherTool = new DynamicStructuredTool({
  name: 'weather',
  description: 'Obtenir la météo actuelle et les prévisions pour une ville via le serveur MCP. Fournissez le nom de la ville et optionnellement le code postal (ex: "Paris", "Paris,fr", "75001").',
  schema: weatherSchema,
  func: async (input: any) => {
    const { city, postalCode } = input as { city: string; postalCode?: string | null };
    try {
      const client = await getMCPClient();
      const args: Record<string, any> = { city };
      if (postalCode) {
        args.postalCode = postalCode;
      }
      
      const result = await client.callTool('weather', args);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return `Erreur lors de la récupération de la météo: ${errorMessage}`;
    }
  },
});

