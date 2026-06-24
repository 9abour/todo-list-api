import express from 'express';
import session from 'express-session';
import { requireAuth } from './middleware/auth.middleware';
import authRoutes from './routes/auth.routes';
import tasksRoutes from './routes/tasks.routes';

const app = express();

app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.get('/', (_req, res) => {
  res.json({ message: 'Todo List API is running' });
});

// Routes
app.use('/auth', authRoutes); // Public
app.use('/tasks', requireAuth, tasksRoutes); // Protected

export default app;
