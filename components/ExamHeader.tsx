
import React from 'react';

interface ExamHeaderProps {
  timeLeft: number;
  onFinish: () => void;
  candidateName: string;
  customButtonLabel?: string;
}

const ExamHeader: React.FC<ExamHeaderProps> = ({ timeLeft, onFinish, candidateName, customButtonLabel }) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <header className="bg-[#003d71] text-white px-8 py-4 flex justify-between items-center shadow-2xl sticky top-0 z-50">
      <div className="flex items-center gap-5">
        <div className="bg-white p-2 rounded-xl shadow-lg transform -rotate-3">
          <svg className="w-8 h-8 text-[#003d71]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z"/></svg>
        </div>
        <div>
          <h1 className="text-xl font-black leading-none tracking-tight">IELTS Reading Pro</h1>
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-60 mt-1">Simulated Marker Environment</p>
        </div>
      </div>

      <div className="flex items-center gap-12">
        <div className="text-center px-6 py-2 bg-black/20 rounded-2xl border border-white/10">
          <p className="text-[9px] font-black uppercase opacity-60 tracking-widest mb-1">Time Remaining</p>
          <p className={`text-2xl font-mono font-black ${timeLeft < 300 && timeLeft > 0 ? 'text-red-400 animate-pulse' : 'text-blue-300'}`}>
            {timeLeft > 0 ? formatTime(timeLeft) : '--:--'}
          </p>
        </div>
        
        <div className="hidden lg:block text-right border-l border-white/10 pl-10">
          <p className="text-sm font-black tracking-tight">{candidateName}</p>
          <p className="text-[9px] font-bold opacity-50 uppercase tracking-widest">ID: MARKER-2025-V1</p>
        </div>

        <button 
          onClick={onFinish}
          className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-2xl font-black transition-all shadow-xl active:scale-95 text-sm uppercase tracking-widest border-2 border-red-500/50"
        >
          {customButtonLabel || "Finish Test"}
        </button>
      </div>
    </header>
  );
};

export default ExamHeader;
