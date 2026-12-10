import React, { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorMessage, isCancelled } from '../lib/api';
import { saveDraft } from '../lib/draft';
import { DURATIONS, GOALS, HOURS_PER_DAY, LEVELS, POPULAR_TOPICS, durationLabel } from '../lib/options';
import usePageTitle from '../lib/usePageTitle';
import { useAuth } from '../contexts/AuthContext';
import RoadmapLoader from '../components/RoadmapLoader';
import SettingsModal from '../components/SettingsModal';
import { GoogleMark, IconAlert, IconArrowRight } from '../components/Icons';

const Choice = ({ selected, onClick, children, className = '' }) => (
    <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={`rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${
            selected ? 'border-primary bg-primary/10 text-white' : 'border-line bg-card text-muted hover:border-line-strong hover:text-white'
        } ${className}`}
    >
        {children}
    </button>
);

const Section = ({ number, title, hint, children }) => (
    <fieldset className="border-t border-line py-8">
        <legend className="sr-only">{title}</legend>
        <div className="grid gap-5 md:grid-cols-[220px_1fr]">
            <div>
                <p className="font-mono text-xs text-primary">{number}</p>
                <h2 className="mt-1 text-lg font-medium" aria-hidden="true">{title}</h2>
                {hint && <p className="mt-1 text-sm text-faint">{hint}</p>}
            </div>
            <div>{children}</div>
        </div>
    </fieldset>
);

const CreateRoadmap = () => {
    usePageTitle('New roadmap');
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { currentUser, login } = useAuth();
    const controllerRef = useRef(null);

    const [form, setForm] = useState({
        topic: params.get('topic')?.slice(0, 80) || '',
        level: 'Beginner',
        durationDays: 30,
        hoursPerDay: 2,
        goal: 'job',
        knownSkills: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null); // { message, code }
    const [settingsOpen, setSettingsOpen] = useState(false);

    const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
    const totalHours = form.durationDays * form.hoursPerDay;

    const generate = async (e) => {
        e.preventDefault();
        const topic = form.topic.trim();
        if (topic.length < 2) {
            setError({ message: 'Tell us which skill you want to learn.' });
            return;
        }
        setError(null);

        if (!currentUser) {
            try {
                if (!(await login())) return; // popup closed
            } catch (err) {
                setError({ message: err.message });
                return;
            }
        }

        const controller = new AbortController();
        controllerRef.current = controller;
        setLoading(true);
        try {
            const res = await api.post('/generate', { ...form, topic }, { timeout: 150000, signal: controller.signal });
            saveDraft(res.data);
            navigate('/roadmap/preview');
        } catch (err) {
            if (!isCancelled(err)) {
                setError({ message: errorMessage(err, "We couldn't generate this roadmap. Please try again."), code: err.response?.data?.code });
            }
            setLoading(false);
        }
    };

    const keyProblem = error?.code === 'USER_KEY_INVALID' || error?.code === 'USER_KEY_QUOTA';

    return (
        <div className="mx-auto max-w-5xl px-4 pb-16 pt-12 sm:px-6">
            {loading && (
                <RoadmapLoader
                    topic={form.topic.trim()}
                    hours={totalHours}
                    hoursPerDay={form.hoursPerDay}
                    onCancel={() => controllerRef.current?.abort()}
                />
            )}
            <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

            <h1 className="text-4xl font-medium tracking-tight">Plan a new roadmap</h1>
            <p className="mt-3 max-w-2xl text-muted">
                Five quick answers. The plan is built around the time you actually have, so the schedule adds up.
            </p>

            <form onSubmit={generate} className="mt-10">
                <Section number="01" title="What do you want to learn?" hint="A skill, tool or subject.">
                    <label htmlFor="topic" className="sr-only">Skill</label>
                    <input
                        id="topic"
                        value={form.topic}
                        onChange={(e) => set('topic')(e.target.value)}
                        maxLength={80}
                        placeholder="e.g. Docker, SQL for data analysis, UI design"
                        className="input h-12 text-base"
                        autoFocus={!form.topic}
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                        {POPULAR_TOPICS.map((t) => (
                            <button key={t} type="button" onClick={() => set('topic')(t)} className="rounded border border-line px-2.5 py-1 text-xs text-muted hover:border-line-strong hover:text-white">
                                {t}
                            </button>
                        ))}
                    </div>
                </Section>

                <Section number="02" title="Where are you starting from?">
                    <div className="grid grid-cols-3 gap-2">
                        {LEVELS.map((l) => (
                            <Choice key={l.value} selected={form.level === l.value} onClick={() => set('level')(l.value)}>
                                <span className="block font-medium text-gray-100">{l.value}</span>
                                <span className="mt-0.5 block text-xs text-faint">{l.hint}</span>
                            </Choice>
                        ))}
                    </div>
                </Section>

                <Section number="03" title="How much time do you have?" hint="Be honest. A smaller plan you finish beats a big one you drop.">
                    <p className="eyebrow mb-2">Timeline</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {DURATIONS.map((d) => (
                            <Choice key={d.days} selected={form.durationDays === d.days} onClick={() => set('durationDays')(d.days)} className="text-center">
                                {d.label}
                            </Choice>
                        ))}
                    </div>
                    <p className="eyebrow mb-2 mt-6">Hours per day</p>
                    <div className="grid grid-cols-5 gap-2">
                        {HOURS_PER_DAY.map((h) => (
                            <Choice key={h} selected={form.hoursPerDay === h} onClick={() => set('hoursPerDay')(h)} className="text-center">
                                {h} h
                            </Choice>
                        ))}
                    </div>
                </Section>

                <Section number="04" title="What is the goal?">
                    <div className="grid gap-2 sm:grid-cols-2">
                        {GOALS.map((g) => (
                            <Choice key={g.value} selected={form.goal === g.value} onClick={() => set('goal')(g.value)}>
                                <span className="block font-medium text-gray-100">{g.label}</span>
                                <span className="mt-0.5 block text-xs text-faint">{g.hint}</span>
                            </Choice>
                        ))}
                    </div>
                </Section>

                <Section number="05" title="Anything you already know?" hint="Optional. Helps skip what you have covered.">
                    <label htmlFor="known" className="sr-only">Known skills</label>
                    <input
                        id="known"
                        value={form.knownSkills}
                        onChange={(e) => set('knownSkills')(e.target.value)}
                        maxLength={200}
                        placeholder="e.g. Basic Python, HTML and CSS"
                        className="input"
                    />
                </Section>

                {error && (
                    <div role="alert" className="mb-6 flex flex-col gap-3 rounded-md border border-red-400/30 bg-red-400/5 p-4 text-sm text-red-200 sm:flex-row sm:items-center">
                        <IconAlert size={18} className="text-red-300" />
                        <p className="flex-1">{error.message}</p>
                        {keyProblem && (
                            <button type="button" onClick={() => setSettingsOpen(true)} className="btn btn-secondary h-9">Key settings</button>
                        )}
                    </div>
                )}

                <div className="sticky bottom-0 z-30 -mx-4 border-t border-line bg-dark sm:-mx-6">
                    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <p className="text-sm text-muted">
                            <span className="text-white">{form.topic.trim() || 'Your skill'}</span> · {form.level} ·{' '}
                            {durationLabel(form.durationDays)} at {form.hoursPerDay} h a day ={' '}
                            <span className="font-mono text-primary">{totalHours} hours</span>
                        </p>
                        <button type="submit" disabled={loading} className="btn btn-primary h-11 px-6">
                            {currentUser ? <>Generate roadmap <IconArrowRight size={16} /></> : <><GoogleMark size={16} /> Sign in and generate</>}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default CreateRoadmap;
