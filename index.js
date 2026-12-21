const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const { handleMessage, setupCommands } = require('./handles/handleMessage');
const { handlePostback } = require('./handles/handlePostback');

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'pagebot';
const PAGE_ACCESS_TOKEN =
  process.env.PAGE_ACCESS_TOKEN || fs.readFileSync('token.txt', 'utf8').trim();
const APP_SECRET = process.env.APP_SECRET;

if (!APP_SECRET) {
  console.error('Variable APP_SECRET manquante');
  process.exit(1);
}

const app = express();
// On garde le corps brut pour vérifier la signature de Meta
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));

function signatureValide(req) {
  const recue = Buffer.from(req.get('x-hub-signature-256') || '');
  const attendue = Buffer.from(
    'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(req.rawBody || '').digest('hex')
  );
  return recue.length === attendue.length && crypto.timingSafeEqual(recue, attendue);
}

// Évite qu'une erreur dans un handler fasse planter le bot
function executer(fn) {
  Promise.resolve().then(fn).catch((err) => console.error(err));
}

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('WEBHOOK_VERIFIED');
    return res.status(200).send(req.query['hub.challenge']);
  }
  res.sendStatus(403);
});

app.post('/webhook', (req, res) => {
  if (!signatureValide(req)) return res.sendStatus(401);
  if (req.body.object !== 'page') return res.sendStatus(404);

  res.status(200).send('EVENT_RECEIVED');

  for (const entry of req.body.entry || []) {
    for (const event of entry.messaging || []) {
      if (event.message) {
        executer(() => handleMessage(event, PAGE_ACCESS_TOKEN));
      } else if (event.postback) {
        executer(() => handlePostback(event, PAGE_ACCESS_TOKEN));
      }
    }
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  // Une seule fois au démarrage, plus à chaque message
  executer(() => setupCommands(PAGE_ACCESS_TOKEN));
});
