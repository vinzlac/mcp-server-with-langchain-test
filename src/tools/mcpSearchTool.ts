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

export const mcpSearchTool = new DynamicStructuredTool({
  name: 'brave_search',
  description: 'Recherche sur le web en utilisant l\'API Brave Search via le serveur MCP. Utilisez cet outil pour rechercher des informations récentes sur n\'importe quel sujet.',
  schema: z.object({
    query: z.string().describe('La requête de recherche à effectuer'),
  }),
  func: async ({ query }) => {
    try {
      const client = await getMCPClient();
      const result = await client.callTool('search', { query });
      
      // Parse the JSON result
      const parsed = JSON.parse(result);
      const results = parsed.results || [];

      if (results.length === 0) {
        return 'Aucun résultat trouvé pour cette recherche.';
      }

      const formattedResults = results
        .map((result: any, index: number) => {
          return `${index + 1}. **${result.title}**
   URL: ${result.url}
   ${result.description || 'Pas de description disponible'}`;
        })
        .join('\n\n');

      return `Résultats de recherche pour "${query}":\n\n${formattedResults}`;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return `Erreur lors de la recherche: ${errorMessage}`;
    }
  },
});

