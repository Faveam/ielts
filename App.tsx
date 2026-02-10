
import React, { useState, useEffect, useRef } from 'react';
import { processIELTSPdf } from './services/geminiService';
import { ExamData, Passage } from './types';
import ExamHeader from './components/ExamHeader';
import QuestionRenderer from './components/QuestionRenderer';

type ViewMode = 'setup' | 'exam' | 'results' | 'review';

const App: React.FC = () => {
  const [examData, setExamData] = useState<ExamData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [setMinutes, setSetMinutes] = useState(60);
  const [timeLeft, setTimeLeft] = useState(3600); 
  const [isExamActive, setIsExamActive] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('setup');
  const [currentPassageIdx, setCurrentPassageIdx] = useState(0);

  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, visible: boolean }>({ x: 0, y: 0, visible: false });
  const lastSelection = useRef<Selection | null>(null);

  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const passageContainerRef = useRef<HTMLDivElement>(null);

  // Global click listener to close context menu
  useEffect(() => {
    const handleClick = () => {
      if (contextMenu.visible) setContextMenu(prev => ({ ...prev, visible: false }));
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [contextMenu.visible]);

  const handleContextMenu = (e: React.MouseEvent) => {
    const selection = window.getSelection();
    // Only show menu if there is a selection or if clicking on a highlight
    const isHighlight = (e.target as HTMLElement).classList.contains('ielts-highlight');
    
    if ((selection && selection.toString().trim().length > 0) || isHighlight) {
      e.preventDefault();
      lastSelection.current = selection;
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        visible: true
      });
    } else {
      setContextMenu(prev => ({ ...prev, visible: false }));
    }
  };

  const applyHighlight = () => {
    const selection = lastSelection.current;
    if (!selection || selection.rangeCount === 0) return;
    
    const range = selection.getRangeAt(0);
    const span = document.createElement('mark');
    span.className = 'ielts-highlight';
    
    try {
      range.surroundContents(span);
      // Ensure we can clear it by right-clicking it too
      span.oncontextmenu = (e) => {
        // Just let the global context menu handle it
      };
    } catch (e) {
      console.warn("Could not highlight complex selection");
    }

    selection.removeAllRanges();
    setContextMenu(prev => ({ ...prev, visible: false }));
  };

  const clearHighlight = () => {
    const selection = lastSelection.current;
    if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const highlightElement = (container.nodeType === 3 ? container.parentElement : container) as HTMLElement;
        
        if (highlightElement?.classList.contains('ielts-highlight')) {
            const parent = highlightElement.parentNode;
            while (highlightElement.firstChild) {
                parent?.insertBefore(highlightElement.firstChild, highlightElement);
            }
            parent?.removeChild(highlightElement);
            parent?.normalize();
        }
    }
    setContextMenu(prev => ({ ...prev, visible: false }));
  };

  const updateAnswer = (id: number, val: string) => {
    setUserAnswers(prev => ({ ...prev, [id]: val }));
  };

  const calculateScore = () => {
    if (!examData) return 0;
    let score = 0;
    const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
    
    examData.passages.forEach(passage => {
      passage.questions.forEach(q => {
        const u = userAnswers[q.id] || "";
        if (normalize(u) === normalize(q.correctAnswer)) {
          score++;
        }
      });
    });
    return score;
  };

  const getIELTSBand = (score: number) => {
    if (!examData || examData.totalQuestions === 0) return 0;
    const scaledScore = (score / examData.totalQuestions) * 40;
    if (scaledScore >= 39) return 9.0;
    if (scaledScore >= 37) return 8.5;
    if (scaledScore >= 35) return 8.0;
    if (scaledScore >= 32) return 7.5;
    if (scaledScore >= 30) return 7.0;
    if (scaledScore >= 26) return 6.5;
    if (scaledScore >= 23) return 6.0;
    if (scaledScore >= 18) return 5.5;
    if (scaledScore >= 15) return 5.0;
    if (scaledScore >= 13) return 4.5;
    if (scaledScore >= 10) return 4.0;
    return 3.0;
  };

  useEffect(() => {
    let timer: number;
    if (isExamActive && timeLeft > 0) {
      timer = window.setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isExamActive) {
      finishExam(true);
    }
    return () => clearInterval(timer);
  }, [isExamActive, timeLeft]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    setSelectedFiles(Array.from(files));
    setError(null);
  };

  const processFiles = async () => {
    if (selectedFiles.length === 0) return;
    setLoading(true);
    setError(null);
    setLoadingProgress("Initializing AI Analysis...");

    try {
      const mergedPassages: Passage[] = [];
      let globalQuestionCounter = 1;

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setLoadingProgress(`Analyzing Passage ${i + 1}/${selectedFiles.length}...`);
        
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const data = await processIELTSPdf(base64);
        
        const processedPassages = data.passages.map(p => ({
          ...p,
          questions: p.questions.map(q => ({
            ...q,
            id: globalQuestionCounter++
          }))
        }));

        mergedPassages.push(...processedPassages);
      }

      setExamData({
        passages: mergedPassages,
        totalQuestions: globalQuestionCounter - 1
      });
      setTimeLeft(setMinutes * 60);
      setIsExamActive(true);
      setViewMode('exam');
      setLoading(false);
    } catch (err: any) {
      setError("Analysis failed. Please try a different PDF.");
      setLoading(false);
    }
  };

  const jumpToQuestion = (id: number) => {
    const pIdx = examData?.passages.findIndex(p => p.questions.some(q => q.id === id));
    if (pIdx !== undefined && pIdx !== -1) {
      if (currentPassageIdx !== pIdx) {
        setCurrentPassageIdx(pIdx);
      }
      setTimeout(() => {
        const target = questionRefs.current[id];
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 200);
    }
  };

  const jumpToParagraph = (letter: string) => {
    const target = paragraphRefs.current[letter.toUpperCase()];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('bg-blue-50', 'ring-8', 'ring-[#003d71]/10', 'border-[#003d71]/20');
      setTimeout(() => {
        target.classList.remove('bg-blue-50', 'ring-8', 'ring-[#003d71]/10', 'border-[#003d71]/20');
      }, 5000);
    }
  };

  const finishExam = (auto = false) => {
    if (auto) {
      setIsExamActive(false);
      setViewMode('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.confirm("Submit and Mark Test?")) {
      setIsExamActive(false);
      setViewMode('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const resetExam = () => {
    setExamData(null);
    setSelectedFiles([]);
    setUserAnswers({});
    setViewMode('setup');
    setIsExamActive(false);
  };

  const renderPassage = (content: string) => {
    const paragraphs = content.split(/\n\n+/).filter(x => x.trim().length > 0);

    return paragraphs.map((para, i) => {
      const letter = String.fromCharCode(65 + i);
      return (
        <div key={i} ref={el => { paragraphRefs.current[letter] = el; }} className="mb-12 flex gap-8 group transition-all duration-1000 rounded-3xl p-6 border-2 border-transparent hover:border-slate-100 hover:bg-slate-50/30">
          <div className="flex flex-col items-center gap-2 pt-2">
            <span className="font-black text-[#003d71] text-sm opacity-30 group-hover:opacity-100 transition-opacity">
              {letter}
            </span>
            <div className="w-1 h-full bg-slate-100 rounded-full group-hover:bg-[#003d71]/20 transition-all duration-500"></div>
          </div>
          <p onContextMenu={handleContextMenu} className="text-slate-800 leading-[2.1] text-xl font-serif tracking-tight whitespace-pre-wrap flex-1 highlightable-container">{para.trim()}</p>
        </div>
      );
    });
  };

  if (viewMode === 'setup' && !loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-200">
        <div className="max-w-md w-full bg-white rounded-[40px] shadow-2xl p-12 border border-slate-300">
          <div className="text-center mb-10">
            <div className="w-20 h-20 bg-[#003d71] rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl transform -rotate-6">
              <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z"/></svg>
            </div>
            <h1 className="text-3xl font-black text-[#003d71] tracking-tight">IELTS Reading Pro</h1>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-[0.2em] mt-2">AI Diagnostic Lab</p>
          </div>
          <div className="space-y-8">
            <div className="p-12 border-4 border-dashed border-slate-100 rounded-[32px] bg-slate-50/50 text-center group hover:border-[#003d71] transition-all cursor-pointer">
              <label className="cursor-pointer flex flex-col items-center">
                <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <svg className="w-8 h-8 text-slate-300 group-hover:text-[#003d71]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
                </div>
                <span className="font-black text-slate-700 text-sm">Upload IELTS PDF</span>
                <input type="file" multiple accept="application/pdf" className="hidden" onChange={handleFileChange} />
              </label>
            </div>
            
            {selectedFiles.length > 0 && (
              <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-xl space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Test Duration:</span>
                  <div className="flex items-center gap-3">
                    <input 
                      type="number" 
                      value={setMinutes} 
                      onChange={(e) => setSetMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-16 p-2 text-center font-black text-[#003d71] bg-white border-2 border-slate-100 rounded-xl focus:border-[#003d71] outline-none transition-all"
                    />
                    <span className="text-xs font-bold text-slate-400">MIN</span>
                  </div>
                </div>
                <button onClick={processFiles} className="w-full bg-[#003d71] text-white py-5 rounded-2xl font-black hover:bg-black transition-all shadow-xl shadow-blue-900/10 active:scale-[0.98]">Begin Full Assessment</button>
              </div>
            )}
            {error && <p className="text-red-500 text-xs text-center font-bold bg-red-50 p-3 rounded-2xl">{error}</p>}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white">
        <div className="w-20 h-20 border-[6px] border-slate-100 border-t-[#003d71] rounded-full animate-spin mb-8"></div>
        <p className="text-[#003d71] font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">{loadingProgress}</p>
      </div>
    );
  }

  if (viewMode === 'results') {
    const score = calculateScore();
    const band = getIELTSBand(score);
    return (
      <div className="min-h-screen bg-slate-100 p-12 flex items-center justify-center">
        <div className="max-w-5xl w-full bg-white rounded-[48px] shadow-2xl overflow-hidden border border-slate-200">
          <div className="bg-[#003d71] p-16 text-center text-white relative">
            <h2 className="text-3xl font-black mb-12 tracking-tight">Final Band Assessment</h2>
            <div className="w-48 h-48 rounded-[40px] bg-white flex flex-col items-center justify-center mx-auto shadow-2xl transition-transform hover:scale-110 duration-500">
              <p className="text-[11px] font-black text-slate-300 uppercase tracking-widest mb-1">Band Score</p>
              <span className="text-8xl font-black text-[#003d71] leading-none">{band.toFixed(1)}</span>
            </div>
          </div>
          <div className="p-16">
            <div className="grid grid-cols-3 gap-8 mb-12">
              <div className="bg-slate-50 p-8 rounded-[32px] text-center">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Total Correct</p>
                <p className="text-4xl font-black text-[#003d71]">{score} <span className="text-slate-300 text-xl font-medium">/ {examData?.totalQuestions}</span></p>
              </div>
              <div className="bg-red-50 p-8 rounded-[32px] text-center">
                <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-3">Mistakes</p>
                <p className="text-4xl font-black text-red-600">{examData!.totalQuestions - score}</p>
              </div>
              <div className="bg-blue-50 p-8 rounded-[32px] text-center">
                <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-3">Time Utilized</p>
                <p className="text-4xl font-black text-blue-600">{Math.floor((setMinutes * 60 - timeLeft) / 60)}<span className="text-lg ml-1 font-bold">m</span></p>
              </div>
            </div>
            
            <div className="space-y-4 mb-12 max-h-[500px] overflow-y-auto custom-scrollbar pr-6">
              <h4 className="font-black text-slate-900 mb-6 text-sm sticky top-0 bg-white py-3 z-10 border-b border-slate-100">Correctness Breakdown:</h4>
              {examData?.passages.flatMap(p => p.questions).map(q => {
                const u = userAnswers[q.id] || "";
                const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
                const isCorrect = normalize(u) === normalize(q.correctAnswer);
                return (
                  <div key={q.id} className={`p-6 rounded-[24px] border-2 transition-all flex justify-between items-center group hover:bg-slate-50 ${isCorrect ? 'bg-green-50/20 border-green-100' : 'bg-red-50/50 border-red-100'}`}>
                    <div className="flex gap-6 items-center">
                      <span className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white shadow-lg ${isCorrect ? 'bg-green-600' : 'bg-red-600'}`}>
                        {q.id}
                      </span>
                      <div>
                        <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Your Submission</p>
                        <p className={`text-base font-black ${!isCorrect ? 'text-red-700' : 'text-green-700'}`}>{u || "(No Input)"}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setViewMode('review');
                        setTimeout(() => {
                          jumpToQuestion(q.id);
                          if (q.relatedParagraphLetter) jumpToParagraph(q.relatedParagraphLetter);
                        }, 200);
                      }}
                      className="px-8 py-3 bg-white border-2 border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-[#003d71] hover:text-white hover:border-[#003d71] transition-all shadow-sm active:scale-95"
                    >
                      Analyze Source
                    </button>
                  </div>
                );
              })}
            </div>
            
            <div className="grid grid-cols-2 gap-6">
              <button 
                onClick={() => setViewMode('review')} 
                className="bg-slate-100 text-slate-600 py-6 rounded-3xl font-black hover:bg-slate-200 transition-all text-sm uppercase tracking-widest"
              >
                Enter Diagnostic View
              </button>
              <button 
                onClick={resetExam} 
                className="bg-[#003d71] text-white py-6 rounded-3xl font-black hover:bg-black transition-all text-sm uppercase tracking-widest shadow-2xl"
              >
                Start New Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentPassage = examData?.passages[currentPassageIdx];
  const isReview = viewMode === 'review';

  return (
    <div className="flex flex-col h-screen bg-white overflow-hidden font-inter">
      <ExamHeader 
        timeLeft={isReview ? 0 : timeLeft} 
        onFinish={isReview ? () => setViewMode('results') : () => finishExam()} 
        candidateName="IELTS CANDIDATE" 
        customButtonLabel={isReview ? "Back to Scoring" : "Complete Test"}
      />
      
      {/* Professional IELTS Context Menu */}
      {contextMenu.visible && (
        <div 
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-[9999] bg-slate-900 shadow-2xl rounded-xl overflow-hidden py-1 border border-white/10 context-menu-enter min-w-[120px]"
        >
          <button 
            onClick={applyHighlight}
            className="w-full px-4 py-2 text-left text-white text-[11px] font-bold uppercase tracking-widest hover:bg-white/10 flex items-center gap-3 transition-colors"
          >
            <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
            Highlight
          </button>
          <button 
            onClick={clearHighlight}
            className="w-full px-4 py-2 text-left text-white text-[11px] font-bold uppercase tracking-widest hover:bg-white/10 flex items-center gap-3 transition-colors border-t border-white/5"
          >
            <div className="w-3 h-3 rounded-full border border-white/30"></div>
            Clear
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden relative">
        <div className="w-24 bg-slate-50 border-r border-slate-200 flex flex-col items-center py-8 overflow-y-auto custom-scrollbar gap-4 shadow-inner">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-4">Nav</p>
          {examData?.passages.flatMap(p => p.questions).map(q => (
            <button
              key={q.id}
              onClick={() => jumpToQuestion(q.id)}
              className={`w-14 h-14 flex-shrink-0 rounded-2xl text-xs font-black border-2 transition-all active:scale-90 ${
                userAnswers[q.id] 
                ? 'bg-[#003d71] border-[#003d71] text-white shadow-xl' 
                : 'bg-white border-slate-200 text-slate-400 hover:border-[#003d71]'
              } ${isReview && (userAnswers[q.id]?.toLowerCase() === q.correctAnswer.toLowerCase() || userAnswers[q.id]?.toUpperCase() === q.correctAnswer.toUpperCase()) ? 'bg-green-600 border-green-600' : ''}
                ${isReview && userAnswers[q.id] && userAnswers[q.id]?.toLowerCase() !== q.correctAnswer.toLowerCase() && userAnswers[q.id]?.toUpperCase() !== q.correctAnswer.toUpperCase() ? 'bg-red-600 border-red-600' : ''}`}
            >
              {q.id}
            </button>
          ))}
        </div>

        <div ref={passageContainerRef} className="w-1/2 h-full overflow-y-auto p-20 border-r border-slate-200 custom-scrollbar scroll-smooth bg-white">
          <div className="max-w-3xl mx-auto">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] mb-8 bg-slate-100 inline-block px-5 py-2 rounded-2xl border border-slate-200">Reading Passage {currentPassageIdx + 1}</h3>
            <h2 className="text-5xl font-serif font-black text-slate-900 mb-20 border-l-[16px] border-[#003d71] pl-10 leading-[1.1] tracking-tighter">
              {currentPassage?.title}
            </h2>
            {currentPassage && renderPassage(currentPassage.content)}
          </div>
        </div>

        <div className="w-1/2 h-full overflow-y-auto p-20 bg-slate-100/50 custom-scrollbar scroll-smooth">
          <div className="max-w-3xl mx-auto">
            <div className="mb-12 p-6 bg-white rounded-[32px] shadow-sm border border-slate-200 flex items-center justify-between">
               <div className="flex gap-4 flex-1">
                 {examData?.passages.map((_, i) => (
                   <button 
                    key={i} 
                    onClick={() => { setCurrentPassageIdx(i); passageContainerRef.current?.scrollTo(0,0); }}
                    className={`flex-1 py-4 text-xs font-black rounded-2xl transition-all border-2 ${currentPassageIdx === i ? 'bg-[#003d71] text-white border-[#003d71] shadow-xl shadow-blue-900/10' : 'bg-white text-slate-400 border-slate-100 hover:border-slate-300'}`}
                   >
                    Passage {i+1}
                   </button>
                 ))}
               </div>
            </div>
            
            <div onContextMenu={handleContextMenu} className="space-y-12 pb-32">
              {currentPassage?.questions.map((q) => (
                <div key={q.id} ref={el => { questionRefs.current[q.id] = el; }}>
                  <QuestionRenderer 
                    question={q} 
                    userAnswer={userAnswers[q.id] || ''}
                    onChange={(val) => updateAnswer(q.id, val)}
                    isReviewMode={isReview}
                    paragraphCount={currentPassage.content.split(/\n\n+/).filter(x => x.trim()).length}
                  />
                </div>
              ))}
            </div>

            {!isReview && (
              <div className="mt-20 pt-16 border-t-4 border-slate-200 pb-40">
                <button 
                  onClick={() => finishExam()}
                  className="w-full bg-[#003d71] hover:bg-black text-white py-8 rounded-[40px] font-black text-2xl shadow-2xl transition-all flex items-center justify-center gap-6 group hover:-translate-y-1 active:scale-95"
                >
                  <span className="tracking-tight">Submit All Answers</span>
                  <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center group-hover:translate-x-3 transition-transform">
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="bg-white border-t border-slate-200 px-10 py-5 flex justify-between items-center text-[10px] font-black uppercase text-slate-400 tracking-[0.3em]">
        <div className="flex gap-16">
          <div className="flex items-center gap-4">
             <div className="w-2.5 h-2.5 rounded-full bg-slate-300"></div>
             <span>System Status: Optimal</span>
          </div>
          <div className="flex items-center gap-4">
             <div className="w-2.5 h-2.5 rounded-full bg-slate-300"></div>
             <span>Mode: {isReview ? 'Diagnostic Feedback' : 'Active Simulation'}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className={`w-3 h-3 rounded-full ${isReview ? 'bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.6)]' : 'bg-green-500 animate-pulse shadow-[0_0_15px_rgba(34,197,94,0.6)]'}`}></div>
          <span className={isReview ? 'text-blue-600' : 'text-green-600'}>{isReview ? 'Passage Mapping Enabled' : 'AI Proctor Active'}</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
