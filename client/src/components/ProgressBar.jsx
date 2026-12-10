import React from 'react';

const ProgressBar = ({ done, total, className = '' }) => {
    const percent = total ? Math.round((done / total) * 100) : 0;
    return (
        <div className={className}>
            <div className="flex items-center justify-between text-xs text-muted">
                <span>{done === total && total > 0 ? 'Completed' : `${done} of ${total} steps done`}</span>
                <span className="font-mono">{percent}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
};

export default ProgressBar;
