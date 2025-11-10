import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import axios from 'axios';
import { config } from './config.js';

// Create MCP server
const server = new McpServer({
  name: 'brave-search-weather-server',
  version: '1.0.0',
});

// Register search tool
server.tool(
  'search',
  'Search the web using Brave Search',
  {
    query: z.string().min(1).describe('The search query'),
  },
  async ({ query }) => {

    try {
      if (!config.brave.apiKey) {
        throw new Error('BRAVE_API_KEY is not configured');
      }

      const response = await axios.get(
        'https://api.search.brave.com/res/v1/web/search',
        {
          params: {
            q: query,
            count: 10,
          },
          headers: {
            'X-Subscription-Token': config.brave.apiKey!,
            Accept: 'application/json',
          },
        }
      );

      const results = response.data.web?.results || [];
      const formattedResults = results.map((result: any) => ({
        title: result.title || 'No title',
        url: result.url || '',
        description: result.description || 'No description',
      }));

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ results: formattedResults }, null, 2),
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        content: [
          {
            type: 'text',
            text: `Error searching the web: ${errorMessage}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Register weather tool
server.tool(
  'weather',
  'Get weather forecast from OpenWeatherMap',
  {
    city: z.string().describe('City name'),
    postalCode: z.string().optional().describe('Postal code (optional)'),
  },
  async ({ city, postalCode }) => {
    try {
      if (!config.openweather.apiKey) {
        throw new Error('OPENWEATHER_API_KEY is not configured');
      }

      if (!city || city.trim().length === 0) {
        throw new Error('City name is required');
      }

      // Get current weather
      const currentResponse = await axios.get(
        'https://api.openweathermap.org/data/2.5/weather',
        {
          params: {
            q: city,
            appid: config.openweather.apiKey!,
            lang: 'fr',
            units: 'metric',
          },
        }
      );

      const currentData = currentResponse.data;

      // Get forecast
      const forecastResponse = await axios.get(
        'https://api.openweathermap.org/data/2.5/forecast',
        {
          params: {
            q: city,
            appid: config.openweather.apiKey!,
            lang: 'fr',
            units: 'metric',
          },
        }
      );

      const forecastData = forecastResponse.data;

      // Format response
      const weatherInfo = currentData.weather[0];
      const formattedResponse = `**Météo actuelle à ${currentData.name}**

🌡️ Température: ${Math.round(currentData.main.temp)}°C (ressentie: ${Math.round(currentData.main.feels_like)}°C)
☁️ Conditions: ${weatherInfo.description}
💧 Humidité: ${currentData.main.humidity}%
📊 Pression: ${currentData.main.pressure} hPa
💨 Vent: ${Math.round((currentData.wind?.speed || 0) * 3.6)} km/h

**Prévisions (prochaines 24h):**
${forecastData.list.slice(0, 5).map((item: any) => {
  const date = new Date(item.dt_txt);
  return `- ${date.toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit' })}: ${Math.round(item.main.temp)}°C, ${item.weather[0].description}`;
}).join('\n')}`;

      return {
        content: [
          {
            type: 'text',
            text: formattedResponse,
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        content: [
          {
            type: 'text',
            text: `Error getting weather: ${errorMessage}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

