const axios = require('axios');
const { sendMessage } = require('../handles/sendMessage');

/* ======================
   🧠 MÉMOIRE EN RAM
   ====================== */
const conversationMemory = {};
const MAX_MEMORY = 10;

/* ======================
   🛠️ UTILITAIRES
   ====================== */

function cleanText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[*|]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function humanize(text) {
  const starters = [
    ""
  ];
  return `${starters[Math.floor(Math.random() * starters.length)]} ${text}`;
}

function splitTextBySentence(text, maxLength = 1800) {
  const sentences = text.match(/[^.!?]+[.!?]+|\s*$/g) || [];
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + sentence).length > maxLength) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/* ======================
   🧠 MÉMOIRE
   ====================== */

function getMemory(userId) {
  if (!conversationMemory[userId]) {
    conversationMemory[userId] = [];
  }
  return conversationMemory[userId];
}

function saveMemory(userId, role, content) {
  const memory = getMemory(userId);
  memory.push({ role, content });
  if (memory.length > MAX_MEMORY) {
    memory.splice(0, memory.length - MAX_MEMORY);
  }
}

/* ======================
   🔁 APIS DE SECOURS
   ====================== */

async function callApis(prompt) {
  const apis = [
    {
      name: 'Copilot',
      url: 'https://delfaapiai.vercel.app/ai/copilot',
      params: { message: prompt, model: 'default' }
    },
    {
      name: 'OSS',
      url: 'https://delfaapiai.vercel.app/ai/oss',
      params: { text: prompt }
    },
    {
      name: 'Venice',
      url: 'https://delfaapiai.vercel.app/ai/venice',
      params: { question: prompt }
    },
    {
      name: 'ChatGPT-4-Free',
      url: 'https://delfaapiai.vercel.app/ai/chatgptfree',
      params: { prompt, model: 'chatgpt4' }
    },
    {
      name: 'ChatGPT-3-Free',
      url: 'https://delfaapiai.vercel.app/ai/chatgptfree',
      params: { prompt, model: 'chatgpt3' }
    }
  ];

  for (const api of apis) {
    try {
      const { data } = await axios.get(api.url, {
        params: api.params,
        timeout: 25000
      });

      const reply =
        data.answer ||
        data.response ||
        data.result ||
        data.message ||
        data.text ||
        null;

      if (reply && reply.trim().length > 5) {
        console.log(`✅ Réponse via ${api.name}`);
        return reply;
      }

    } catch (err) {
      console.warn(`⚠️ ${api.name} indisponible`);
    }
  }

  return null;
}

/* ======================
   🚀 COMMANDE GPT4
   ====================== */

module.exports = {
  name: 'gpt4',
  description: 'AI conversationnelle multi-API',
  author: 'Delfa',

  async execute(senderId, args, pageAccessToken) {
    const prompt = args.join(' ');
    if (!prompt) {
      return sendMessage(senderId, { text: 'Pose-moi une question 🙂' }, pageAccessToken);
    }

    const history = getMemory(senderId)
      .map(m => `${m.role === 'user' ? 'Utilisateur' : 'Assistant'} : ${m.content}`)
      .join('\n');

    const systemPrompt = `
Tu es une IA conversationnelle naturelle, comme ChatGPT.
Tu réponds directement à la question.
Tu te souviens du contexte.
Réponse claire, humaine et fluide.
`;

    const finalPrompt = `
${systemPrompt}

📚 Historique :
${history || 'Aucun historique.'}

❓ Question :
${prompt}
`;

    try {
      const reply = await callApis(finalPrompt);

      if (!reply) {
        return sendMessage(
          senderId,
          { text: "Je rencontre un souci technique, peux-tu reformuler ta question ?" },
          pageAccessToken
        );
      }

      const finalText = humanize(cleanText(reply));
      const messages = splitTextBySentence(finalText);

      for (const msg of messages) {
        await sendMessage(senderId, { text: msg }, pageAccessToken);
      }

      saveMemory(senderId, 'user', prompt);
      saveMemory(senderId, 'assistant', finalText);

    } catch (err) {
      console.error('❌ Erreur générale:', err.message);
      return sendMessage(
        senderId,
        { text: 'Une erreur est survenue. Réessaie plus tard.' },
        pageAccessToken
      );
    }
  }
};
