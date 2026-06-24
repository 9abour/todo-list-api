import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config();

const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

export const connectDB = async () => {
  try {
    await client.connect();
    console.log('✅ Database connected');
  } catch (error) {
    console.log('❌ Failed to connect db:', error);
    throw new Error('connecting to the database');
  }
};

export { client };
