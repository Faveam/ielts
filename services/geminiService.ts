
import { GoogleGenAI, Type } from "@google/genai";
import { ExamData, QuestionType } from "../types";

export const processIELTSPdf = async (base64Pdf: string): Promise<ExamData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    You are an expert IELTS digitizer. Your goal is to extract ONE complete reading passage and its associated questions, answers, and EXPLANATIONS from the provided PDF.

    EXTRACTION RULES:
    1. PASSAGE FORMATTING: Extract the full passage. CRITICAL: Preserve paragraph breaks using double newlines (\n\n). Each block of text separated by \n\n will be treated as Paragraph A, B, C, etc.
    2. QUESTION TYPES:
       - MATCHING_HEADINGS: You MUST extract the list of headings from the PDF as "options". The "correctAnswer" should be the Heading Number or Heading Text corresponding to a specific paragraph.
       - MATCHING_INFORMATION: The "options" should be the paragraph letters (A, B, C...).
       - MULTIPLE_CHOICE: Extract the options A, B, C, D.
    3. MAPPING: For EVERY question, identify the specific paragraph letter (A, B, C...) where the answer is found and set it in "relatedParagraphLetter".
    4. ANALYSIS: Extract the answer key and explanations from the end of the PDF. Match each explanation to its question.
    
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
                  questionText: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Headings for Matching Headings, or Paragraph Letters for Matching Info" },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  relatedParagraphLetter: { type: Type.STRING, description: "The letter (A, B, C...) of the paragraph containing the answer" }
                },
                required: ["id", "type", "questionText", "correctAnswer", "explanation"]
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
