export type InterviewCategory = "Technical" | "HR / Behavioral" | "Mixed";
export type JobRole =
  | "Software Engineer"
  | "AI Engineer"
  | "Data Analyst"
  | "Backend Developer";
export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  target_role?: string;
}

export interface QuestionAnalysis {
  id: string;
  question: string;
  topic: string;
  candidate_answer: string;
  ai_evaluation: string;
  score: number;
  improvement_suggestion: string;
  suggested_better_answer: string;
  duration_seconds: number;
}

export interface InterviewReport {
  id: string;
  title: string;
  category: InterviewCategory;
  role: JobRole;
  date_label?: string;
  duration?: string;
  duration_minutes?: number;
  score: number;
  status: string;
  sub_scores?: {
    technical: number;
    communication: number;
    relevance: number;
    completeness: number;
  };
  measured_communication?: {
    speaking_speed_wpm: number;
    average_response_seconds: number;
    filler_word_count: number;
    pause_count: number;
    longest_pause_seconds: number;
  };
  ai_feedback?: {
    overall_assessment: string;
    strengths: string[];
    improvements: string[];
    communication_qualitative: string;
  };
  questions: QuestionAnalysis[];
}

export interface ResumeAnalysisResult {
  id?: string;
  file_name: string;
  target_role: string;
  job_description: string;
  resume_text: string;
  ats_score: number;
  skills_match_percent: number;
  identified_skills: string[];
  missing_skills: string[];
  skill_gap_rows: {
    skill: string;
    required: number;
    current: number;
    status: "Strong" | "Good" | "Gap";
  }[];
  experience_analysis: string;
  project_analysis: string;
  formatting_feedback: string[];
  recommendations: string[];
}
