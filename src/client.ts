import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages';
import { mcpSearchTool, mcpWeatherTool } from './tools/mcpIndex.js';
import { config } from './config.js';

export class LangChainClient {
  private model: ChatOpenAI;
  private tools = [mcpSearchTool, mcpWeatherTool];
  private toolMap: Map<string, typeof mcpSearchTool | typeof mcpWeatherTool>;

  constructor() {
    this.model = new ChatOpenAI({
      modelName: config.openai.model,
      temperature: 0.7,
      openAIApiKey: config.openai.apiKey,
    });

    // Créer une map pour accéder rapidement aux outils
    this.toolMap = new Map();
    this.tools.forEach(tool => {
      this.toolMap.set(tool.name, tool);
    });
  }

  async query(userQuery: string): Promise<string> {
    try {
      // Bind les outils au modèle
      const modelWithTools = this.model.bindTools(this.tools);

      // Messages de conversation
      const messages = [
        new SystemMessage(`Tu es un assistant intelligent qui peut rechercher des informations sur le web et obtenir la météo.
        
Tu as accès aux outils suivants:
- brave_search: Pour rechercher des informations récentes sur le web
- weather: Pour obtenir la météo actuelle et les prévisions pour une ville

RÈGLES IMPORTANTES:
1. Si l'utilisateur demande la météo, utilise l'outil weather.
2. Si l'utilisateur demande des informations générales ou récentes, utilise l'outil brave_search.
3. Tu peux utiliser plusieurs outils si nécessaire pour répondre à une question complexe.
4. CRITIQUE: Après avoir exécuté un outil, tu DOIS OBLIGATOIREMENT générer une réponse textuelle finale en français. Ne jamais s'arrêter après avoir appelé un outil - toujours générer une réponse finale basée sur les résultats de l'outil.

Réponds toujours en français sauf indication contraire.`),
        new HumanMessage(userQuery),
      ];

      let maxIterations = 10;
      let iteration = 0;

      while (iteration < maxIterations) {
        iteration++;
        console.log(`\n[Iteration ${iteration}] Invoking model...`);

        // Appeler le modèle
        const response = await modelWithTools.invoke(messages);
        console.log(`[Iteration ${iteration}] Model response:`, {
          content: response.content,
          toolCalls: response.tool_calls?.length || 0,
        });

        // Ajouter la réponse du modèle aux messages
        messages.push(response);

        // Si le modèle génère une réponse textuelle (pas d'appel d'outil), on a terminé
        if (!response.tool_calls || response.tool_calls.length === 0) {
          if (response.content && response.content.toString().trim() !== '') {
            return response.content.toString();
          }
          // Si pas de contenu, continuer pour générer une réponse
          break;
        }

        // Exécuter les outils appelés
        console.log(`[Iteration ${iteration}] Executing ${response.tool_calls.length} tool(s)...`);
        for (const toolCall of response.tool_calls) {
          const toolName = toolCall.name;
          const toolArgs = toolCall.args;
          const toolId = toolCall.id;

          console.log(`[Iteration ${iteration}] Executing tool: ${toolName}`, toolArgs);

          const tool = this.toolMap.get(toolName);
          if (!tool) {
            const errorMsg = `Outil ${toolName} non trouvé`;
            console.error(errorMsg);
            messages.push(new ToolMessage({ content: errorMsg, tool_call_id: toolId }));
            continue;
          }

          try {
            // Exécuter l'outil
            const toolResult = await tool.func(toolArgs);
            console.log(`[Iteration ${iteration}] Tool ${toolName} result length:`, toolResult.length);

            // Ajouter le résultat de l'outil aux messages
            messages.push(new ToolMessage({ 
              content: toolResult, 
              tool_call_id: toolId 
            }));
          } catch (error) {
            const errorMsg = `Erreur lors de l'exécution de l'outil ${toolName}: ${error instanceof Error ? error.message : String(error)}`;
            console.error(errorMsg);
            messages.push(new ToolMessage({ 
              content: errorMsg, 
              tool_call_id: toolId 
            }));
          }
        }
      }

      // Si on arrive ici sans réponse, générer une réponse finale basée sur les derniers messages
      console.log('Generating final response from conversation...');
      const finalResponse = await this.model.invoke([
        new SystemMessage('Tu es un assistant qui répond aux questions en français de manière naturelle et amicale.'),
        ...messages.slice(-10), // Utiliser les 10 derniers messages pour le contexte
      ]);

      if (finalResponse.content && finalResponse.content.toString().trim() !== '') {
        return finalResponse.content.toString();
      }

      throw new Error('Impossible de générer une réponse après toutes les itérations.');
    } catch (error) {
      console.error('Error executing query:', error);
      if (error instanceof Error) {
        throw new Error(`Erreur lors de l'exécution de la requête: ${error.message}`);
      }
      throw error;
    }
  }
}

