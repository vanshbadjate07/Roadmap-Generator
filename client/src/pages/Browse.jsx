import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { LEVELS } from '../lib/options';
import usePageTitle from '../lib/usePageTitle';
import RoadmapCard, { RoadmapCardSkeleton } from '../components/RoadmapCard';
import { IconSearch } from '../components/Icons';

const SORTS = {
    newest: { label: 'Newest', compare: (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') },
    liked: { label: 'Most liked', compare: (a, b) => b.likes - a.likes },
    viewed: { label: 'Most viewed', compare: (a, b) => b.views - a.views },
};

const Browse = () => {
    usePageTitle('Explore');
    const [roadmaps, setRoadmaps] = useState(null);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [level, setLevel] = useState('All');
    const [sort, setSort] = useState('newest');

    const load = () => {
        setError('');
        setRoadmaps(null);
        api.get('/public')
            .then((res) => setRoadmaps(res.data))
            .catch((err) => {
                setError(errorMessage(err, "Couldn't load roadmaps."));
                setRoadmaps([]);
            });
    };
    useEffect(load, []);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (roadmaps || [])
            .filter((r) => level === 'All' || r.level === level)
            .filter((r) => !q || [r.title, r.topic, r.description].some((f) => f?.toLowerCase().includes(q)))
            .sort(SORTS[sort].compare);
    }, [roadmaps, query, level, sort]);

    return (
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h1 className="text-4xl font-medium tracking-tight">Explore roadmaps</h1>
            <p className="mt-3 max-w-2xl text-muted">Plans shared by other learners. Open one to follow it and track your progress.</p>

            <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                    <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                    <label htmlFor="search" className="sr-only">Search roadmaps</label>
                    <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by skill or title" className="input pl-9" />
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-card p-1 sm:flex" role="group" aria-label="Filter by level">
                    {['All', ...LEVELS.map((l) => l.value)].map((l) => (
                        <button
                            key={l}
                            type="button"
                            onClick={() => setLevel(l)}
                            aria-pressed={level === l}
                            className={`rounded px-3 py-1.5 text-sm transition-colors ${level === l ? 'bg-raised text-white' : 'text-muted hover:text-white'}`}
                        >
                            {l}
                        </button>
                    ))}
                </div>
                <label htmlFor="sort" className="sr-only">Sort</label>
                <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto md:w-44">
                    {Object.entries(SORTS).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
                </select>
            </div>

            {error && (
                <div role="alert" className="mt-8 flex items-center justify-between rounded-md border border-red-400/30 bg-red-400/5 p-4 text-sm text-red-200">
                    {error}
                    <button type="button" onClick={load} className="btn btn-secondary h-9">Try again</button>
                </div>
            )}

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {roadmaps === null
                    ? Array.from({ length: 6 }, (_, i) => <RoadmapCardSkeleton key={i} />)
                    : visible.map((r) => <RoadmapCard key={r.id} roadmap={r} />)}
            </div>

            {roadmaps !== null && !error && visible.length === 0 && (
                <div className="mt-4 rounded-lg border border-dashed border-line p-12 text-center">
                    <p className="text-muted">{roadmaps.length ? 'No roadmaps match your search.' : 'Nothing has been shared yet.'}</p>
                    <Link to={query ? `/create?topic=${encodeURIComponent(query)}` : '/create'} className="btn btn-primary mt-5 h-auto min-h-10 max-w-full whitespace-normal py-2 text-center">
                        {query ? `Make a roadmap for "${query.trim().slice(0, 40)}"` : 'Make a roadmap'}
                    </Link>
                </div>
            )}
        </div>
    );
};

export default Browse;
