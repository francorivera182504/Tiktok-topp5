const express = require('express');
const http = require('http');
const { WebcastPushConnection } = require('tiktok-live-connector');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 3000;
const TIKTOK_USER = process.env.TIKTOK_USER; // tu username sin @

let ranking = {}; // { usuario: monedas }

function getTop5() {
  return Object.entries(ranking)
    .sort((a,b) => b[1] - a[1])
    .slice(0,5)
    .map(([user,coins],i) => ({ position: i+1, user, coins }));
}

app.get('/', (req,res) => res.send('TikTok Top5 listener running'));

// Simulación de donación
app.use(express.json());
app.post('/simulate', (req,res) => {
  const { user, coins } = req.body;
  if (!user || !coins) return res.status(400).send('user & coins required');
  ranking[user] = (ranking[user] || 0) + Number(coins);
  io.emit('top5', getTop5());
  res.sendStatus(200);
});

io.on('connection', socket => {
  socket.emit('top5', getTop5());
});

server.listen(PORT, () => console.log(`Listening on ${PORT}`));

if (TIKTOK_USER) {
  const tiktok = new WebcastPushConnection(TIKTOK_USER);

  tiktok.connect()
    .then(() => console.log('Connected to TikTok Live for', TIKTOK_USER))
    .catch(err => console.error('TikTok connect error:', err));

  tiktok.on('gift', data => {
    const user = data.uniqueId || 'unknown';
    const diamond = data.gift?.diamondCount || 0;
    const repeat = data.repeatCount || 1;
    const coins = diamond * repeat;

    ranking[user] = (ranking[user] || 0) + coins;
    io.emit('top5', getTop5());
    console.log('Gift from', user, 'coins:', coins);
  });
}
