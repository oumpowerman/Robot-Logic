import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('student'),
  classroom: text('classroom').notNull().default('ม.1/1'),
  totalScore: integer('total_score').notNull().default(0),
  coins: integer('coins').notNull().default(0),
  highestStage: integer('highest_stage').notNull().default(1),
  totalStars: integer('total_stars').notNull().default(0),
  dailyStreak: integer('daily_streak').notNull().default(0),
  lastDailyDate: text('last_daily_date'),
  duelWins: integer('duel_wins').notNull().default(0),
  robotConfig: text('robot_config')
    .notNull()
    .default('{"chassis":"mint","hat":"none","visor":"happy","trail":"spark"}'),
  unlockedItems: text('unlocked_items')
    .notNull()
    .default('["chassis_mint","visor_happy","trail_spark"]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const stageProgress = pgTable(
  'stage_progress',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    stageNumber: integer('stage_number').notNull(),
    stars: integer('stars').notNull().default(1),
    bestBlocks: integer('best_blocks').notNull(),
    bestScore: integer('best_score').notNull().default(0),
    attempts: integer('attempts').notNull().default(1),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('stage_progress_user_stage_idx').on(table.userUid, table.stageNumber),
  ]
);

export const dailyCompletions = pgTable(
  'daily_completions',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    challengeDate: text('challenge_date').notNull(),
    score: integer('score').notNull(),
    blocksUsed: integer('blocks_used').notNull(),
    quizCorrect: boolean('quiz_correct').notNull().default(true),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('daily_completions_user_date_idx').on(table.userUid, table.challengeDate),
  ]
);

export const homeworkAssignments = pgTable('homework_assignments', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  classroom: text('classroom').notNull().default('ทุกห้อง'),
  targetStage: integer('target_stage').notNull().default(1),
  maxBlocks: integer('max_blocks').notNull().default(12),
  dueDate: text('due_date').notNull(),
  teacherUid: text('teacher_uid').notNull(),
  teacherName: text('teacher_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const homeworkSubmissions = pgTable('homework_submissions', {
  id: serial('id').primaryKey(),
  assignmentId: integer('assignment_id')
    .references(() => homeworkAssignments.id)
    .notNull(),
  studentUid: text('student_uid').notNull(),
  studentName: text('student_name').notNull(),
  classroom: text('classroom').notNull(),
  stageNumber: integer('stage_number').notNull(),
  blocksJson: text('blocks_json').notNull(),
  blocksCount: integer('blocks_count').notNull(),
  note: text('note').notNull().default(''),
  status: text('status').notNull().default('submitted'),
  grade: integer('grade'),
  teacherFeedback: text('teacher_feedback').notNull().default(''),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  groupId: text('group_id').notNull(),
  senderUid: text('sender_uid').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull().default('student'),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rewardRedemptions = pgTable('reward_redemptions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  userName: text('user_name').notNull(),
  rewardId: text('reward_id').notNull(),
  rewardTitle: text('reward_title').notNull(),
  costCoins: integer('cost_coins').notNull(),
  redeemedAt: timestamp('redeemed_at').defaultNow().notNull(),
});

export const homeworkAssignmentsRelations = relations(homeworkAssignments, ({ many }) => ({
  submissions: many(homeworkSubmissions),
}));

export const homeworkSubmissionsRelations = relations(homeworkSubmissions, ({ one }) => ({
  assignment: one(homeworkAssignments, {
    fields: [homeworkSubmissions.assignmentId],
    references: [homeworkAssignments.id],
  }),
}));
