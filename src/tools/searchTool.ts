import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import axios from 'axios';
import { config } from '../config.js';

interface BraveSearchResult {
  title: string;
  url: string;
  description: string;
}

interface BraveSearchResponse {
  web?: {
    results?: BraveSearchResult[];
  };
}

export const searchTool = new DynamicStructuredTool({
  name: 'brave_search',
  description: 'Recherche sur le web en utilisant l\'API Brave Search. Utilisez cet outil pour rechercher des informations récentes sur n\'importe quel sujet.',
  schema: z.object({
    query: z.string().describe('La requête de recherche à effectuer'),
  }),
  func: async ({ query }) => {
    if (!config.brave.apiKey) {
      return 'Erreur: La clé API Brave Search n\'est pas configurée. Veuillez ajouter BRAVE_API_KEY dans votre fichier .env';
    }

    try {
      const response = await axios.get<BraveSearchResponse>(
        'https://api.search.brave.com/res/v1/web/search',
        {
          params: {
            q: query,
            count: 10,
          },
          headers: {
            'X-Subscription-Token': config.brave.apiKey,
            Accept: 'application/json',
          },
        }
      );

      const results = response.data.web?.results || [];

      if (results.length === 0) {
        return 'Aucun résultat trouvé pour cette recherche.';
      }

      const formattedResults = results
        .map((result, index) => {
          return `${index + 1}. **${result.title}**
   URL: ${result.url}
   ${result.description || 'Pas de description disponible'}`;
        })
        .join('\n\n');

      return `Résultats de recherche pour "${query}":\n\n${formattedResults}`;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.message || error.message;
        return `Erreur lors de la recherche: ${errorMessage}`;
      }
      return `Erreur inattendue lors de la recherche: ${error}`;
    }
  },
});

