import React, { useEffect, useState } from 'react';
import { IconCheck } from './Icons';

// Rough timings of the real server stages: model drafting, schedule maths, then link checks.
const stagesFor = (hours, hoursPerDay) => [
    { label: `Drafting steps for ${hours} hours of study`, until: 12 },
    { label: `Fitting the schedule to ${hoursPerDay} h a day`, until: 18 },
    { label: 'Opening every resource link to check it works', until: Infinity },
];

const RoadmapLoader = ({ topic, hours, hoursPerDay, onCancel }) => {
    const [seconds, setSeconds] = useState(0);
    const stages = stagesFor(hours, hoursPerDay);
    const active = stages.findIndex((s) => seconds < s.until);

    useEffect(() => {
        const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
        return () => clearInterval(timer);
    }, []);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark p-6" role="dialog" aria-modal="true" aria-labelledby="loader-title">
            <div className="w-full max-w-md">
                <p className="eyebrow">Building your roadmap</p>
                <h2 id="loader-title" className="mt-2 text-3xl font-medium">{topic}</h2>

                <ol className="mt-8">
                    {stages.map((stage, i) => {
                        const done = i < active;
                        const current = i === active;
                        return (
                            <li key={stage.label} className="relative flex gap-4 pb-6 last:pb-0">
                                {i < stages.length - 1 && <span className="absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px bg-line" aria-hidden="true" />}
                                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${done ? 'border-primary bg-primary text-dark' : current ? 'border-primary' : 'border-line'}`}>
                                    {done ? <IconCheck size={13} /> : current && <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />}
                                </span>
                                <span className={`pt-0.5 text-sm ${done ? 'text-muted' : current ? 'text-white' : 'text-faint'}`}>{stage.label}</span>
                            </li>
                        );
                    })}
                </ol>

                <div className="mt-10 flex items-center justify-between border-t border-line pt-5">
                    <p className="font-mono text-xs text-muted">{seconds}s · usually 15 to 45 seconds</p>
                    <button type="button" onClick={onCancel} className="btn btn-ghost h-8 px-3">Cancel</button>
                </div>
            </div>
        </div>
    );
};

export default RoadmapLoader;
