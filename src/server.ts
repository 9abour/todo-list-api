import app from './app';
import { connectDB } from './config/db';

const PORT = process.env.PORT ?? 3000;

const start = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`🚀 Server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    if (error instanceof Error) {
      console.error('❌ Failed to start:', error);
      process.exit(1);
    } else {
      console.error('An unexpected error occurred', error);
    }
  }
};

start();
