
export enum QuestionType {
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE_NOT_GIVEN = 'TRUE_FALSE_NOT_GIVEN',
  YES_NO_NOT_GIVEN = 'YES_NO_NOT_GIVEN',
  MATCHING_HEADINGS = 'MATCHING_HEADINGS',
  MATCHING_INFORMATION = 'MATCHING_INFORMATION',
  SENTENCE_COMPLETION = 'SENTENCE_COMPLETION',
  SUMMARY_COMPLETION = 'SUMMARY_COMPLETION',
  FLOW_CHART_COMPLETION = 'FLOW_CHART_COMPLETION'
}

export interface Question {
  id: number;
  type: QuestionType;
  instruction?: string; // e.g., "Questions 1-5: Do the following statements agree..."
  questionText: string;
  options?: string[]; // For MCQ or Matching lists
  correctAnswer: string;
  explanation?: string;
  relatedParagraphLetter?: string; // e.g., 'A', 'B' for jump-to functionality
}

export interface Passage {
  title: string;
  content: string;
  questions: Question[];
}

export interface ExamData {
  passages: Passage[];
  totalQuestions: number;
}

export interface UserAnswer {
  questionId: number;
  answer: string;
}
