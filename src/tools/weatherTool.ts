import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import axios from 'axios';
import { config } from '../config.js';
import { searchTool } from './searchTool.js';

interface WeatherData {
  name: string;
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
    pressure: number;
  };
  weather: Array<{
    main: string;
    description: string;
    icon: string;
  }>;
  wind: {
    speed: number;
    deg: number;
  };
}

interface ForecastData {
  list: Array<{
    dt: number;
    main: {
      temp: number;
      feels_like: number;
    };
    weather: Array<{
      main: string;
      description: string;
    }>;
    dt_txt: string;
  }>;
}

function formatTemperature(kelvin: number): string {
  const celsius = kelvin - 273.15;
  return `${Math.round(celsius)}°C`;
}

function formatWindDirection(deg: number): string {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(deg / 22.5) % 16;
  return directions[index];
}

export const weatherTool = new DynamicStructuredTool({
  name: 'weather',
  description: 'Obtenir la météo actuelle et les prévisions pour une ville. Fournissez le nom de la ville et optionnellement le code postal ou le code pays (ex: "Paris", "Paris,fr", "75001").',
  schema: z.object({
    city: z.string().describe('Le nom de la ville (optionnellement avec code postal ou pays, ex: "Paris" ou "Paris,fr")'),
  }),
  func: async ({ city }) => {
    console.log(`[WEATHER TOOL] Called with city: ${city}`);
    if (!config.openweather.apiKey) {
      // Essayer le fallback vers Brave Search si disponible
      if (config.brave.apiKey) {
        try {
          const searchResult = await searchTool.func({ query: `météo ${city}` });
          return `La clé API OpenWeatherMap n'est pas configurée. Voici des résultats de recherche:\n\n${searchResult}`;
        } catch (searchError) {
          return 'Erreur: La clé API OpenWeatherMap n\'est pas configurée et la recherche de secours a échoué. Veuillez ajouter OPENWEATHER_API_KEY dans votre fichier .env';
        }
      }
      return 'Erreur: La clé API OpenWeatherMap n\'est pas configurée. Veuillez ajouter OPENWEATHER_API_KEY dans votre fichier .env';
    }

    try {
      // Récupérer les données météo actuelles
      const weatherResponse = await axios.get<WeatherData>(
        'https://api.openweathermap.org/data/2.5/weather',
        {
          params: {
            q: city,
            appid: config.openweather.apiKey,
            lang: 'fr',
          },
        }
      );

      const weather = weatherResponse.data;

      // Récupérer les prévisions
      let forecastText = '';
      try {
        const forecastResponse = await axios.get<ForecastData>(
          'https://api.openweathermap.org/data/2.5/forecast',
          {
            params: {
              q: city,
              appid: config.openweather.apiKey,
              lang: 'fr',
            },
          }
        );

        const forecast = forecastResponse.data;
        const nextForecasts = forecast.list.slice(0, 5); // Prochaines 5 prévisions (environ 24h)

        forecastText = '\n\n**Prévisions (prochaines 24h):**\n';
        nextForecasts.forEach((item) => {
          const date = new Date(item.dt_txt);
          forecastText += `- ${date.toLocaleString('fr-FR', { 
            weekday: 'short', 
            hour: '2-digit', 
            minute: '2-digit' 
          })}: ${formatTemperature(item.main.temp)}, ${item.weather[0].description}\n`;
        });
      } catch (forecastError) {
        // Si les prévisions échouent, on continue avec les données actuelles
        forecastText = '\n\n(Prévisions non disponibles)';
      }

      const weatherInfo = weather.weather[0];
      const windSpeed = (weather.wind.speed * 3.6).toFixed(1); // Conversion m/s vers km/h

      return `**Météo actuelle à ${weather.name}**

🌡️ Température: ${formatTemperature(weather.main.temp)} (ressentie: ${formatTemperature(weather.main.feels_like)})
☁️ Conditions: ${weatherInfo.description}
💧 Humidité: ${weather.main.humidity}%
📊 Pression: ${weather.main.pressure} hPa
💨 Vent: ${windSpeed} km/h ${formatWindDirection(weather.wind.deg)}
${forecastText}`;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const errorMessage = error.response?.data?.message || error.message;

        // Fallback vers Brave Search si OpenWeatherMap échoue
        if (status === 404 || status === 401 || status >= 500) {
          try {
            const searchResult = await searchTool.func({ query: `météo ${city}` });
            return `Impossible d'obtenir les données météo depuis OpenWeatherMap (${errorMessage}).\n\nVoici des résultats de recherche:\n\n${searchResult}`;
          } catch (searchError) {
            return `Erreur lors de la récupération de la météo: ${errorMessage}. La recherche de secours a également échoué.`;
          }
        }

        return `Erreur lors de la récupération de la météo: ${errorMessage}`;
      }
      return `Erreur inattendue lors de la récupération de la météo: ${error}`;
    }
  },
});

