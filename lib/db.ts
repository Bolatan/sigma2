import Dexie, { Table } from 'dexie';

export interface Survey {
  id: string;
  title: string;
  description: string;
  questions: Question[];
  company_id?: string; // Optional: if surveys are company-specific
}

export interface Question {
  id: string;
  survey_id: string;
  question_text: string;
  question_type: string;
  options: string[];
  required: boolean;
  order_index: number;
}

export interface Submission {
  id?: number; // Auto-incremented primary key
  survey_id: string;
  user_id: string; // Add user_id to the submission
  responses: Record<string, any>;
  created_at: Date;
  synced: boolean;
  latitude?: number;
  longitude?: number;
  audio_recording?: Blob;
}

class OfflineDB extends Dexie {
  surveys!: Table<Survey, string>;
  questions!: Table<Question, string>;
  submissions!: Table<Submission, number>;

  constructor() {
    super('OfflineSurveyDB');
    this.version(2).stores({
      surveys: 'id, title',
      questions: 'id, survey_id',
      submissions: '++id, survey_id, user_id, synced',
    });
  }
}

export const db = new OfflineDB();