import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getAllTasks,
  getTaskById,
  TaskStatus,
  updateTask,
} from '../models/tasks.model';

const tasksRoutes = Router();

// Create task
tasksRoutes.post('/', async (req, res) => {
  const { title, description } = req.body || {};

  if (!title) {
    return res.status(400).json({ error: 'Title is missing' });
  }

  try {
    const task = await createTask({
      userId: req.session?.userId!,
      title,
      description,
    });

    res.status(201).json({ message: 'Task created successfully', task });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Update task
tasksRoutes.patch('/:taskId', async (req, res) => {
  const {
    title,
    description,
    status,
  }: { title: string; description?: string; status: TaskStatus } =
    req.body || {};
  const taskId = Number(req.params.taskId);
  const userId = req.user.id;

  if (Number.isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  // Check if no fields provided or unknown fields has been sent
  if (Object.keys(req.body || {}).length === 0) {
    return res
      .status(400)
      .json({ error: 'At least one field must be provided for updates' });
  }

  // Prevent saving incorrect status value
  const allowedStatusValues = ['pending', 'in_progress', 'done'];
  if (status && !allowedStatusValues.includes(status)) {
    return res.status(400).json({ error: 'Please provide correct status' });
  }

  // Prevent update the task if title provided, but without a value
  if (typeof title === 'string' && title.length === 0) {
    return res.status(400).json({ error: 'Task title should not be empty' });
  }

  try {
    const updatedTask = await updateTask(taskId, userId!, {
      title,
      description,
      status,
    });

    // If the user does not own this task, prevent them with 400 error or if the task not exists at all
    if (!updatedTask) res.status(400).json({ error: 'Task not found' });

    res
      .status(200)
      .json({ message: 'Task updated successfully', task: updatedTask });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// Delete task
tasksRoutes.delete('/:taskId', async (req, res) => {
  const taskId = parseInt(req.params.taskId);
  const userId = req.user.id!;

  if (Number.isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  try {
    const deleted = await deleteTask(taskId, userId);

    if (!deleted) {
      return res.status(400).json({ error: 'Task not found' });
    }

    res.status(200).json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

// Get all tasks (filtered by status)
tasksRoutes.get('/', async (req, res) => {
  const userId = req.user.id;
  const statusStr = (req.query as { status: string })?.status;

  const allowedStatus = ['pending', 'in_progress', 'done'];

  try {
    const statusArr: TaskStatus[] = [];

    // Clean up status param, and make sure all status are allowed
    if (statusStr && statusStr.length > 0) {
      for (const status of statusStr.split(',')) {
        const currentCleanStatus = status.trim() as TaskStatus;

        // Skip duplicated status
        if (statusArr.includes(currentCleanStatus)) continue;

        // Prevent not allowed status values
        if (!allowedStatus.includes(currentCleanStatus)) {
          return res.status(400).json({
            error:
              'Please make sure to include correct status values e.g: (pending, in_progress, done)',
          });
        }

        statusArr.push(currentCleanStatus);
      }
    }

    const providedAllAllowedStatusValues =
      statusArr.length === allowedStatus.length;

    // Get all tasks and include status if provided
    const tasks = await getAllTasks(
      userId,
      !providedAllAllowedStatusValues ? statusArr : undefined
    );

    res.status(200).json({ tasks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to list tasks' });
  }
});

// Get task by ID
tasksRoutes.get('/:taskId', async (req, res) => {
  const taskId = Number(req.params.taskId);
  const userId = req.user.id;

  if (Number.isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  try {
    const task = await getTaskById(taskId, userId);

    if (!task) {
      return res.status(400).json({ error: 'Task not found' });
    }

    res.status(200).json({ task });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to get task' });
  }
});

export default tasksRoutes;
