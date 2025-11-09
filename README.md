# MCP Server with LangChain and GPT-4

Ce projet est une adaptation du repo [mcp-server-brave-test](https://github.com/vinzlac/mcp-server-brave-test) qui utilise **LangChain** et **GPT-4** au lieu du protocole MCP.

## 🏗️ Architecture

Cette application utilise LangChain pour orchestrer des outils personnalisés avec GPT-4 :

1. **`brave_search` tool** - Outil LangChain qui intègre l'API Brave Search
2. **`weather` tool** - Outil LangChain qui intègre l'API OpenWeatherMap
3. **Agent LangChain** - Agent GPT-4 qui sélectionne intelligemment les outils à utiliser

## 📋 Prérequis

- Node.js 18+ 
- Clés API pour :
  - OpenAI (GPT-4)
  - Brave Search
  - OpenWeatherMap

## 🚀 Installation

1. Cloner le repository :
```bash
git clone <votre-repo>
cd mcp-server-with-langchain-test
```

2. Installer les dépendances :
```bash
npm install
```

3. Créer le fichier `.env` à partir de `env.example` :
```bash
cp env.example .env
```

4. Éditer le fichier `.env` et ajouter vos clés API :
```env
OPENAI_API_KEY=votre_cle_openai
BRAVE_API_KEY=votre_cle_brave
OPENWEATHER_API_KEY=votre_cle_openweather
OPENAI_MODEL=gpt-4
```

## 💻 Utilisation

### Mode développement (avec auto-reload)
```bash
npm run dev
```

### Compiler le projet
```bash
npm run build
```

### Exécuter le projet compilé
```bash
npm start
```

Une fois lancé, vous pouvez poser des questions dans le terminal. Tapez `exit` ou `quit` pour quitter.

## 📁 Structure du projet

```
mcp-server-with-langchain-test/
├── src/
│   ├── index.ts          # Point d'entrée principal
│   ├── client.ts         # Client LangChain avec GPT-4
│   ├── config.ts         # Gestion de la configuration
│   └── tools/
│       ├── searchTool.ts # Outil de recherche Brave
│       └── weatherTool.ts # Outil météo
├── dist/                 # Fichiers compilés
├── .env                  # Variables d'environnement (à créer)
├── env.example           # Exemple de configuration
├── package.json
├── tsconfig.json
└── README.md
```

## 🎯 Fonctionnalités

### Recherche Web (Brave Search)
L'agent peut rechercher des informations sur le web en utilisant Brave Search :
- "Qu'est-ce que TypeScript?"
- "Recherche des nouvelles sur l'IA en 2024"

### Météo
L'agent peut obtenir la météo actuelle et les prévisions :
- "Météo à Paris"
- "Quel temps fait-il à Lyon?"
- "Météo 75001"

### Requêtes complexes
L'agent peut combiner plusieurs outils pour répondre à des questions complexes :
- "Compare React et Vue.js en 2024" (utilisera la recherche)
- "Météo à Paris et recherche des événements météo cette semaine" (utilisera météo + recherche)

## 🔧 Différences avec la version MCP

Cette version remplace le protocole MCP par LangChain :

- ✅ Utilise LangChain pour l'orchestration des outils
- ✅ Utilise GPT-4 via l'API OpenAI (au lieu de Claude)
- ✅ Les outils sont des `DynamicStructuredTool` LangChain
- ✅ L'agent utilise `createOpenAIFunctionsAgent` pour la sélection d'outils
- ❌ Ne supporte plus le protocole MCP

## 📝 Exemples d'utilisation

```
> Météo à Paris
🤔 Traitement en cours...

💬 Réponse:
**Météo actuelle à Paris**

🌡️ Température: 15°C (ressentie: 14°C)
☁️ Conditions: nuageux
💧 Humidité: 65%
📊 Pression: 1013 hPa
💨 Vent: 12.5 km/h NE

**Prévisions (prochaines 24h):**
- lun. 14:00: 16°C, nuageux
- lun. 17:00: 17°C, partiellement nuageux
...

> Qu'est-ce que LangChain?
🤔 Traitement en cours...

💬 Réponse:
LangChain est un framework open-source pour développer des applications...
```

## 🐛 Dépannage

### Erreur "Missing required environment variable"
Vérifiez que votre fichier `.env` contient toutes les clés API requises.

### Erreur "Model not found"
Assurez-vous que votre clé OpenAI a accès à GPT-4. Vous pouvez utiliser `gpt-4-turbo-preview` ou `gpt-3.5-turbo` comme alternative.

### Erreur de compilation TypeScript
Vérifiez que vous avez installé toutes les dépendances avec `npm install`.

## 📄 License

ISC

## 🤝 Contribution

Les contributions sont les bienvenues ! N'hésitez pas à :
1. Fork le projet
2. Créer une branche pour votre fonctionnalité
3. Commiter vos changements
4. Pousser vers la branche
5. Ouvrir une Pull Request

