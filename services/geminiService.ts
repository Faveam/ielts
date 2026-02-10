
import { GoogleGenAI, Type } from "@google/genai";
import { ExamData, QuestionType } from "../types";

export const processIELTSPdf = async (base64Pdf: string): Promise<ExamData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    You are an expert IELTS digitizer. Your goal is to extract ONE complete reading passage and its associated questions, instructions, answers, and EXPLANATIONS from the provided PDF.

    EXTRACTION RULES:
    1. PASSAGE FORMATTING: Extract the full passage. CRITICAL: Preserve paragraph breaks using double newlines (\n\n).
    2. INSTRUCTIONS: For every question group, extract the specific task instructions (e.g., "Questions 1-5: Choose the correct heading...", "Write NO MORE THAN TWO WORDS"). This MUST be captured in the "instruction" field for each question.
    3. QUESTION TYPES:
       - MATCHING_HEADINGS: Extract the list of headings as "options".
       - MATCHING_INFORMATION: Options should be paragraph letters.
       - MULTIPLE_CHOICE: Extract options A, B, C, D.
    4. MAPPING: Identify the specific paragraph letter (A, B, C...) for "relatedParagraphLetter".
    5. ANALYSIS: Extract the answer key and explanations.
    
    Format the output strictly as JSON.
  `;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      passages: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            content: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.INTEGER },
                  type: { 
                    type: Type.STRING, 
                    enum: Object.values(QuestionType) 
                  },
                  instruction: { type: Type.STRING, description: "The specific instruction for this question group (e.g. Write NO MORE THAN TWO WORDS)" },
                  questionText: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  relatedParagraphLetter: { type: Type.STRING }
                },
                required: ["id", "type", "questionText", "correctAnswer", "explanation", "instruction"]
              }
            }
          },
          required: ["title", "content", "questions"]
        }
      },
      totalQuestions: { type: Type.INTEGER }
    },
    required: ["passages", "totalQuestions"]
  };

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: [
        {
          parts: [
            { inlineData: { data: base64Pdf, mimeType: "application/pdf" } },
            { text: prompt }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        thinkingConfig: { thinkingBudget: 20000 }
      }
    });

    const text = response.text;
    if (!text) throw new Error("AI failed to extract text.");
    
    return JSON.parse(text) as ExamData;
  } catch (error: any) {
    console.error("Gemini Error:", error);
    throw new Error("Analysis failed. Ensure the PDF contains a clear reading test and answer key.");
  }
};
