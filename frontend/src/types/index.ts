export interface RewardItem {
  name: string;
  points: number;
  evidence: string;
}

export interface PenaltyItem {
  name: string;
  points: number;
  evidence: string;
}

export interface ConsistencyFlag {
  check: string;
  detail: string;
  penalty: number;
}

export interface CandidateSummary {
  candidate_id: string;
  rank: number;
  final_score: number;
  confidence_score: number;
  recommendation: string;
}

export interface CandidateDetail {
  candidate_id: string;
  rank: number;
  final_score: number;
  confidence_score: number;
  career_score: number;
  reward_score: number;
  behavior_score: number;
  semantic_score: number;
  skill_score: number;
  logistics_score: number;
  penalty_total: number;
  rewards: RewardItem[];
  penalties: PenaltyItem[];
  consistency_flags: ConsistencyFlag[];
  evidence_count: number;
  strengths: string[];
  weaknesses: string[];
  recommendation: string;
  summary: string;
  why_ranked: string;
  confidence_reasoning: string;
}

export interface CompareResponse {
  candidate_a: CandidateDetail;
  candidate_b: CandidateDetail;
  winner: string;
  explanation: string;
}

export interface TopCandidateResponse {
  candidate: CandidateDetail;
  vs_rank2: CompareResponse | null;
}

export interface JDParsed {
  role: string;
  must_have: string[];
  preferred: string[];
  experience: string;
  negative_signals: string[];
}

export interface RankResponse {
  total_candidates: number;
  ranked: CandidateSummary[];
}

export interface ScoreBucket {
  range: string;
  count: number;
}

export interface Analytics {
  total_candidates: number;
  average_score: number;
  top_score: number;
  high_risk_count: number;
  score_distribution: ScoreBucket[];
  recommendation_breakdown: Record<string, number>;
}
