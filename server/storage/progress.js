// Una base por curso. Cada operación se limita al usuario autenticado.
export function progressStore(execute) {
  return {
    async get(userId) {
      return execute(
        `SELECT assignment_id, completed_at FROM campus_progress
         WHERE user_id = ? ORDER BY completed_at DESC, assignment_id`,
        [userId],
      )
    },
    async set(userId, assignmentId, completedAt) {
      if (completedAt === null) {
        await execute(
          'DELETE FROM campus_progress WHERE user_id = ? AND assignment_id = ?',
          [userId, assignmentId],
        )
      } else {
        await execute(
          `INSERT INTO campus_progress (user_id, assignment_id, completed_at) VALUES (?, ?, ?)
           ON CONFLICT (user_id, assignment_id) DO UPDATE SET completed_at = excluded.completed_at`,
          [userId, assignmentId, completedAt],
        )
      }
    },
  }
}
