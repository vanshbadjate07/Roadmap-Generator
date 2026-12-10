import React from 'react';
import { Link } from 'react-router-dom';
import { GOAL_LABEL } from '../lib/options';
import ProgressBar from './ProgressBar';
import { IconBook, IconClock, IconHeart, IconLock } from './Icons';

const RoadmapCard = ({ roadmap: r, showVisibility = false }) => {
    const time = r.totalHours ? `${r.totalHours} h` : r.estimated_total_time;
    return (
        <Link
            to={`/roadmap/${r.id}`}
            className="group flex h-full flex-col rounded-lg border border-line bg-card p-5 transition-colors hover:border-line-strong hover:bg-raised"
        >
            <div className="eyebrow flex items-center gap-2">
                <span>{r.level || 'Roadmap'}</span>
                {r.goal && GOAL_LABEL[r.goal] && <><span aria-hidden="true">·</span><span className="truncate">{GOAL_LABEL[r.goal]}</span></>}
                {showVisibility && !r.isPublic && (
                    <span className="ml-auto flex items-center gap-1 text-faint"><IconLock size={12} /> Private</span>
                )}
            </div>

            <h3 className="mt-3 line-clamp-2 text-lg font-medium leading-snug text-white group-hover:text-primary">{r.title}</h3>
            <p className="mt-2 line-clamp-2 flex-grow text-sm leading-relaxed text-muted">{r.description}</p>

            {typeof r.completedCount === 'number' && r.completedCount > 0 && (
                <ProgressBar done={r.completedCount} total={r.stepCount} className="mt-4" />
            )}

            <div className="mt-4 flex items-center gap-4 border-t border-line pt-4 font-mono text-xs text-muted">
                <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap"><IconBook size={13} /> {r.stepCount} steps</span>
                {time && <span className="flex min-w-0 items-center gap-1.5"><IconClock size={13} /><span className="truncate">{time}</span></span>}
                <span className="ml-auto flex shrink-0 items-center gap-1.5"><IconHeart size={13} /> {r.likes || 0}</span>
            </div>
            {r.authorName && !showVisibility && <p className="mt-3 text-xs text-faint">Shared by {r.authorName}</p>}
        </Link>
    );
};

export const RoadmapCardSkeleton = () => (
    <div className="rounded-lg border border-line bg-card p-5">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton mt-4 h-5 w-4/5" />
        <div className="skeleton mt-3 h-3 w-full" />
        <div className="skeleton mt-2 h-3 w-2/3" />
        <div className="skeleton mt-6 h-3 w-1/2" />
    </div>
);

export default RoadmapCard;
