import bcrypt from 'bcrypt';
import { Router } from 'express';
import { createUser, findUserByEmail } from '../models/user.model';

const authRoutes = Router();

// Register
authRoutes.post('/register', async (req, res) => {
  const { email, name, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and Password are required' });
  }

  try {
    // Check if email already registered in database
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res
        .status(409)
        .json({ error: 'Email already in use, please login' });
    }

    // Create new user
    const newUser = await createUser({ email, password, name });

    res.status(201).json({
      message: 'Congrats, your account have been created',
      user: newUser,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// Login
authRoutes.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'Please register first' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Save session
    // @ts-ignore
    req.session.userId = user.id;
    req.session.save();

    res.status(200).json({ message: 'Logged in' });
  } catch (error) {
    console.error(error);
    res.status(500).json('Failed to login');
  }
});

// Logout
authRoutes.get('/logout', async (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error(error);
      return res.status(500).json({ error: 'Could not logout' });
    }

    res.status(200).json({ message: 'Logged out successfully' });
  });
});

export default authRoutes;
