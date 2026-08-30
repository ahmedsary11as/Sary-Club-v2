export type UserRole = 'admin' | 'coach' | 'parent' | 'player';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  profile_photo?: string;
  status: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
}

export interface Parent {
  id: string;
  name: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  emergency_contact?: string;
  notes?: string;
  children?: Player[];
  children_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  player_code: string;
  first_name: string;
  last_name: string;
  full_name: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  preferred_foot: 'Right' | 'Left' | 'Both';
  primary_position: string;
  secondary_position?: string | null;
  current_level: string;
  profile_photo?: string;
  parent_id?: string | null;
  parent_relationship?: string;
  parent_name?: string;
  parent_phone?: string;
  parent_whatsapp?: string;
  parent_email?: string;
  parent_address?: string;
  parent_emergency_contact?: string;
  parent_has_portal_access?: boolean | number;
  joining_date: string;
  status: 'active' | 'trial' | 'injured' | 'on_hold' | 'archived';
  general_notes?: string;
  custom_fields_data?: Record<string, any>;
  created_at: string;
  updated_at: string;
  // Computed aggregations
  present_sessions?: number;
  total_attended_sessions?: number;
  attendance_rate?: number;
  evaluations_count?: number;
  latest_evaluation_score?: number | null;
  latest_evaluation_date?: string | null;
  total_subscribed_amount?: number;
  total_agreed_amount?: number;
  total_paid_amount?: number;
  outstanding_balance?: number;
  active_total_sessions?: number;
  remaining_sessions?: number;
  subscriptions?: PlayerSubscription[];
  recentAttendance?: Attendance[];
  evaluations?: Evaluation[];
  payments?: Payment[];
  stats?: PlayerStats;
}

export interface PlayerStats {
  total_present_sessions: number;
  total_attended_sessions: number;
  total_subscribed_amount: number;
  total_paid_amount: number;
  outstanding_balance: number;
  total_sessions_allocated: number;
  remaining_sessions: number;
  evaluations_count: number;
  latest_score: number | null;
}

export interface Package {
  id: string;
  name: string;
  name_ar?: string;
  sessions_count?: number;
  session_count?: number;
  price: number;
  validity_days: number;
  description?: string;
  status?: 'active' | 'archived';
  active?: number;
  active_subscribers?: number;
  created_at: string;
  updated_at: string;
}

export interface PlayerSubscription {
  id: string;
  player_id: string;
  package_id?: string | null;
  package_name?: string;
  package_sessions_count?: number;
  custom_name: string;
  agreed_price: number;
  total_sessions: number;
  start_date: string;
  expiry_date?: string | null;
  status: 'active' | 'completed' | 'expired' | 'cancelled';
  notes?: string;
  created_at: string;
  updated_at: string;
  attended_sessions?: number;
  remaining_sessions?: number;
  player_name?: string;
}

export type TrainingPackage = Package;
export type PlayerPackage = PlayerSubscription;
export type AttendanceRecord = Attendance & {
  player_name?: string;
  session_location?: string;
};

export interface TrainingSession {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  location: string;
  coach_id?: string;
  coach_name?: string;
  session_type: string;
  training_focus?: string;
  notes?: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  max_capacity?: number;
  players?: Player[];
  total_roster_count?: number;
  present_count?: number;
  absent_count?: number;
  late_count?: number;
  excused_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Attendance {
  id: string;
  session_id: string;
  player_id: string;
  player_code?: string;
  full_name?: string;
  primary_position?: string;
  current_level?: string;
  profile_photo?: string;
  player_status?: string;
  parent_phone?: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  arrival_time?: string | null;
  notes?: string;
  session_date?: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  session_type?: string;
  training_focus?: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  player_id: string;
  player_code?: string;
  player_name?: string;
  primary_position?: string;
  profile_photo?: string;
  subscription_id?: string | null;
  subscription_name?: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  payment_type: string;
  status: 'paid' | 'partial' | 'pending' | 'refunded';
  reference?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface EvaluationCategory {
  id: string;
  name: string;
  name_ar: string;
  description?: string;
  display_order: number;
  active: number;
  created_at: string;
  criteria_count?: number;
  criteria?: EvaluationCriterion[];
}

export interface EvaluationCriterion {
  id: string;
  category_id: string;
  name: string;
  name_ar: string;
  description?: string;
  scoring_type: string;
  min_score: number;
  max_score: number;
  weight: number;
  required: number;
  active: number;
  display_order: number;
  created_at: string;
}

export interface EvaluationRatingScale {
  id: string;
  name: string;
  name_ar: string;
  min_score: number;
  max_score: number;
  stars: number;
  color: string;
  display_order: number;
  active: number;
  created_at: string;
}

export interface EvaluationScore {
  id?: string;
  evaluation_id?: string;
  criterion_id: string;
  criterion_name?: string;
  criterion_name_ar?: string;
  criterion_description?: string;
  category_id?: string;
  category_name?: string;
  category_name_ar?: string;
  score: number;
  comment?: string;
  rating_label?: string;
  rating_label_ar?: string;
  stars?: number;
  color?: string;
}

export interface Evaluation {
  id: string;
  player_id: string;
  player_code?: string;
  player_name?: string;
  date_of_birth?: string;
  primary_position?: string;
  secondary_position?: string;
  current_level?: string;
  preferred_foot?: string;
  profile_photo?: string;
  coach_id: string;
  coach_name?: string;
  evaluation_date: string;
  overall_score: number;
  overall_rating?: string;
  overall_stars?: number;
  rating_color?: string;
  technical_score?: number;
  physical_score?: number;
  tactical_score?: number;
  psychological_score?: number;
  advantages?: string;
  disadvantages?: string;
  improvements?: string;
  starting_score?: number;
  target_score?: number;
  target_date?: string;
  strengths_summary?: string;
  weaknesses_summary?: string;
  general_notes?: string;
  scored_criteria_count?: number;
  scores?: EvaluationScore[];
  categoryAverages?: {
    category_id: string;
    category_name: string;
    category_name_ar: string;
    average_score: number;
    rating_label?: string;
    rating_label_ar?: string;
    stars?: number;
    color?: string;
    scores_count: number;
    scores: EvaluationScore[];
  }[];
  topStrengths?: EvaluationScore[];
  developmentAreas?: EvaluationScore[];
  ratingScales?: EvaluationRatingScale[];
  created_at: string;
  updated_at: string;
}

export interface CustomField {
  id: string;
  entity_type: 'player' | 'session' | 'payment';
  field_name: string;
  field_label: string;
  field_label_ar: string;
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'dropdown';
  options_json?: string;
  options?: string[];
  required: number;
  active: number;
  display_order: number;
}

export interface FeatureFlag {
  key: string;
  name: string;
  name_ar: string;
  description?: string;
  category: 'core' | 'advanced' | 'future';
  enabled: number;
  locked: number;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  user_name?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: any;
  metadata?: any;
  created_at: string;
}

export interface DashboardMetrics {
  active_players: number;
  total_players: number;
  today_sessions_count: number;
  attendance_rate: number;
  current_month_revenue: number;
  all_time_revenue: number;
  outstanding_balance: number;
  total_evaluations: number;
}
