import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { POPULAR_TOPICS } from '../lib/options';
import usePageTitle from '../lib/usePageTitle';
import RoadmapCard, { RoadmapCardSkeleton } from '../components/RoadmapCard';
import { IconArrowRight } from '../components/Icons';

const POINTS = [
    {
        title: 'A schedule that adds up',
        body: 'Every step has an hour estimate, and the days are worked out from the time you said you have. No hidden 40-hour weeks.',
    },
    {
        title: 'Links that work',
        body: 'Each resource link is opened and checked before you see it. Broken ones are removed, and videos show their real title and channel.',
    },
    {
        title: 'Something to build in every phase',
        body: 'Phases end with a project or a checkpoint, so you can tell when you are ready to move on.',
    },
    {
        title: 'Progress that is saved',
        body: 'Tick off steps as you go. Your progress is stored with your account and shows up on every device.',
    },
];

const Home = () => {
    usePageTitle(null);
    const navigate = useNavigate();
    const [topic, setTopic] = useState('');
    const [recent, setRecent] = useState(null);

    useEffect(() => {
        api.get('/public')
            .then((res) => setRecent(res.data.slice(0, 6)))
            .catch(() => setRecent([]));
    }, []);

    const start = (value) => {
        const t = value.trim();
        navigate(t ? `/create?topic=${encodeURIComponent(t)}` : '/create');
    };

    return (
        <>
            <section className="border-b border-line">
                <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
                    <div className="max-w-3xl">
                        <p className="eyebrow text-primary">Study plans that fit your time</p>
                        <h1 className="mt-4 text-4xl font-medium leading-[1.1] tracking-tight sm:text-6xl">
                            Turn “I want to learn this” into a plan you can follow.
                        </h1>
                        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
                            Pick a skill, your level and how many hours you can give it. You get a step-by-step roadmap with projects,
                            a day-by-day schedule and resource links that have been checked.
                        </p>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                start(topic);
                            }}
                            className="mt-10 flex max-w-2xl flex-col gap-2 rounded-lg border border-line bg-card p-2 sm:flex-row"
                        >
                            <label htmlFor="hero-topic" className="sr-only">What do you want to learn?</label>
                            <input
                                id="hero-topic"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                maxLength={80}
                                placeholder="Try Docker, SQL or UI design"
                                className="h-12 flex-1 bg-transparent px-3 text-base text-white placeholder-faint focus:outline-none"
                            />
                            <button type="submit" className="btn btn-primary h-12 px-6 text-base">
                                Plan it <IconArrowRight size={17} />
                            </button>
                        </form>

                        <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
                            <span className="mr-2 text-faint">Popular:</span>
                            {POPULAR_TOPICS.map((t) => (
                                <button key={t} type="button" onClick={() => start(t)} className="rounded px-2 py-1 text-muted hover:bg-raised hover:text-white">
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            <section className="border-b border-line">
                <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
                    <div>
                        <h2 className="text-3xl font-medium leading-tight">What you get</h2>
                        <p className="mt-3 text-muted">Plans are generated for you, then checked by the server before you see them.</p>
                    </div>
                    <ol className="divide-y divide-line border-y border-line">
                        {POINTS.map((p, i) => (
                            <li key={p.title} className="grid gap-2 py-6 sm:grid-cols-[3rem_1fr]">
                                <span className="font-mono text-sm text-primary">{String(i + 1).padStart(2, '0')}</span>
                                <div>
                                    <h3 className="text-lg font-medium">{p.title}</h3>
                                    <p className="mt-1.5 leading-relaxed text-muted">{p.body}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section>
                <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
                    <div className="mb-8 flex items-end justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-medium">Recently shared</h2>
                            <p className="mt-2 text-muted">Roadmaps other learners made public. Open one to follow it.</p>
                        </div>
                        <Link to="/browse" className="btn btn-secondary shrink-0">See all</Link>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {recent === null
                            ? Array.from({ length: 3 }, (_, i) => <RoadmapCardSkeleton key={i} />)
                            : recent.map((r) => <RoadmapCard key={r.id} roadmap={r} />)}
                    </div>
                    {recent?.length === 0 && (
                        <p className="rounded-lg border border-dashed border-line p-10 text-center text-muted">
                            Nothing shared yet. Make a roadmap and publish it to be the first.
                        </p>
                    )}
                </div>
            </section>
        </>
    );
};

export default Home;
