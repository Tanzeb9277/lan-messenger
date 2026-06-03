import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import { verifyToken } from './middleware/auth.js';
import db from './db/client.js';

const PORT = parseInt(process.env.PORT || '3001', 10);
const CORS_ORIGIN = process.env.CORS_ORIGIN || true;

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const youtubeByRoom = new Map();

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());
app.use('/api/auth', authRoutes);

app.get('/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'degraded' });
  }
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const user = verifyToken(token);
  if (!user) return next(new Error('Unauthorized'));
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  console.log(`${socket.user.username} connected`);

  socket.on('join_room', async (roomId) => {
    const roomKey = String(roomId);
    socket.join(roomKey);
    socket.data.roomId = roomId;

    const messages = await db.query(
      `SELECT m.id, m.content, m.created_at, u.username
       FROM messages m JOIN users u ON m.user_id = u.id
       WHERE m.room_id = $1
       ORDER BY m.created_at DESC LIMIT 50`,
      [roomId]
    );
    socket.emit('message_history', messages.rows.reverse());

    const youtube = youtubeByRoom.get(roomKey);
    if (youtube) {
      socket.emit('youtube_share', youtube);
    }
  });

  socket.on('send_message', async ({ roomId, content }) => {
    if (!content?.trim()) return;

    const result = await db.query(
      `INSERT INTO messages (room_id, user_id, content)
       VALUES ($1, $2, $3) RETURNING id, created_at`,
      [roomId, socket.user.id, content.trim()]
    );
    const message = {
      id: result.rows[0].id,
      content: content.trim(),
      created_at: result.rows[0].created_at,
      username: socket.user.username,
    };
    io.to(String(roomId)).emit('new_message', message);
  });

  socket.on('youtube_share', (data) => {
    const roomId = socket.data.roomId;
    if (roomId == null) return;

    const roomKey = String(roomId);

    if (data === null) {
      youtubeByRoom.delete(roomKey);
      io.to(roomKey).emit('youtube_share', null);
      return;
    }

    if (!data.videoId || !data.sharedBy) return;

    youtubeByRoom.set(roomKey, { videoId: data.videoId, sharedBy: data.sharedBy });
    io.to(roomKey).emit('youtube_share', { videoId: data.videoId, sharedBy: data.sharedBy });
  });

  socket.on('typing', ({ roomId }) => {
    socket.to(String(roomId)).emit('user_typing', { username: socket.user.username });
  });

  socket.on('disconnect', () => {
    console.log(`${socket.user.username} disconnected`);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
