import Dexie, { Table } from 'dexie';

// Define the structure of a survey for offline storage
export interface Survey {
  id: string;
  title: string;
  description: string;
  questions: Question[];
  company_id: string | null;
  created_at: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  settings: any;
}

// Define the structure of a question for offline storage
export interface Question {
  id: string;
  survey_id: string;
  question_text: string;
  question_type: string;
  options: any;
  required: boolean;
  order_index: number;
  settings?: any;
}

// Define the structure of a response for offline storage
export interface Response {
  id: string;
  survey_id: string;
  question_id: string;
  response_data: any;
}

// Define the structure of a full survey submission, including metadata
export interface Submission {
  id: string;
  survey_id: string;
  responses: Record<string, any>;
  created_at: string;
  synced: boolean;
  latitude?: number;
  longitude?: number;
  audio_recording?: Blob;
  audio_recording_url?: string;
}

// Define the structure for pending file uploads
export interface FileUpload {
  id?: number;
  submission_id: string;
  question_id: string;
  file_name: string;
  file_type: string;
  file_data: Blob;
}

// Create a new Dexie database instance
class OfflineDB extends Dexie {
  surveys!: Table<Survey, string>;
  questions!: Table<Question, string>;
  submissions!: Table<Submission, string>;
  fileUploads!: Table<FileUpload, number>;

  constructor() {
    super('SurveyAppDB');
    this.version(1).stores({
      surveys: 'id, company_id',
      questions: 'id, survey_id',
      submissions: 'id, survey_id, synced',
      fileUploads: '++id, submission_id, question_id',
    });
  }
}

// Export a single instance of the database
export const db = new OfflineDB();

// Function to cache survey data that has already been fetched
export async function cacheSurveyData(survey: Survey) {
  try {
    const surveyExists = await db.surveys.get(survey.id);
    if (surveyExists) {
      console.log(`Survey ${survey.id} is already cached.`);
      // Optional: Could add logic here to update if the fetched survey is newer.
      return;
    }

    await db.transaction('rw', db.surveys, db.questions, async () => {
      const { questions, ...surveyData } = survey;

      // Ensure company_id is not undefined
      const surveyToPut = {
        ...surveyData,
        company_id: surveyData.company_id ?? null,
      };

      await db.surveys.put(surveyToPut);

      if (questions && questions.length > 0) {
        const questionsToCache = questions.map(q => ({ ...q, survey_id: survey.id }));
        await db.questions.bulkPut(questionsToCache);
      }
    });

    console.log(`Survey ${survey.id} cached successfully.`);
  } catch (error) {
    console.error(`Failed to cache survey ${survey.id}:`, error);
  }
}