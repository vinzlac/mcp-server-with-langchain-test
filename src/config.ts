import dotenv from 'dotenv';

dotenv.config();

export interface Config {
  openai: {
    apiKey: string;
    model: string;
  };
  brave: {
    apiKey: string | null;
  };
  openweather: {
    apiKey: string | null;
  };
}

function getEnvVar(name: string, defaultValue?: string): string {
  const value = process.env[name] || defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getOptionalEnvVar(name: string, defaultValue?: string): string | null {
  const value = process.env[name] || defaultValue;
  if (!value || value === `your_${name.toLowerCase()}_here` || value.includes('your_')) {
    return null;
  }
  return value;
}

export const config: Config = {
  openai: {
    apiKey: getEnvVar('OPENAI_API_KEY'),
    model: getEnvVar('OPENAI_MODEL', 'gpt-4'),
  },
  brave: {
    apiKey: getOptionalEnvVar('BRAVE_API_KEY'),
  },
  openweather: {
    apiKey: getOptionalEnvVar('OPENWEATHER_API_KEY'),
  },
};

