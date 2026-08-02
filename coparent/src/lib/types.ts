export type Accent = 'a' | 'b';

export type CareDomain = 'nutrition' | 'hygiene' | 'treatment';

export type MessageTopic =
  | 'nutrition'
  | 'hygiene'
  | 'treatment'
  | 'purchases'
  | 'expenses'
  | 'schedule'
  | 'general';

export type CustodyKind = 'regular' | 'swap' | 'holiday' | 'vacation';

export type PurchaseCategory =
  | 'clothing'
  | 'footwear'
  | 'school'
  | 'hygiene'
  | 'health'
  | 'toys'
  | 'other';

export type ExpenseCategory =
  | 'clothing'
  | 'footwear'
  | 'school'
  | 'hygiene'
  | 'health'
  | 'food'
  | 'activities'
  | 'other';

export type AppointmentType =
  | 'doctor'
  | 'dentist'
  | 'therapy'
  | 'vaccination'
  | 'assessment'
  | 'other';

export interface Family {
  id: string;
  name: string;
  join_code: string;
  created_at: string;
}

export interface Profile {
  id: string;
  family_id: string | null;
  full_name: string;
  email: string;
  accent: Accent;
  created_at: string;
}

export interface Child {
  id: string;
  family_id: string;
  name: string;
  birth_date: string | null;
  allergies: string[];
  food_likes: string[];
  food_dislikes: string[];
  sizes: Record<string, string>;
  medical_notes: string | null;
  created_at: string;
}

export interface CustodyDay {
  id: string;
  family_id: string;
  child_id: string;
  date: string;
  parent_id: string;
  kind: CustodyKind;
  note: string | null;
  created_by: string;
  created_at: string;
}

export interface CareEntry {
  id: string;
  family_id: string;
  child_id: string;
  parent_id: string;
  domain: CareDomain;
  kind: string;
  occurred_at: string;
  detail: string | null;
  /** Set when this row supersedes an earlier one. The original is kept. */
  corrects_id: string | null;
  /** A correction that says the original never happened. */
  is_retraction: boolean;
  created_at: string;
}

export interface Appointment {
  id: string;
  family_id: string;
  child_id: string;
  title: string;
  type: AppointmentType;
  scheduled_at: string;
  location: string | null;
  provider: string | null;
  taking_id: string | null;
  notes: string | null;
  status: 'scheduled' | 'done' | 'cancelled';
  outcome: string | null;
  created_by: string;
  created_at: string;
}

export interface Purchase {
  id: string;
  family_id: string;
  child_id: string;
  title: string;
  category: PurchaseCategory;
  size: string | null;
  notes: string | null;
  urgency: 'low' | 'normal' | 'urgent';
  status: 'needed' | 'bought';
  requested_by: string;
  bought_by: string | null;
  bought_at: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  family_id: string;
  child_id: string;
  payer_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  split_payer_pct: number;
  spent_on: string;
  notes: string | null;
  purchase_id: string | null;
  settled: boolean;
  settled_at: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  family_id: string;
  author_id: string;
  topic: MessageTopic;
  body: string;
  created_at: string;
}
