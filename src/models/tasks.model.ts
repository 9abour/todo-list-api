import { client } from '../config/db';

interface TaskRow {
  id: number;
  user_id: number;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'done';
  create_at: Date;
  updated_at: Date;
}

interface Task {
  id: number;
  userId: number;
  title: string;
  description?: string;
  status: TaskStatus;
  createAt: Date;
  updatedAt: Date;
}

export type TaskStatus = 'pending' | 'in_progress' | 'done';

interface UpdateTaskInput {
  title: string;
  description: string;
  status: TaskStatus;
}

const mapRow = (row: TaskRow) => {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    status: row.status,
    createAt: row.create_at,
    updatedAt: row.updated_at,
  };
};

// Create task query
export const createTask = async (input: {
  userId: number;
  title: string;
  description?: string;
}) => {
  const result = await client.query(
    `INSERT INTO tasks (user_id, title, description)
     VALUES($1, $2, $3)
     RETURNING *
    `,
    [input.userId, input.title, input?.description ?? null]
  );

  return mapRow(result.rows[0]);
};

// Update task query
export const updateTask = async (
  id: number,
  userId: number,
  data: {
    title?: string;
    description?: string;
    status?: string;
  }
) => {
  const setAssignments = [];
  const queryValues = [];
  let paramIndex = 1;

  const allowedFields: Record<keyof UpdateTaskInput, string> = {
    title: 'title',
    description: 'description',
    status: 'status',
  };

  for (const [tsKey, dbColumn] of Object.entries(allowedFields)) {
    const value = data[tsKey as keyof UpdateTaskInput];

    if (value !== undefined) {
      setAssignments.push(`${dbColumn} = $${paramIndex++}`);
      queryValues.push(value);
    }
  }

  setAssignments.push(`updated_at = NOW()`);
  queryValues.push(id);
  queryValues.push(userId);

  const idParamIndex = paramIndex;

  const sql = `
    UPDATE tasks
    SET ${setAssignments.join(', ')}
    WHERE id = $${idParamIndex} AND user_id = $${idParamIndex + 1}
    RETURNING *
    `;

  const result = await client.query(sql, queryValues);

  return result.rows[0] ? mapRow(result.rows[0]) : null;
};

// Delete task query
export const deleteTask = async (taskId: number, userId: number) => {
  const result = await client.query(
    `DELETE FROM tasks
     WHERE id = $1 AND user_id = $2
    `,
    [taskId, userId]
  );

  return (result.rowCount ?? 0) > 0;
};

// Get all tasks query
export const getAllTasks = async (userId: number, status?: TaskStatus[]) => {
  const sql = `
   SELECT * FROM tasks
   WHERE user_id = $1 ${status && status.length > 0 ? ` AND status = ANY($2)` : ''}
  `;

  const queryValues = status && status.length > 0 ? [userId, status] : [userId];

  const result = await client.query(sql, queryValues);

  return result.rows ?? [];
};

// Get task query by id
export const getTaskById = async (taskId: number, userId: number) => {
  const result = await client.query(
    `SELECT * FROM tasks
     WHERE id = $1 AND user_id = $2
    `,
    [taskId, userId]
  );

  return result.rows[0] ? mapRow(result.rows[0]) : null;
};
