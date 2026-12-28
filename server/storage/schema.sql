CREATE TABLE IF NOT EXISTS campus_progress (
  user_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, assignment_id)
);
