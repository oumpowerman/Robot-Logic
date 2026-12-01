import type {
  BlockType,
  CodeBlock,
  Direction,
  GridPoint,
  StageDefinition,
  TileType,
  WorldId,
} from '../types/game.ts';
import { countCodeBlocks } from './engine.ts';
import { getQuizForStage } from './quizzes.ts';
import { solveProceduralStage } from './stageSolutions.ts';

export interface CurriculumChapterSummary {
  id: string;
  rangeLabel: string;
  gradeTag: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  worldId: WorldId;
  title: string;
  coreConcept: string;
  whatItTeaches: string[];
  unlockedBlocks: BlockType[];
  boardMechanics: TileType[];
  designGuide: string;
  accentHex: string;
  badgeBg: string;
}

export const CURRICULUM_STAGE_RANGES: CurriculumChapterSummary[] = [
  {
    id: 'ch1-sequence',
    rangeLabel: 'ด่าน 1–10',
    gradeTag: 'ม.1',
    worldId: 1,
    title: 'บทที่ 1: พื้นฐานลำดับคำสั่งและทิศทาง (Sequence & Orientation)',
    coreConcept: 'การเรียงลำดับคำสั่งทีละขั้นตอนและการหมุนทิศทางจากมุมมองหุ่นยนต์',
    whatItTeaches: [
      'เข้าใจการทำงานตามลำดับก่อน-หลัง (Sequential Execution)',
      'แยกแยะการเลี้ยวซ้าย 90° และเลี้ยวขวา 90° ตามทิศที่หุ่นยนต์หันหน้าอยู่',
      'วางแผนเดินเก็บคริสตัลให้ครบทุกเม็ดก่อนเข้าสู่ธงเส้นชัย',
    ],
    unlockedBlocks: ['MOVE_FORWARD', 'TURN_LEFT', 'TURN_RIGHT', 'COLLECT'],
    boardMechanics: ['start', 'goal', 'empty', 'wall', 'crystal', 'quiz_gate'],
    designGuide: 'ใช้ตาราง 5x6 ทางเดินชัดเจน เลี้ยว 1–3 ครั้ง มีคริสตัล 1–2 จุด เหมาะสำหรับผู้เริ่มต้น',
    accentHex: '#10B981',
    badgeBg: '#ECFDF5',
  },
  {
    id: 'ch2-loop-pit',
    rangeLabel: 'ด่าน 11–25',
    gradeTag: 'ม.2',
    worldId: 1,
    title: 'บทที่ 2: การวนซ้ำ (Loop) และกระโดดข้ามหลุมพราง',
    coreConcept: 'การจดจำรูปแบบซ้ำ (Pattern Recognition) เพื่อยุบโค้ดด้วยบล็อกวนซ้ำ',
    whatItTeaches: [
      'ใช้บล็อก "วนซ้ำ (Repeat)" ลดจำนวนบล็อกจากทางตรงยาวหรือขั้นบันไดซ้ำๆ',
      'ใช้บล็อก "กระโดดข้าม (Jump)" ข้ามช่องหลุมพราง (Pit) โดยไม่ตกลงไป',
      'ฝึกคิดหาจำนวนบล็อกที่น้อยที่สุด (Par Blocks) เพื่อคว้า 3 ดาว',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
    ],
    boardMechanics: ['start', 'goal', 'wall', 'crystal', 'pit', 'quiz_gate'],
    designGuide: 'วางทางเดินเป็นจังหวะซ้ำกัน (เช่น เดิน-เดิน-เลี้ยว หรือ เดิน-กระโดด) เพื่อให้ใช้ Repeat ย่อโค้ดได้',
    accentHex: '#059669',
    badgeBg: '#E6F9F1',
  },
  {
    id: 'ch3-sensor-fn1',
    rangeLabel: 'ด่าน 26–40',
    gradeTag: 'ม.3',
    worldId: 2,
    title: 'บทที่ 3: เซนเซอร์ตรวจกำแพง และฟังก์ชันย่อย (Fn1)',
    coreConcept: 'การตัดสินใจอัตโนมัติเมื่อชนกำแพง และการย่อยปัญหาเป็นฟังก์ชัน Fn1',
    whatItTeaches: [
      'ใช้เซนเซอร์ "ถ้าชน -> เลี้ยวขวา / เลี้ยวซ้าย" แก้ด่านที่มีทางตรงยาวไม่เท่ากัน',
      'แยกชุดคำสั่งที่ใช้ซ้ำหลายจุดไปเขียนไว้ในแท็บ "ฟังก์ชัน Fn1" แล้วเรียกใช้ด้วยบล็อก Fn1',
      'ลดความซ้ำซ้อนของโปรแกรมหลัก (Modular Programming & Decomposition)',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
      'IF_WALL_RIGHT',
      'IF_WALL_LEFT',
      'CALL_FN1',
    ],
    boardMechanics: ['start', 'goal', 'wall', 'crystal', 'pit', 'quiz_gate'],
    designGuide: 'ออกแบบทางเดินรูปก้นหอยหรือหลายช่วงที่มีรูปแบบคล้ายกัน เพื่อให้เขียน Fn1 ชุดเดียวแล้วเรียกซ้ำได้',
    accentHex: '#3B82F6',
    badgeBg: '#EFF6FF',
  },
  {
    id: 'ch4-smart-cond',
    rangeLabel: 'ด่าน 41–50',
    gradeTag: 'ม.4',
    worldId: 3,
    title: 'บทที่ 4: เงื่อนไขอัจฉริยะ (ถ้ามีเพชร / ถ้ามีหลุม)',
    coreConcept: 'การสร้างอัลกอริทึมยืดหยุ่นที่ปรับตัวตามสิ่งที่อยู่บนกระดาน (Abstraction)',
    whatItTeaches: [
      'ใช้บล็อก "ถ้ามีเพชร -> เก็บ" ในลูปเพื่อให้หุ่นยนต์เก็บเพชรเฉพาะช่องที่มีโดยไม่เสียจังหวะ',
      'ใช้บล็อก "ถ้ามีหลุม -> ข้าม/เดิน" เพื่อให้หุ่นยนต์กระโดดข้ามอัตโนมัติเมื่อเจอหลุมข้างหน้า',
      'ผสานเงื่อนไขทั้งสองเข้าไว้ใน Fn1 เพื่อวิ่งเคลียร์หลายซอยที่มีเพชรและหลุมวางต่างกัน',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
      'IF_WALL_RIGHT',
      'IF_WALL_LEFT',
      'CALL_FN1',
      'IF_CRYSTAL',
      'IF_PIT',
    ],
    boardMechanics: ['start', 'goal', 'wall', 'crystal', 'pit', 'quiz_gate'],
    designGuide: 'วางหลุมและคริสตัลสลับตำแหน่งกันในแต่ละแถว เพื่อบังคับให้ใช้ IF_CRYSTAL และ IF_PIT แทนการเรียงคำสั่งตายตัว',
    accentHex: '#6366F1',
    badgeBg: '#EEF2FF',
  },
  {
    id: 'ch5-portals',
    rangeLabel: 'ด่าน 51–60',
    gradeTag: 'ม.4',
    worldId: 3,
    title: 'บทที่ 5: มิติพอร์ทัลวาร์ปคู่ขนาน (Portal A ↔ B)',
    coreConcept: 'การคำนวณพิกัดและทิศทางต่อเนื่องข้ามพื้นที่ที่ถูกกั้นด้วยกำแพงทึบ',
    whatItTeaches: [
      'เข้าใจกลไกพอร์ทัล: เมื่อเดินเข้าพอร์ทัล A หุ่นยนต์จะวาร์ปไปโผล่ที่พอร์ทัล B ทันทีโดยยังคงทิศทางเดิม',
      'วางแผนใช้ฟังก์ชัน Fn1 ชุดเดียวกันทำงานทั้งห้องก่อนวาร์ปและห้องหลังวาร์ป',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
      'IF_WALL_RIGHT',
      'IF_WALL_LEFT',
      'CALL_FN1',
      'IF_CRYSTAL',
      'IF_PIT',
    ],
    boardMechanics: ['start', 'goal', 'wall', 'crystal', 'pit', 'portal_a', 'portal_b', 'quiz_gate'],
    designGuide: 'แบ่งกระดานออกเป็น 2 ห้องด้วยกำแพงกั้น แล้วเชื่อมด้วยพอร์ทัล A และ B',
    accentHex: '#8B5CF6',
    badgeBg: '#F5F3FF',
  },
  {
    id: 'ch6-switch-door',
    rangeLabel: 'ด่าน 61–80',
    gradeTag: 'ม.4',
    worldId: 4,
    title: 'บทที่ 6: วงจรสวิตช์นิรภัยและประตูกล (State & Cause-Effect)',
    coreConcept: 'การจัดการลำดับงานแบบมีสถานะเงื่อนไข (ต้องปลดล็อกสวิตช์ก่อนประตูจึงเปิด)',
    whatItTeaches: [
      'เมื่อยืนบนช่องสวิตช์ (W) ต้องสั่งบล็อก "เก็บ/สวิตช์" เพื่อเปลี่ยนสถานะประตูกล (D) ให้เปิดออก',
      'เข้าใจว่าประตูกลที่ยังไม่เปิดจะขวางทางเหมือนกำแพง (เซนเซอร์ชนกำแพงจะทำงานที่หน้าประตูที่ปิดอยู่)',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
      'IF_WALL_RIGHT',
      'IF_WALL_LEFT',
      'CALL_FN1',
      'IF_CRYSTAL',
      'IF_PIT',
    ],
    boardMechanics: [
      'start',
      'goal',
      'wall',
      'crystal',
      'pit',
      'switch',
      'door',
      'portal_a',
      'portal_b',
      'quiz_gate',
    ],
    designGuide: 'วางประตูกลขวางหน้าเส้นชัย และซ่อนสวิตช์ไว้ในห้องย่อยหรืออีกฝั่งของพอร์ทัล',
    accentHex: '#F59E0B',
    badgeBg: '#FFFBEB',
  },
  {
    id: 'ch7-master-arena',
    rangeLabel: 'ด่าน 81–100',
    gradeTag: 'ม.5',
    worldId: 5,
    title: 'บทที่ 7: สนามประลองอัลกอริทึมขั้นสูง (Algorithm Synthesis)',
    coreConcept: 'การบูรณาการทุกกลไกและบีบอัดจำนวนบล็อกให้สั้นที่สุดระดับ ม.5',
    whatItTeaches: [
      'ผสาน Fn1 + ลูปซ้อน + เซนเซอร์กำแพง + เงื่อนไขเพชร/หลุม + สวิตช์/ประตูกล + พอร์ทัล A↔B ในด่านเดียว',
      'วิเคราะห์ความซับซ้อนและหาชุดคำสั่งที่สั้นที่สุดตามเกณฑ์ Par 3 ดาว',
    ],
    unlockedBlocks: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'COLLECT',
      'REPEAT',
      'JUMP_OVER',
      'IF_WALL_RIGHT',
      'IF_WALL_LEFT',
      'CALL_FN1',
      'IF_CRYSTAL',
      'IF_PIT',
    ],
    boardMechanics: [
      'start',
      'goal',
      'wall',
      'crystal',
      'pit',
      'switch',
      'door',
      'portal_a',
      'portal_b',
      'quiz_gate',
    ],
    designGuide: 'ตาราง 7x7 หรือ 7x8 รวมทุกกลไกและกำหนด Par Blocks ให้ต้องพึ่ง Fn1 ร่วมกับ Loop จึงจะได้ 3 ดาว',
    accentHex: '#EC4899',
    badgeBg: '#FDF2F8',
  },
];

export interface CommandBlockDoc {
  type: BlockType;
  name: string;
  shortLabel: string;
  unlockRange: string;
  category: 'พื้นฐาน' | 'วนซ้ำ/การกระโดด' | 'เซนเซอร์/เงื่อนไข' | 'ฟังก์ชันย่อย';
  behavior: string;
  tipWhenDesigningStage: string;
}

export const COMMAND_BUTTONS_REFERENCE: CommandBlockDoc[] = [
  {
    type: 'MOVE_FORWARD',
    name: 'เดินหน้า 1 ช่อง',
    shortLabel: 'เดิน',
    unlockRange: 'ด่าน 1+',
    category: 'พื้นฐาน',
    behavior: 'พาหุ่นยนต์เดินไปข้างหน้า 1 ช่องตามทิศที่หันอยู่ (หากชนกำแพงหรือประตูปิดจะหยุดและแจ้งเตือน)',
    tipWhenDesigningStage: 'เป็นบล็อกหลักของทุกด่าน หากมีทางตรงยาว 3+ ช่องควรเปิดบล็อก REPEAT ให้ผู้เล่นยุบโค้ดได้',
  },
  {
    type: 'TURN_LEFT',
    name: 'เลี้ยวซ้าย 90°',
    shortLabel: 'ซ้าย',
    unlockRange: 'ด่าน 1+',
    category: 'พื้นฐาน',
    behavior: 'หมุนตัวหุ่นยนต์ทวนเข็มนาฬิกา 90 องศา โดยยังอยู่ที่ช่องเดิม',
    tipWhenDesigningStage: 'ใช้ฝึกการคิดทิศทางสัมพัทธ์ (Relative Direction) โดยเฉพาะเมื่อหุ่นยนต์หันหน้าลงด้านล่าง',
  },
  {
    type: 'TURN_RIGHT',
    name: 'เลี้ยวขวา 90°',
    shortLabel: 'ขวา',
    unlockRange: 'ด่าน 1+',
    category: 'พื้นฐาน',
    behavior: 'หมุนตัวหุ่นยนต์ตามเข็มนาฬิกา 90 องศา โดยยังอยู่ที่ช่องเดิม',
    tipWhenDesigningStage: 'ใช้คู่กับเลี้ยวซ้ายในทางโค้งตัว S หรือตัว U',
  },
  {
    type: 'COLLECT',
    name: 'เก็บคริสตัล / สับสวิตช์',
    shortLabel: 'เก็บ',
    unlockRange: 'ด่าน 1+ (เพชร) / ด่าน 31+ (สวิตช์)',
    category: 'พื้นฐาน',
    behavior: 'เก็บคริสตัลในช่องที่ยืนอยู่ หรือสับสวิตช์ (W) เพื่อเปิดประตูกล (D) ทั้งกระดาน',
    tipWhenDesigningStage: 'ในเกมนี้จะชนะด่านได้ต้องเก็บคริสตัลครบทุกเม็ดบนกระดานก่อนเข้าเส้นชัยเสมอ',
  },
  {
    type: 'REPEAT',
    name: 'วนซ้ำ (Loop 2–6 รอบ)',
    shortLabel: 'วนซ้ำ',
    unlockRange: 'ด่าน 11+',
    category: 'วนซ้ำ/การกระโดด',
    behavior: 'รันบล็อกลูกที่อยู่ภายในซ้ำตามจำนวนรอบที่ตั้งไว้ (กด +/- ปรับรอบได้ตั้งแต่ 2 ถึง 6 รอบ)',
    tipWhenDesigningStage: 'ออกแบบทางเดินให้มีแพตเทิร์นซ้ำ 2–5 รอบ เพื่อให้ผู้เล่นเห็นความต่างระหว่างโค้ดยาวกับโค้ดลูป 3 ดาว',
  },
  {
    type: 'JUMP_OVER',
    name: 'กระโดดข้าม (2 ช่อง)',
    shortLabel: 'กระโดด',
    unlockRange: 'ด่าน 16+',
    category: 'วนซ้ำ/การกระโดด',
    behavior: 'กระโดดข้ามช่องข้างหน้า 1 ช่องไปลงที่ช่องถัดไป (ระยะรวม 2 ช่อง) ใช้ข้ามหลุมพราง (Pit)',
    tipWhenDesigningStage: 'วางช่องหลุม (P) คั่นระหว่างทางเดิน โดยต้องมีช่องว่างหลังหลุมให้หุ่นยนต์ลงจอดได้',
  },
  {
    type: 'IF_WALL_RIGHT',
    name: 'เซนเซอร์: ถ้าข้างหน้าติดกำแพง -> เลี้ยวขวา',
    shortLabel: 'ชนขวา',
    unlockRange: 'ด่าน 26+',
    category: 'เซนเซอร์/เงื่อนไข',
    behavior: 'ตรวจช่องข้างหน้า 1 ช่อง ถ้าเป็นกำแพง ขอบกระดาน หรือประตูปิด จะหมุนขวา 90° ทันที (ถ้าโล่งจะไม่ทำอะไร)',
    tipWhenDesigningStage: 'เหมาะกับเขาวงกตที่เลี้ยวขวาต่อเนื่องแต่ความยาวแต่ละด้านไม่เท่ากัน',
  },
  {
    type: 'IF_WALL_LEFT',
    name: 'เซนเซอร์: ถ้าข้างหน้าติดกำแพง -> เลี้ยวซ้าย',
    shortLabel: 'ชนซ้าย',
    unlockRange: 'ด่าน 27+',
    category: 'เซนเซอร์/เงื่อนไข',
    behavior: 'ตรวจช่องข้างหน้า 1 ช่อง ถ้าเป็นกำแพง ขอบกระดาน หรือประตูปิด จะหมุนซ้าย 90° ทันที',
    tipWhenDesigningStage: 'ใช้คู่กับ ชนขวา หรือใส่ใน Fn1 เพื่อให้หุ่นยนต์เลี้ยวตามทางบังคับอัตโนมัติ',
  },
  {
    type: 'CALL_FN1',
    name: 'เรียกใช้ฟังก์ชันย่อย Fn1',
    shortLabel: 'Fn1',
    unlockRange: 'ด่าน 36+',
    category: 'ฟังก์ชันย่อย',
    behavior: 'กระโดดไปรันชุดคำสั่งที่ผู้เล่นต่อไว้ในแท็บ "ฟังก์ชัน Fn1" จนจบ แล้วกลับมาทำคำสั่งถัดไปในโปรแกรมหลัก',
    tipWhenDesigningStage: 'เมื่อใส่ CALL_FN1 ใน allowedBlocks แท็บ "ฟังก์ชัน Fn1" จะปรากฏในหน้าต่อบล็อกโดยอัตโนมัติ',
  },
  {
    type: 'IF_CRYSTAL',
    name: 'เงื่อนไข: ถ้ามีเพชร -> เก็บอัตโนมัติ',
    shortLabel: 'ถ้าเพชร',
    unlockRange: 'ด่าน 41+',
    category: 'เซนเซอร์/เงื่อนไข',
    behavior: 'ตรวจสอบช่องที่ยืนอยู่ ถ้ามีคริสตัลที่ยังไม่ได้เก็บจะเก็บทันที (ถ้าไม่มีจะข้ามไปโดยไม่เสียเปล่า)',
    tipWhenDesigningStage: 'เหมาะสำหรับด่านที่ใช้ลูปหรือ Fn1 วิ่งผ่านหลายช่องที่มีเพชรบ้างไม่มีเพชรบ้าง',
  },
  {
    type: 'IF_PIT',
    name: 'เงื่อนไข: ถ้าข้างหน้ามีหลุม -> กระโดดข้าม / ไม่งั้นเดิน 1 ช่อง',
    shortLabel: 'ถ้าหลุม',
    unlockRange: 'ด่าน 42+',
    category: 'เซนเซอร์/เงื่อนไข',
    behavior: 'ถ้าช่องข้างหน้าเป็นหลุม (Pit) จะกระโดดข้าม 2 ช่องอัตโนมัติ แต่ถ้าเป็นทางปกติจะเดินหน้า 1 ช่อง',
    tipWhenDesigningStage: 'ใช้สร้างด่านขั้นสูงที่แต่ละซอยมีตำแหน่งหลุมไม่ตรงกัน แต่ใช้ลูปเดียววิ่งผ่านได้ทั้งหมด',
  },
];

export interface TileMechanicDoc {
  tile: TileType;
  asciiChar: string;
  name: string;
  ruleSummary: string;
}

export const TILE_MECHANICS_REFERENCE: TileMechanicDoc[] = [
  {
    tile: 'start',
    asciiChar: 'S',
    name: 'จุดเริ่มต้น (Start)',
    ruleSummary: 'จุดปล่อยตัวหุ่นยนต์ พร้อมกำหนดทิศเริ่มต้น (N / E / S / W)',
  },
  {
    tile: 'goal',
    asciiChar: 'G',
    name: 'ธงเส้นชัย (Goal)',
    ruleSummary: 'ต้องเดินมาหยุดหรือผ่านช่องนี้หลังจากเก็บคริสตัลครบทุกเม็ดบนกระดานแล้วจึงจะชนะ',
  },
  {
    tile: 'empty',
    asciiChar: '.',
    name: 'ช่องทางเดินปกติ (Floor)',
    ruleSummary: 'หุ่นยนต์เดินผ่านและลงจอดได้อย่างปลอดภัย',
  },
  {
    tile: 'wall',
    asciiChar: '#',
    name: 'กำแพงสิ่งกีดขวาง (Wall)',
    ruleSummary: 'เดินทะลุไม่ได้ หากเดินชนจะจบการทำงานทันที และเซนเซอร์ชนกำแพงจะตรวจจับช่องนี้',
  },
  {
    tile: 'crystal',
    asciiChar: '*',
    name: 'คริสตัลพลังงาน (Crystal)',
    ruleSummary: 'ต้องใช้คำสั่ง "เก็บ" หรือ "ถ้าเพชร" เก็บให้ครบทุกเม็ดบนกระดานก่อนเข้าเส้นชัย',
  },
  {
    tile: 'pit',
    asciiChar: 'P',
    name: 'หลุมพราง (Pit)',
    ruleSummary: 'ห้ามเดินเหยียบตรงๆ ต้องใช้บล็อก "กระโดด" หรือ "ถ้าหลุม" กระโดดข้าม 2 ช่อง',
  },
  {
    tile: 'switch',
    asciiChar: 'W',
    name: 'สวิตช์นิรภัย (Switch)',
    ruleSummary: 'เมื่อยืนบนช่องนี้แล้วสั่งบล็อก "เก็บ/สวิตช์" จะเปิดประตูกล (D) ทุกบานบนกระดาน',
  },
  {
    tile: 'door',
    asciiChar: 'D',
    name: 'ประตูกลเลเซอร์ (Door)',
    ruleSummary: 'ก่อนสับสวิตช์จะขวางทางเหมือนกำแพง หลังสับสวิตช์แล้วจะเปิดโล่งให้เดินผ่านได้',
  },
  {
    tile: 'portal_a',
    asciiChar: 'A',
    name: 'พอร์ทัลวาร์ป A (สีฟ้า)',
    ruleSummary: 'เมื่อเดินเข้าช่อง A จะวาร์ปไปโผล่ที่ช่องพอร์ทัล B ทันทีโดยหันหน้าทิศเดิม',
  },
  {
    tile: 'portal_b',
    asciiChar: 'B',
    name: 'พอร์ทัลวาร์ป B (สีม่วง)',
    ruleSummary: 'เมื่อเดินเข้าช่อง B จะวาร์ปย้อนกลับไปโผล่ที่ช่องพอร์ทัล A ทันที',
  },
  {
    tile: 'quiz_gate',
    asciiChar: 'Q',
    name: 'ประตูคำถามตรรกะ (Checkpoint Quiz Gate)',
    ruleSummary:
      'เมื่อหุ่นยนต์เดินถึงจะเปิดคำถามวิทยาการคำนวณ (ใน 100 ด่านหลักหากตอบผิดจะถอยกลับ 10 ด่านและล็อกด่านที่ถอย แต่ในโหมดไร้ขีดจำกัดจะไม่กระทบด่านหลัก)',
  },
];

export interface EndlessGeneratorConfig {
  chapterId: string;
  endlessCounter: number;
  seed: number;
  includeCrystals: boolean;
  includePits: boolean;
  includeSwitchDoor: boolean;
  includePortals: boolean;
  includeQuizGate: boolean;
}

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates an isolated, 100% solvable endless/custom stage verified by solveProceduralStage.
 * Never mutates or touches the main 100-stage progression cache.
 */
export function generateIsolatedEndlessStage(
  config: EndlessGeneratorConfig
): {
  stage: StageDefinition;
  solution: { main: CodeBlock[]; fn1?: CodeBlock[] };
} {
  const chapter =
    CURRICULUM_STAGE_RANGES.find((c) => c.id === config.chapterId) ??
    CURRICULUM_STAGE_RANGES[2];

  const rows = chapter.worldId === 1 ? 5 : chapter.worldId <= 3 ? 6 : 7;
  const cols = chapter.worldId === 1 ? 6 : chapter.worldId <= 3 ? 7 : 8;

  for (let attempt = 0; attempt < 16; attempt++) {
    const rand = createSeededRandom(config.seed + attempt * 9973 + config.endlessCounter * 313);
    const grid: TileType[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => 'empty' as TileType)
    );

    // Carve a clean guaranteed path with turns
    const startRow = 1 + Math.floor(rand() * (rows - 2));
    const path: GridPoint[] = [{ row: startRow, col: 0 }];
    const visited = new Set<string>([`${startRow},0`]);
    let curRow = startRow;
    let curCol = 0;

    let guard = 0;
    while (curCol < cols - 1 && guard < 60) {
      guard++;
      const nextCandidates: GridPoint[] = [];
      if (curCol + 1 < cols && !visited.has(`${curRow},${curCol + 1}`)) {
        nextCandidates.push({ row: curRow, col: curCol + 1 });
        nextCandidates.push({ row: curRow, col: curCol + 1 });
      }
      if (curRow - 1 >= 1 && !visited.has(`${curRow - 1},${curCol}`)) {
        nextCandidates.push({ row: curRow - 1, col: curCol });
      }
      if (curRow + 1 < rows - 1 && !visited.has(`${curRow + 1},${curCol}`)) {
        nextCandidates.push({ row: curRow + 1, col: curCol });
      }
      if (nextCandidates.length === 0) {
        if (curCol + 1 < cols) {
          curCol++;
          path.push({ row: curRow, col: curCol });
          visited.add(`${curRow},${curCol}`);
        } else {
          break;
        }
      } else {
        const pick = nextCandidates[Math.floor(rand() * nextCandidates.length)];
        curRow = pick.row;
        curCol = pick.col;
        path.push({ row: curRow, col: curCol });
        visited.add(`${curRow},${curCol}`);
      }
    }

    if (path.length < 5) continue;

    let startDir: Direction = 'E';
    const dr0 = path[1].row - path[0].row;
    const dc0 = path[1].col - path[0].col;
    if (dc0 === 1) startDir = 'E';
    else if (dr0 === -1) startDir = 'N';
    else if (dr0 === 1) startDir = 'S';

    const pathSet = new Set(path.map((p) => `${p.row},${p.col}`));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!pathSet.has(`${r},${c}`) && rand() < 0.34) {
          grid[r][c] = 'wall';
        }
      }
    }

    const start = path[0];
    const goal = path[path.length - 1];
    grid[start.row][start.col] = 'start';
    grid[goal.row][goal.col] = 'goal';

    const usedIdx = new Set<number>([0, path.length - 1]);

    // Optional Switch & Door
    if (config.includeSwitchDoor && path.length >= 6) {
      const swIdx = Math.max(1, Math.floor(path.length * 0.25));
      const drIdx = Math.min(path.length - 2, Math.floor(path.length * 0.75));
      if (swIdx < drIdx && !usedIdx.has(swIdx) && !usedIdx.has(drIdx)) {
        grid[path[swIdx].row][path[swIdx].col] = 'switch';
        grid[path[drIdx].row][path[drIdx].col] = 'door';
        usedIdx.add(swIdx);
        usedIdx.add(drIdx);
      }
    }

    // Optional Pit on a straight 3-tile segment so JUMP_OVER works cleanly
    if (config.includePits && path.length >= 6) {
      for (let i = 1; i < path.length - 2; i++) {
        if (usedIdx.has(i) || usedIdx.has(i - 1) || usedIdx.has(i + 1)) continue;
        const prev = path[i - 1];
        const cur = path[i];
        const next = path[i + 1];
        const straightHorizontal = prev.row === cur.row && cur.row === next.row && Math.abs(next.col - prev.col) === 2;
        const straightVertical = prev.col === cur.col && cur.col === next.col && Math.abs(next.row - prev.row) === 2;
        if (straightHorizontal || straightVertical) {
          grid[cur.row][cur.col] = 'pit';
          usedIdx.add(i);
          break;
        }
      }
    }

    // Optional Quiz Gate
    if (config.includeQuizGate && path.length >= 5) {
      const qIdx = Math.floor(path.length * 0.55);
      if (!usedIdx.has(qIdx)) {
        grid[path[qIdx].row][path[qIdx].col] = 'quiz_gate';
        usedIdx.add(qIdx);
      }
    }

    // Optional Crystals
    if (config.includeCrystals) {
      const targetCrystals = path.length >= 8 ? 2 : 1;
      let placed = 0;
      for (let i = 1; i < path.length - 1 && placed < targetCrystals; i++) {
        const idx = Math.min(
          path.length - 2,
          Math.max(1, Math.floor((path.length / (targetCrystals + 1)) * (placed + 1)))
        );
        if (!usedIdx.has(idx)) {
          grid[path[idx].row][path[idx].col] = 'crystal';
          usedIdx.add(idx);
          placed++;
        }
      }
    }

    const allowedBlocks = Array.from(
      new Set<BlockType>([
        ...chapter.unlockedBlocks,
        ...(config.includePits ? (['JUMP_OVER', 'IF_PIT'] as BlockType[]) : []),
        ...(config.includeCrystals ? (['COLLECT', 'IF_CRYSTAL'] as BlockType[]) : []),
        ...(config.includeSwitchDoor ? (['COLLECT'] as BlockType[]) : []),
      ])
    );

    const candidateStage: StageDefinition = {
      stageNumber: 1000 + config.endlessCounter,
      worldId: chapter.worldId,
      worldName: `โหมดไร้ขีดจำกัด • ${chapter.rangeLabel}`,
      title: `ด่านไร้ขีดจำกัด #${config.endlessCounter}: ${chapter.title.split(':')[1]?.trim() || chapter.title}`,
      subtitle: `${chapter.coreConcept} (แยกอิสระ ไม่กระทบสถิติด่านหลัก 1–100)`,
      hint: chapter.designGuide,
      gradeTag: chapter.gradeTag,
      rows,
      cols,
      grid,
      start,
      startDir,
      goal,
      parBlocks: 8,
      maxBlocks: 18,
      allowedBlocks,
      quizQuestion: config.includeQuizGate
        ? getQuizForStage(config.seed + config.endlessCounter)
        : undefined,
    };

    const solved = solveProceduralStage(candidateStage);
    const optimalCount = countCodeBlocks(solved.main, solved.fn1 ?? []);
    if (optimalCount >= 2 && optimalCount <= 18) {
      const calibratedStage: StageDefinition = {
        ...candidateStage,
        parBlocks: Math.max(3, optimalCount),
        maxBlocks: Math.max(optimalCount + 6, 14),
      };
      return {
        stage: calibratedStage,
        solution: solved,
      };
    }
  }

  // Fallback guaranteed simple stage if random attempts were tight
  const fallbackGrid: TileType[][] = [
    ['empty', 'empty', 'empty', 'empty', 'empty', 'empty'],
    ['empty', 'wall', 'empty', 'crystal', 'empty', 'empty'],
    ['empty', 'start', 'empty', 'empty', 'goal', 'empty'],
    ['empty', 'wall', 'empty', 'empty', 'empty', 'empty'],
    ['empty', 'empty', 'empty', 'empty', 'empty', 'empty'],
  ];
  const fallbackStage: StageDefinition = {
    stageNumber: 1000 + config.endlessCounter,
    worldId: chapter.worldId,
    worldName: `โหมดไร้ขีดจำกัด • ${chapter.rangeLabel}`,
    title: `ด่านไร้ขีดจำกัด #${config.endlessCounter}`,
    subtitle: 'โหมดฝึกฝนและทดลองสร้างด่านใหม่แบบแยกอิสระ (ไม่กระทบระบบหลัก)',
    hint: 'เดินหน้าและเก็บคริสตัลให้ครบก่อนเข้าสู่ธงเส้นชัย',
    gradeTag: chapter.gradeTag,
    rows: 5,
    cols: 6,
    grid: fallbackGrid,
    start: { row: 2, col: 1 },
    startDir: 'E',
    goal: { row: 2, col: 4 },
    parBlocks: 5,
    maxBlocks: 12,
    allowedBlocks: chapter.unlockedBlocks,
  };
  return {
    stage: fallbackStage,
    solution: solveProceduralStage(fallbackStage),
  };
}
