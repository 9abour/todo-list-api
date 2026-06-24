import bcrypt from 'bcrypt';
import { client } from '../config/db';

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string | null;
  create_at: Date;
  updated_at: Date;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  create_at: Date;
  updated_at: Date;
}

const mapRow = (row: UserRow) => {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createAt: row.create_at,
    updatedAt: row.updated_at,
  };
};

export const createUser = async (input: {
  email: string;
  password: string;
  name?: string;
}) => {
  const { email, password, name } = input || {};
  const passwordHashed = await bcrypt.hash(password, 10);

  const result = await client.query(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1, $2, $3)
     RETURNING id, email, name, password_hash, created_at, updated_at`,
    [email, passwordHashed, name ?? null]
  );

  return mapRow(result.rows[0]);
};

export const findUserByEmail = async (
  email: string
): Promise<UserRow | null> => {
  const result = await client.query(
    `SELECT id, email, password_hash, name, created_at, updated_at
     FROM users WHERE email = $1`,
    [email]
  );

  return result.rows[0] ?? null;
};

export const findUserByID = async (id: string) => {
  const result = await client.query(
    `SELECT id, email, password_hash, name, created_at, updated_at
     FROM users WHERE id = $1`,
    [id]
  );

  return result.rows[0] ?? null;
};
