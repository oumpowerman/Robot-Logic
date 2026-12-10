export type SchoolPlanTier = 'trial' | 'starter' | 'school' | 'enterprise';

export interface SchoolPlanDefinition {
  tier: SchoolPlanTier;
  nameTh: string;
  nameEn: string;
  tagline: string;
  priceMonthlyThb: number | null;
  priceYearlyThb: number | null;
  priceLabel: string;
  billingUnit: string;
  maxClassrooms: number; // -1 = unlimited
  maxStudents: number; // -1 = unlimited
  maxTeachers: number; // -1 = unlimited
  trialDays?: number;
  adFree: boolean;
  recommended?: boolean;
  features: string[];
}

export const UNLIMITED_QUOTA = -1;

export const SCHOOL_PLANS: Record<SchoolPlanTier, SchoolPlanDefinition> = {
  trial: {
    tier: 'trial',
    nameTh: 'ทดลองใช้ฟรี',
    nameEn: 'Free Trial',
    tagline: 'เปิดห้องเรียนแรกทดสอบกับนักเรียนจริงได้ทันที 30 วัน',
    priceMonthlyThb: 0,
    priceYearlyThb: 0,
    priceLabel: 'ฟรี',
    billingUnit: '30 วัน',
    maxClassrooms: 1,
    maxStudents: 40,
    maxTeachers: 1,
    trialDays: 30,
    adFree: false,
    features: [
      'สร้างได้ 1 ห้องเรียน (รองรับสูงสุด 40 นักเรียน)',
      'ครบทั้ง 100 ด่าน 3D/4D พร้อมคำถามวิทยาการคำนวณ สสวท.',
      'รหัสเข้าห้องเรียน (Join Code 6 หลัก) ไม่ต้องใช้เมลเด็ก',
      'แยกฐานข้อมูลเฉพาะโรงเรียน ไม่ปะปนกับโรงเรียนอื่น',
    ],
  },
  starter: {
    tier: 'starter',
    nameTh: 'เริ่มต้นกลุ่มสาระ',
    nameEn: 'Starter',
    tagline: 'เหมาะสำหรับครูผู้สอนหรือห้องปฏิบัติการคอมพิวเตอร์ 1–3 ห้อง',
    priceMonthlyThb: 1490,
    priceYearlyThb: 14900,
    priceLabel: '฿1,490',
    billingUnit: '/ เดือน (หรือ ฿14,900/ปี)',
    maxClassrooms: 3,
    maxStudents: 150,
    maxTeachers: 3,
    adFree: true,
    features: [
      'สร้างได้สูงสุด 3 ห้องเรียน · 150 นักเรียน · 3 บัญชีครู',
      'ประสบการณ์เรียนปลอดโฆษณา 100% (Ad-Free Classroom)',
      'ระบบสั่งการบ้าน ตรวจโค้ด และส่งออกคะแนน CSV',
      'เอกสารแผนการสอน + สมุดเฉลย 100 ด่าน + ข้อสอบ PDF',
    ],
  },
  school: {
    tier: 'school',
    nameTh: 'ระดับโรงเรียน',
    nameEn: 'School',
    tagline: 'ครอบคลุมทุกระดับชั้น ม.1–ม.5 ทั้งโรงเรียน พร้อมรายงานครบชุด',
    priceMonthlyThb: 3900,
    priceYearlyThb: 39000,
    priceLabel: '฿3,900',
    billingUnit: '/ เดือน (หรือ ฿39,000/ปี)',
    maxClassrooms: 15,
    maxStudents: 750,
    maxTeachers: 15,
    adFree: true,
    recommended: true,
    features: [
      'สร้างได้สูงสุด 15 ห้องเรียน · 750 นักเรียน · 15 บัญชีครู',
      'ปลอดโฆษณา 100% + กระดานผู้นำ แชท และประลอง 1v1 แยกเฉพาะโรงเรียน',
      'แดชบอร์ดติดตามพัฒนาการรายบุคคลและจัดการรหัสห้องเรียน',
      'รองรับการใช้งานผ่านเว็บ แท็บเล็ต และแอป Android/iOS',
    ],
  },
  enterprise: {
    tier: 'enterprise',
    nameTh: 'เครือข่าย / เขตพื้นที่',
    nameEn: 'Enterprise',
    tagline: 'สำหรับโรงเรียนขนาดใหญ่ เครือข่ายโรงเรียน หรือสำนักงานเขตพื้นที่',
    priceMonthlyThb: null,
    priceYearlyThb: null,
    priceLabel: 'ติดต่อฝ่ายขาย',
    billingUnit: 'สัญญาเหมาจ่ายรายปี',
    maxClassrooms: UNLIMITED_QUOTA,
    maxStudents: UNLIMITED_QUOTA,
    maxTeachers: UNLIMITED_QUOTA,
    adFree: true,
    features: [
      'ไม่จำกัดจำนวนห้องเรียน นักเรียน และบัญชีครู',
      'ปรับโควต้าเฉพาะราย ใบเสนอราคา และเอกสารจัดซื้อจัดจ้างภาครัฐ',
      'ดูแลฐานข้อมูล Supabase แยกสคีมา/คลัสเตอร์ตามมาตรฐาน PDPA',
      'อบรมครูผู้สอนและสนับสนุนทางเทคนิคแบบเร่งด่วน',
    ],
  },
};

export const SCHOOL_PLAN_LIST: SchoolPlanDefinition[] = [
  SCHOOL_PLANS.trial,
  SCHOOL_PLANS.starter,
  SCHOOL_PLANS.school,
  SCHOOL_PLANS.enterprise,
];

export function isValidPlanTier(value: unknown): value is SchoolPlanTier {
  return (
    value === 'trial' ||
    value === 'starter' ||
    value === 'school' ||
    value === 'enterprise'
  );
}

export function getPlanDefinition(tier?: string | null): SchoolPlanDefinition {
  if (isValidPlanTier(tier)) {
    return SCHOOL_PLANS[tier];
  }
  return SCHOOL_PLANS.trial;
}

export function isAdFreePlan(tier?: string | null): boolean {
  return getPlanDefinition(tier).adFree;
}

export function isQuotaExceeded(used: number, max: number): boolean {
  if (max === UNLIMITED_QUOTA || max < 0) return false;
  return used >= max;
}

export function formatQuotaCount(used: number, max: number): string {
  if (max === UNLIMITED_QUOTA || max < 0) {
    return `${used.toLocaleString()} / ไม่จำกัด`;
  }
  return `${used.toLocaleString()} / ${max.toLocaleString()}`;
}
