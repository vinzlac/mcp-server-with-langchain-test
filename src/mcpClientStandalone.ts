import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';
import { config } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function main() {
  const serverPath = process.argv[2];
  
  if (!serverPath) {
    console.error('Usage: tsx src/mcpClientStandalone.ts <server-path>');
    console.error('Example: tsx src/mcpClientStandalone.ts dist/mcpServer.js');
    process.exit(1);
  }

  const client = new Client(
    {
      name: 'mcp-client-standalone',
      version: '1.0.0',
    },
    {
      capabilities: {},
    }
  );

  try {
    console.log(`Connecting to MCP server: ${serverPath}...`);
    
    const transport = new StdioClientTransport({
      command: serverPath.endsWith('.ts') ? 'tsx' : 'node',
      args: [serverPath],
    });

    await client.connect(transport);

    // List available tools
    const toolsResult = await client.listTools();
    const tools = toolsResult.tools.map((tool) => ({
      name: tool.name,
      description: tool.description || '',
      inputSchema: tool.inputSchema,
    }));

    console.log('\n✅ Connected to MCP server!');
    console.log('Available tools:', tools.map((t) => t.name).join(', '));
    console.log('\n📝 Usage examples:');
    console.log('  - météo à Paris');
    console.log('  - weather in London');
    console.log('  - recherche sur TypeScript');
    console.log('  - search for React hooks');
    console.log('\nType a natural language command or "exit" to quit:\n');

    // Initialize LangChain model for parsing commands
    const model = new ChatOpenAI({
      modelName: config.openai.model,
      temperature: 0.1, // Low temperature for consistent parsing
      openAIApiKey: config.openai.apiKey,
    });

    // Create LangChain tools that match the MCP tools
    const langchainTools = tools.map(tool => {
      const schema: Record<string, any> = {};
      const requiredFields = tool.inputSchema?.required || [];
      
      if (tool.inputSchema && tool.inputSchema.properties) {
        for (const [key, value] of Object.entries(tool.inputSchema.properties)) {
          const prop = value as any;
          const isRequired = requiredFields.includes(key);
          
          let zodSchema: z.ZodTypeAny;
          if (prop.type === 'string') {
            zodSchema = z.string().describe(prop.description || key);
          } else if (prop.type === 'number') {
            zodSchema = z.number().describe(prop.description || key);
          } else if (prop.type === 'boolean') {
            zodSchema = z.boolean().describe(prop.description || key);
          } else {
            zodSchema = z.any().describe(prop.description || key);
          }
          
          if (!isRequired) {
            zodSchema = zodSchema.nullable().optional();
          }
          
          schema[key] = zodSchema;
        }
      }

      // Build schema object - use any to avoid deep type instantiation
      // @ts-ignore - TypeScript has issues with deep Zod type inference
      const zodSchema: any = Object.keys(schema).length > 0 ? z.object(schema) : z.object({});
      
      // @ts-ignore - TypeScript has issues with deep Zod type inference
      return new DynamicStructuredTool({
        name: tool.name,
        description: tool.description || `Tool: ${tool.name}`,
        schema: zodSchema,
        func: async () => {
          // This won't be called, we just need the tool for parsing
          return '';
        },
      });
    });

    // Helper function to parse natural language commands using LLM
    async function parseCommand(input: string, availableTools: typeof tools): Promise<{ toolName: string; args: Record<string, any> } | null> {
      try {
        // Try direct JSON format first (for backward compatibility)
        const parts = input.split(/\s+(.+)/);
        const directToolName = parts[0];
        const directTool = availableTools.find(t => t.name === directToolName);
        
        if (directTool && parts[1]) {
          try {
            const args = JSON.parse(parts[1]);
            return { toolName: directToolName, args };
          } catch {
            // Not JSON, continue to LLM parsing
          }
        }

        // Use LLM to parse the natural language command
        const modelWithTools = model.bindTools(langchainTools);
        
        const systemPrompt = `Tu es un assistant qui parse des commandes naturelles pour sélectionner l'outil approprié et extraire les arguments.

Outils disponibles:
${availableTools.map(t => {
  const schema = t.inputSchema?.properties || {};
  const required = t.inputSchema?.required || [];
  const params = Object.entries(schema).map(([key, value]: [string, any]) => {
    const req = required.includes(key) ? '(requis)' : '(optionnel)';
    return `  - ${key} ${req}: ${value.description || value.type || 'any'}`;
  }).join('\n');
  return `- ${t.name}: ${t.description || 'No description'}\n${params}`;
}).join('\n\n')}

Pour chaque commande, tu dois:
1. Identifier quel outil utiliser en fonction de l'intention (météo/weather → weather, recherche/search → search)
2. Extraire les arguments nécessaires depuis la commande naturelle
3. Nettoyer les arguments (par exemple, pour "météo à Paris", extraire "Paris" comme ville, pas "à Paris")
4. Ignorer les mots de liaison comme "à", "dans", "pour", "sur", etc.

Exemples:
- "météo à Paris" → weather tool avec {city: "Paris"}
- "weather in London" → weather tool avec {city: "London"}
- "recherche sur TypeScript" → search tool avec {query: "TypeScript"}
- "search for React hooks" → search tool avec {query: "React hooks"}

Réponds UNIQUEMENT en appelant l'outil approprié avec les bons arguments extraits et nettoyés.`;

        const messages = [
          new SystemMessage(systemPrompt),
          new HumanMessage(input),
        ];

        // Debug: Log LLM request for parsing
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔵 LLM CALL (Parsing) - REQUEST:');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('System (full):');
        console.log(systemPrompt);
        console.log('User:', input);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        
        const response = await modelWithTools.invoke(messages);

        // Debug: Log LLM response for parsing
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔵 LLM CALL (Parsing) - RESPONSE:');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('Content:', response.content);
        console.log('Tool Calls:', response.tool_calls?.map(tc => ({
          name: tc.name,
          args: tc.args,
        })));
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (response.tool_calls && response.tool_calls.length > 0) {
          const toolCall = response.tool_calls[0];
          return {
            toolName: toolCall.name,
            args: toolCall.args,
          };
        }

        return null;
      } catch (error) {
        console.error('Error parsing command with LLM:', error);
        return null;
      }
    }

    function askQuestion() {
      rl.question('> ', async (input) => {
        if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
          console.log('\n👋 Goodbye!');
          await client.close();
          rl.close();
          process.exit(0);
        }

        if (!input.trim()) {
          askQuestion();
          return;
        }

        try {
          console.log('\n🤔 Parsing command with LLM...');
          const parsed = await parseCommand(input, tools);
          
          if (!parsed) {
            console.error('\n❌ Error: Could not parse command. Available tools:', tools.map((t) => t.name).join(', '));
            console.log('   Examples: "météo à Paris", "search TypeScript", "weather in London"\n');
            askQuestion();
            return;
          }

          const { toolName, args } = parsed;

          // Debug: Log MCP Server request
          console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('🟢 MCP SERVER CALL - REQUEST:');
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('Tool:', toolName);
          console.log('Arguments:', JSON.stringify(args, null, 2));
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
          
          const result = await client.callTool({
            name: toolName,
            arguments: args,
          });

          // Debug: Log MCP Server response
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('🟢 MCP SERVER CALL - RESPONSE:');
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('Result:', JSON.stringify(result, null, 2));
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

          // Extract text content from result
          let toolResultText = '';
          if (result.content && Array.isArray(result.content) && result.content.length > 0) {
            const textContent = result.content.find((c: any) => c.type === 'text');
            if (textContent) {
              toolResultText = textContent.text;
            } else {
              toolResultText = JSON.stringify(result, null, 2);
            }
          } else {
            toolResultText = JSON.stringify(result, null, 2);
          }

          // Use LLM to interpret the result and answer the user's question
          const interpretationSystemPrompt = `Tu es un assistant intelligent qui répond aux questions des utilisateurs en français de manière naturelle et amicale.

L'utilisateur a posé une question et tu as obtenu des informations via un outil. Utilise ces informations pour répondre à sa question de manière claire et utile.

Si la question nécessite une interprétation ou un conseil (comme "dois-je prendre mon parapluie?"), donne une réponse directe et pratique basée sur les données météo.`;

          const interpretationUserPrompt = `Question de l'utilisateur: ${input}

Résultat de l'outil ${toolName}:
${toolResultText}

Réponds à la question de l'utilisateur de manière naturelle et utile en français.`;

          // Debug: Log LLM request for interpretation
          console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('🔵 LLM CALL (Interpretation) - REQUEST:');
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('System:', interpretationSystemPrompt);
          console.log('User (full):');
          console.log(interpretationUserPrompt);
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

          const interpretationResponse = await model.invoke([
            new SystemMessage(interpretationSystemPrompt),
            new HumanMessage(interpretationUserPrompt),
          ]);

          // Debug: Log LLM response for interpretation
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('🔵 LLM CALL (Interpretation) - RESPONSE:');
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('Content:', interpretationResponse.content);
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

          const interpretation = interpretationResponse.content.toString();
          console.log('\n💬 Réponse finale:');
          console.log(interpretation);
          console.log();
        } catch (error) {
          console.error('\n❌ Error:', error instanceof Error ? error.message : error);
          console.log();
        }

        askQuestion();
      });
    }

    askQuestion();
  } catch (error) {
    console.error('Failed to connect to MCP server:', error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

