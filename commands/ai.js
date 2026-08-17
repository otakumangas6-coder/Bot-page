const axios = require('axios');
const { sendMessage } = require('../handles/sendMessage');

module.exports = {
  name: 'ai',
  description: 'Chat with AI (ChatGPT Free API)',
  usage: 'ai [your message]',
  author: 'Delfa Frost',
  async execute(senderId, args, pageAccessToken) {
    const prompt = args.join(' ');
    if (!prompt) {
      return sendMessage(
        senderId,
        { text: "Usage: ai <your message>" },
        pageAccessToken
      );
    }

    try {
      const { data } = await axios.get(
        'https://delfaapiai.vercel.app/ai/chatgptfree',
        {
          params: {
            prompt: prompt,
            model: 'chatgpt4'
          }
        }
      );

      // Selon la structure de la réponse API
      const reply =
        data.response ||
        data.result ||
        data.answer ||
        "Aucune réponse reçue.";

      sendMessage(senderId, { text: reply }, pageAccessToken);

    } catch (error) {
      console.error(error);
      sendMessage(
        senderId,
        { text: "❌ Erreur AI. Réessaie plus tard." },
        pageAccessToken
      );
    }
  
}
};
