
import React from 'react';
import { Question, QuestionType } from '../types';

interface QuestionRendererProps {
  question: Question;
  userAnswer: string;
  onChange: (value: string) => void;
  isReviewMode?: boolean;
  paragraphCount?: number;
}

const QuestionRenderer: React.FC<QuestionRendererProps> = ({ 
  question, 
  userAnswer, 
  onChange, 
  isReviewMode = false,
  paragraphCount = 6 
}) => {
  const renderOptions = () => {
    let optionsToRender: { label: string; text?: string }[] = [];

    if (question.type === QuestionType.MATCHING_INFORMATION || question.type === QuestionType.MATCHING_HEADINGS) {
      if (question.options && question.options.length > 0) {
        optionsToRender = question.options.map((opt, idx) => ({
          label: question.type === QuestionType.MATCHING_INFORMATION ? String.fromCharCode(65 + idx) : (idx + 1).toString(),
          text: opt
        }));
      } else {
        optionsToRender = Array.from({ length: paragraphCount }, (_, i) => ({
          label: String.fromCharCode(65 + i),
          text: `Paragraph ${String.fromCharCode(65 + i)}`
        }));
      }
    } else if (question.type === QuestionType.MULTIPLE_CHOICE) {
      optionsToRender = (question.options || []).map((opt, idx) => ({
        label: String.fromCharCode(65 + idx),
        text: opt
      }));
    } else if (question.type === QuestionType.TRUE_FALSE_NOT_GIVEN || question.type === QuestionType.YES_NO_NOT_GIVEN) {
      const labels = question.type === QuestionType.TRUE_FALSE_NOT_GIVEN 
        ? ['TRUE', 'FALSE', 'NOT GIVEN'] 
        : ['YES', 'NO', 'NOT GIVEN'];
      optionsToRender = labels.map(l => ({ label: l, text: l }));
    }

    if (optionsToRender.length > 0) {
      return (
        <div className="space-y-2 mt-4">
          {optionsToRender.map((opt, idx) => {
            const isSelected = userAnswer.toUpperCase() === opt.label.toUpperCase();
            const isCorrect = isReviewMode && (
              question.correctAnswer.toUpperCase() === opt.label.toUpperCase() ||
              question.correctAnswer === opt.text
            );
            const isWrongSelection = isReviewMode && isSelected && !isCorrect;

            return (
              <div 
                key={idx} 
                onClick={() => !isReviewMode && onChange(opt.label)}
                className={`flex items-start gap-4 p-4 rounded-xl border-2 transition-all 
                  ${!isReviewMode ? 'cursor-pointer hover:border-[#003d71]/30 hover:bg-slate-50 active:scale-[0.99]' : ''}
                  ${isSelected ? 'border-[#003d71] bg-[#003d71]/5 shadow-sm' : 'border-slate-100 bg-white'}
                  ${isReviewMode && isCorrect ? 'bg-green-50 border-green-600 ring-4 ring-green-100/50' : ''}
                  ${isReviewMode && isWrongSelection ? 'bg-red-50 border-red-600 ring-4 ring-red-100/50' : ''}
                `}
              >
                <div className={`w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg font-black text-xs transition-all
                  ${isSelected ? 'bg-[#003d71] text-white' : 'bg-slate-100 text-slate-400'}
                  ${isReviewMode && isCorrect ? 'bg-green-600 text-white' : ''}
                  ${isReviewMode && isWrongSelection ? 'bg-red-600 text-white' : ''}
                `}>
                  {opt.label}
                </div>
                <span className={`text-sm leading-relaxed highlightable-container ${isSelected ? 'text-[#003d71] font-bold' : 'text-slate-600 font-medium'}`}>
                  {opt.text}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="mt-4">
        <input
          type="text"
          readOnly={isReviewMode}
          className={`w-full p-4 border-2 rounded-xl text-sm font-bold text-slate-700 outline-none transition-all
            ${isReviewMode ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-100 focus:border-[#003d71] focus:ring-4 focus:ring-blue-50'}
            ${isReviewMode && userAnswer.toLowerCase() === question.correctAnswer.toLowerCase() ? 'border-green-600 bg-green-50' : ''}
            ${isReviewMode && userAnswer && userAnswer.toLowerCase() !== question.correctAnswer.toLowerCase() ? 'border-red-600 bg-red-50' : ''}
          `}
          placeholder="Type your answer here..."
          value={userAnswer}
          onChange={(e) => onChange(e.target.value)}
        />
        {isReviewMode && (
          <div className="mt-3 flex items-center gap-2 px-1">
            <span className="text-[10px] font-black text-green-600 uppercase">Correct Answer:</span>
            <span className="text-sm font-black text-green-700">{question.correctAnswer}</span>
          </div>
        )}
      </div>
    );
  };

  const typeLabels: Record<QuestionType, string> = {
    [QuestionType.MULTIPLE_CHOICE]: 'Multiple Choice',
    [QuestionType.TRUE_FALSE_NOT_GIVEN]: 'True / False / Not Given',
    [QuestionType.YES_NO_NOT_GIVEN]: 'Yes / No / Not Given',
    [QuestionType.MATCHING_HEADINGS]: 'Matching Headings',
    [QuestionType.MATCHING_INFORMATION]: 'Matching Information',
    [QuestionType.SENTENCE_COMPLETION]: 'Sentence Completion',
    [QuestionType.SUMMARY_COMPLETION]: 'Summary Completion',
    [QuestionType.FLOW_CHART_COMPLETION]: 'Flow Chart Completion',
  };

  return (
    <div className={`bg-white p-8 rounded-3xl border-2 transition-all overflow-hidden ${isReviewMode ? 'border-slate-300' : 'border-slate-100 hover:border-slate-200 hover:shadow-xl'}`}>
      {/* Question Type & Instruction Header */}
      <div className="mb-6 -mx-8 -mt-8 p-6 bg-slate-50 border-b border-slate-100">
        <div className="flex items-center gap-3 mb-3">
          <span className="bg-[#003d71] text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
            {typeLabels[question.type]}
          </span>
        </div>
        {question.instruction && (
          <p className="text-slate-600 text-xs font-black italic leading-relaxed highlightable-container">
            {question.instruction}
          </p>
        )}
      </div>

      <div className="flex gap-6">
        <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm text-white shadow-lg ${isReviewMode ? 'bg-slate-800' : 'bg-[#003d71]'}`}>
          {question.id}
        </div>
        <div className="flex-grow">
          <p className="text-slate-800 font-bold leading-relaxed text-base mb-2 highlightable-container">{question.questionText}</p>
          
          {renderOptions()}
          
          {isReviewMode && question.explanation && (
            <div className="mt-8 p-5 bg-[#003d71]/5 rounded-2xl border-l-8 border-[#003d71] relative overflow-hidden">
              <p className="text-[10px] font-black uppercase text-[#003d71] tracking-widest mb-2 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#003d71]"></span>
                Marking Logic
              </p>
              <p className="text-sm text-slate-700 leading-relaxed italic highlightable-container">{question.explanation}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuestionRenderer;
