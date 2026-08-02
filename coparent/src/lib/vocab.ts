import type {
  AppointmentType,
  CareDomain,
  CustodyKind,
  ExpenseCategory,
  MessageTopic,
  PurchaseCategory,
} from './types';

export interface CareKind {
  id: string;
  label: string;
  /** Prompt shown in the detail field when logging this kind. */
  hint: string;
}

export interface DomainSpec {
  id: CareDomain;
  label: string;
  short: string;
  color: string;
  tint: string;
  kinds: CareKind[];
}

export const CARE_DOMAINS: DomainSpec[] = [
  {
    id: 'nutrition',
    label: 'תזונה ושתייה',
    short: 'תזונה',
    color: 'var(--nutrition)',
    tint: 'var(--nutrition-l)',
    kinds: [
      { id: 'breakfast', label: 'ארוחת בוקר', hint: 'מה אכלה, כמה' },
      { id: 'lunch', label: 'ארוחת צהריים', hint: 'מה אכלה, כמה' },
      { id: 'dinner', label: 'ארוחת ערב', hint: 'מה אכלה, כמה' },
      { id: 'snack', label: 'ארוחת ביניים', hint: 'מה אכלה' },
      { id: 'drink', label: 'שתייה', hint: 'מה שתתה, כמה כוסות' },
      { id: 'appetite', label: 'הערה על תיאבון', hint: 'סירבה לאכול / אכלה טוב / הערה' },
      { id: 'allergy', label: 'תגובה למזון', hint: 'מה נאכל ומה הייתה התגובה' },
    ],
  },
  {
    id: 'hygiene',
    label: 'היגיינה',
    short: 'היגיינה',
    color: 'var(--hygiene)',
    tint: 'var(--hygiene-l)',
    kinds: [
      { id: 'shower', label: 'מקלחת', hint: 'שעה, הערות' },
      { id: 'teeth_morning', label: 'צחצוח שיניים — בוקר', hint: 'הערות' },
      { id: 'teeth_evening', label: 'צחצוח שיניים — ערב', hint: 'הערות' },
      { id: 'hair_wash', label: 'חפיפת ראש', hint: 'הערות' },
      { id: 'nails', label: 'גזירת ציפורניים', hint: 'ידיים / רגליים' },
      { id: 'clothes', label: 'החלפת בגדים', hint: 'מה הוחלף' },
      { id: 'bedtime', label: 'שעת שינה', hint: 'באיזו שעה נרדמה' },
    ],
  },
  {
    id: 'treatment',
    label: 'טיפולים',
    short: 'טיפולים',
    color: 'var(--treatment)',
    tint: 'var(--treatment-l)',
    kinds: [
      { id: 'medication', label: 'מתן תרופה', hint: 'שם התרופה, מינון, שעה' },
      { id: 'temperature', label: 'מדידת חום', hint: 'כמה מעלות' },
      { id: 'symptom', label: 'תסמין / תלונה', hint: 'מה הרגישה ומתי' },
      { id: 'doctor_visit', label: 'ביקור אצל רופא', hint: 'איזה רופא ומה נאמר' },
      { id: 'therapy_session', label: 'מפגש טיפולי', hint: 'סוג הטיפול ומה נאמר' },
      { id: 'injury', label: 'פציעה / נפילה', hint: 'מה קרה ומה נעשה' },
    ],
  },
];

export const DOMAIN_BY_ID: Record<CareDomain, DomainSpec> = Object.fromEntries(
  CARE_DOMAINS.map((d) => [d.id, d])
) as Record<CareDomain, DomainSpec>;

export function careKindLabel(domain: CareDomain, kind: string): string {
  return DOMAIN_BY_ID[domain]?.kinds.find((k) => k.id === kind)?.label ?? kind;
}

export const MESSAGE_TOPICS: { id: MessageTopic; label: string; color: string; tint: string }[] = [
  { id: 'nutrition', label: 'תזונה ושתייה', color: 'var(--nutrition)', tint: 'var(--nutrition-l)' },
  { id: 'hygiene', label: 'היגיינה', color: 'var(--hygiene)', tint: 'var(--hygiene-l)' },
  { id: 'treatment', label: 'טיפולים', color: 'var(--treatment)', tint: 'var(--treatment-l)' },
  { id: 'purchases', label: 'רכישות', color: 'var(--purchases)', tint: 'var(--purchases-l)' },
  { id: 'expenses', label: 'הוצאות', color: 'var(--warn)', tint: '#F6EBD8' },
  { id: 'schedule', label: 'לוח זמנים', color: 'var(--pa)', tint: 'var(--pa-l)' },
  { id: 'general', label: 'כללי', color: 'var(--ink3)', tint: 'var(--paper2)' },
];

export function topicLabel(topic: MessageTopic): string {
  return MESSAGE_TOPICS.find((t) => t.id === topic)?.label ?? topic;
}

export const PURCHASE_CATEGORIES: { id: PurchaseCategory; label: string }[] = [
  { id: 'clothing', label: 'ביגוד' },
  { id: 'footwear', label: 'הנעלה' },
  { id: 'school', label: 'ציוד לימודי' },
  { id: 'hygiene', label: 'היגיינה' },
  { id: 'health', label: 'בריאות' },
  { id: 'toys', label: 'משחקים' },
  { id: 'other', label: 'אחר' },
];

export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'clothing', label: 'ביגוד' },
  { id: 'footwear', label: 'הנעלה' },
  { id: 'school', label: 'ציוד לימודי' },
  { id: 'hygiene', label: 'היגיינה' },
  { id: 'health', label: 'בריאות' },
  { id: 'food', label: 'מזון' },
  { id: 'activities', label: 'חוגים ופעילויות' },
  { id: 'other', label: 'אחר' },
];

export const APPOINTMENT_TYPES: { id: AppointmentType; label: string }[] = [
  { id: 'doctor', label: 'רופא' },
  { id: 'dentist', label: 'רופא שיניים' },
  { id: 'therapy', label: 'טיפול' },
  { id: 'vaccination', label: 'חיסון' },
  { id: 'assessment', label: 'אבחון' },
  { id: 'other', label: 'אחר' },
];

export const CUSTODY_KINDS: { id: CustodyKind; label: string }[] = [
  { id: 'regular', label: 'רגיל' },
  { id: 'swap', label: 'החלפה' },
  { id: 'holiday', label: 'חג' },
  { id: 'vacation', label: 'חופשה' },
];

export const URGENCY: { id: 'low' | 'normal' | 'urgent'; label: string; color: string }[] = [
  { id: 'low', label: 'לא דחוף', color: 'var(--ink3)' },
  { id: 'normal', label: 'רגיל', color: 'var(--pa)' },
  { id: 'urgent', label: 'דחוף', color: 'var(--alert)' },
];

export function labelOf<T extends { id: string; label: string }>(
  list: T[],
  id: string
): string {
  return list.find((x) => x.id === id)?.label ?? id;
}
