export type Direction = 'N' | 'E' | 'S' | 'W';

export type TileType =
  | 'empty'
  | 'wall'
  | 'start'
  | 'goal'
  | 'crystal'
  | 'quiz_gate'
  | 'switch'
  | 'door'
  | 'pit'
  | 'portal_a'
  | 'portal_b';

export type BlockType =
  | 'MOVE_FORWARD'
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'COLLECT'
  | 'JUMP_OVER'
  | 'REPEAT'
  | 'IF_WALL_RIGHT'
  | 'IF_WALL_LEFT'
  | 'CALL_FN1'
  | 'IF_CRYSTAL'
  | 'IF_PIT';

export interface CodeBlock {
  id: string;
  type: BlockType;
  repeatCount?: number;
  children?: CodeBlock[];
}

export interface QuizQuestion {
  id: string;
  topic:
    | 'ลำดับคำสั่ง'
    | 'วนซ้ำ (Loop)'
    | 'เงื่อนไข (If-Else)'
    | 'ผังงาน (Flowchart)'
    | 'ตรรกะและอัลกอริทึม'
    | 'ฟังก์ชันและโครงสร้างย่อย';
  gradeLevel: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GridPoint {
  row: number;
  col: number;
}

export type WorldId = 1 | 2 | 3 | 4 | 5;

export interface StageDefinition {
  stageNumber: number;
  worldId: WorldId;
  worldName: string;
  title: string;
  subtitle: string;
  hint: string;
  gradeTag: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  rows: number;
  cols: number;
  grid: TileType[][];
  start: GridPoint;
  startDir: Direction;
  goal: GridPoint;
  parBlocks: number;
  maxBlocks: number;
  allowedBlocks: BlockType[];
  quizQuestion?: QuizQuestion;
  isDaily?: boolean;
  dailyDate?: string;
}

export interface SimulationStep {
  stepIndex: number;
  blockId: string;
  row: number;
  col: number;
  dir: Direction;
  collectedCrystals: string[];
  switchesPressed: string[];
  doorsOpened: boolean;
  unlockedQuizGates: string[];
  event:
    | 'move'
    | 'turn'
    | 'jump'
    | 'collect'
    | 'switch'
    | 'portal'
    | 'quiz_gate'
    | 'bump_wall'
    | 'fell_pit'
    | 'goal'
    | 'out_of_steps';
  message: string;
}

export interface SimulationResult {
  steps: SimulationStep[];
  status: 'victory' | 'needs_quiz' | 'failed' | 'incomplete';
  quizGateKey?: string;
  finalRow: number;
  finalCol: number;
  finalDir: Direction;
  crystalsCollected: number;
  totalCrystals: number;
  blocksUsed: number;
  stars: number;
  scoreEarned: number;
  coinsEarned: number;
  failureReason?: string;
}

export interface RobotCosmetics {
  chassis: 'mint' | 'lavender' | 'peach' | 'sky' | 'rose' | 'butter';
  hat: 'none' | 'cap' | 'cat_ears' | 'crown' | 'headphones' | 'halo';
  visor: 'happy' | 'star' | 'cyber' | 'wink';
  trail: 'spark' | 'hearts' | 'bubbles' | 'rainbow';
}

export interface ShopItem {
  id: string;
  category: 'chassis' | 'hat' | 'visor' | 'trail' | 'reward';
  value: string;
  name: string;
  description: string;
  price: number;
  accentHex: string;
  badgeText?: string;
}

export type SchoolPlanTier = 'trial' | 'starter' | 'school' | 'enterprise';
export type SchoolStatus = 'active' | 'suspended';

export interface SchoolRecord {
  id: number;
  code: string;
  name: string;
  planTier: SchoolPlanTier;
  maxClassrooms: number;
  maxStudents: number;
  maxTeachers: number;
  status: SchoolStatus;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  expiresAt: string | null;
  createdAt: string;
  classroomCount?: number;
  studentCount?: number;
  teacherCount?: number;
}

export interface SchoolClassroom {
  id: number;
  schoolId: number;
  name: string;
  gradeLevel: string;
  joinCode: string;
  teacherUid: string | null;
  isActive: boolean;
  studentCount?: number;
  createdAt: string;
}

export interface SchoolInquiry {
  id: number;
  schoolName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requestedPlan: SchoolPlanTier;
  estimatedClassrooms: number;
  message: string;
  status: 'new' | 'contacted' | 'approved' | 'closed';
  createdAt: string;
}

export interface SchoolQuotaSummary {
  school: SchoolRecord;
  usedClassrooms: number;
  usedStudents: number;
  usedTeachers: number;
  classrooms: SchoolClassroom[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'student' | 'teacher';
  classroom: string;
  totalScore: number;
  coins: number;
  highestStage: number;
  totalStars: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  duelWins: number;
  robotConfig: RobotCosmetics;
  unlockedItems: string[];
  isCloudSynced?: boolean;
  schoolId?: number;
  schoolCode?: string;
  schoolName?: string;
  planTier?: SchoolPlanTier;
  classroomId?: number | null;
  isSchoolAdmin?: boolean;
}

export interface StageProgressRecord {
  stageNumber: number;
  stars: number;
  bestBlocks: number;
  bestScore: number;
  attempts: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  classroom: string;
  totalScore: number;
  highestStage: number;
  totalStars: number;
  duelWins: number;
  dailyStreak: number;
  robotConfig: RobotCosmetics;
  online?: boolean;
}

export interface HomeworkAssignment {
  id: number;
  title: string;
  description: string;
  classroom: string;
  targetStage: number;
  maxBlocks: number;
  dueDate: string;
  teacherUid: string;
  teacherName: string;
  createdAt: string;
}

export interface HomeworkSubmission {
  id: number;
  assignmentId: number;
  studentUid: string;
  studentName: string;
  classroom: string;
  stageNumber: number;
  blocksJson: string;
  blocksCount: number;
  note: string;
  status: 'submitted' | 'graded';
  grade: number | null;
  teacherFeedback: string;
  submittedAt: string;
}

export interface ChatMessage {
  id: number | string;
  groupId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'student' | 'teacher';
  message: string;
  createdAt: string;
}

export interface DuelPlayerState {
  uid: string;
  displayName: string;
  classroom: string;
  score: number;
  roundIndex: number;
  answeredCurrent: boolean;
  robotConfig: RobotCosmetics;
}

export interface DuelRoomState {
  roomCode: string;
  schoolId?: number;
  status: 'waiting' | 'active' | 'finished';
  players: DuelPlayerState[];
  currentRound: number;
  totalRounds: number;
  questions: QuizQuestion[];
  winnerUid?: string | null;
  createdAt: number;
}

export type AppScreenMode =
  | 'play'
  | 'daily'
  | 'sandbox'
  | 'duel'
  | 'leaderboard'
  | 'shop'
  | 'classroom'
  | 'teacher';

export type GameShellState =
  | 'landing'
  | 'title'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'super_admin';
