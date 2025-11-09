import { LangChainClient } from './client.js';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function main() {
  console.log('🚀 Initialisation du client LangChain avec GPT-4...\n');

  const client = new LangChainClient();

  console.log('✅ Client initialisé. Tapez votre question (ou "exit" pour quitter):\n');

  function askQuestion() {
    rl.question('> ', async (input) => {
      if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
        console.log('\n👋 Au revoir!');
        rl.close();
        process.exit(0);
      }

      if (!input.trim()) {
        askQuestion();
        return;
      }

      try {
        console.log('\n🤔 Traitement en cours...\n');
        const response = await client.query(input);
        console.log(`\n💬 Réponse:\n${response}\n`);
      } catch (error) {
        console.error('\n❌ Erreur:', error);
      }

      askQuestion();
    });
  }

  askQuestion();
}

main().catch((error) => {
  console.error('Erreur fatale:', error);
  process.exit(1);
});

