import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { clearDraft, readDraft } from '../lib/draft';
import { GOAL_LABEL, durationLabel } from '../lib/options';
import usePageTitle from '../lib/usePageTitle';
import { takeRoadmapSeed } from '../lib/seed';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import ProgressBar from '../components/ProgressBar';
import {
    IconBook, IconBookmark, IconCheck, IconChevronDown, IconCode, IconExternal, IconFlag,
    IconGlobe, IconHeart, IconLink, IconLock, IconPrinter, IconTrash,
} from '../components/Icons';

const STEP_TYPES = {
    Concept: { label: 'Learn', Icon: IconBook },
    Project: { label: 'Build', Icon: IconCode },
    Milestone: { label: 'Checkpoint', Icon: IconFlag },
};

const RESOURCE_LABELS = {
    docs: 'Docs', course: 'Course', video: 'Video', article: 'Article', book: 'Book',
    practice: 'Practice', tool: 'Tool', search: 'Search',
};

// Older roadmaps were saved without validation, so never render a non-http(s) link.
const safeHref = (url) => {
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
        return null;
    }
};

const hostOf = (url) => {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null);

const Meta = ({ label, children }) => (
    <div>
        <dt className="eyebrow">{label}</dt>
        <dd className="mt-1 text-sm text-gray-100">{children}</dd>
    </div>
);

const Resource = ({ resource }) => {
    const href = safeHref(resource.url);
    if (!href) return null;
    const title = resource.title || resource.label || hostOf(href);
    return (
        <li>
            <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-raised">
                <span className="mt-0.5 w-16 shrink-0 font-mono text-[10px] uppercase tracking-wider text-faint">
                    {RESOURCE_LABELS[resource.type] || 'Link'}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-sm text-gray-100">{title}</span>
                    <span className="block truncate text-xs text-faint">
                        {resource.source || hostOf(href)}
                        {resource.verified && <span className="text-muted"> · link checked</span>}
                    </span>
                </span>
                <IconExternal size={14} className="mt-0.5 text-faint" />
            </a>
        </li>
    );
};

const Step = ({ step, index, open, done, canTrack, onToggleOpen, onToggleDone }) => {
    const type = STEP_TYPES[step.type] || STEP_TYPES.Concept;
    const topics = Array.isArray(step.topics) ? step.topics : [];
    const resources = Array.isArray(step.resources) ? step.resources : [];
    const notes = step.detailedNotes || step.detailed_notes;
    const outcome = step.outcomes || step.outcome;
    const isMilestone = step.type === 'Milestone';

    return (
        <li className="relative pb-3 pl-12 last:pb-0">
            <span className="absolute bottom-0 left-[15px] top-0 w-px bg-line print:hidden" aria-hidden="true" />
            <button
                type="button"
                onClick={() => onToggleDone(index)}
                disabled={!canTrack}
                aria-label={done ? `Mark step ${index + 1} as not done` : `Mark step ${index + 1} as done`}
                aria-pressed={done}
                className={`absolute left-0 top-4 grid h-8 w-8 place-items-center rounded-full border font-mono text-xs transition-colors disabled:cursor-default ${
                    done
                        ? 'border-primary bg-primary text-dark'
                        : isMilestone
                            ? 'border-primary/60 bg-dark text-primary hover:border-primary'
                            : 'border-line-strong bg-dark text-muted hover:border-primary/60 hover:text-white'
                }`}
            >
                {done ? <IconCheck size={15} /> : index + 1}
            </button>

            <article className={`rounded-lg border transition-colors ${open ? 'border-line-strong bg-card' : 'border-line bg-card/50 hover:border-line-strong'}`}>
                <button type="button" onClick={() => onToggleOpen(index)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
                    <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className={`eyebrow flex items-center gap-1.5 ${isMilestone ? 'text-primary' : ''}`}>
                                <type.Icon size={13} /> {type.label}
                            </span>
                            {(step.time_allocation || step.time) && (
                                <span className="font-mono text-xs text-faint">{step.time_allocation || step.time}</span>
                            )}
                        </span>
                        <span className={`mt-1.5 block font-heading text-[17px] font-medium leading-snug ${done ? 'text-muted line-through decoration-faint' : 'text-white'}`}>
                            {step.title}
                        </span>
                        {!open && step.description && <span className="mt-1 line-clamp-2 block text-sm text-muted print:hidden">{step.description}</span>}
                    </span>
                    <IconChevronDown size={18} className={`mt-1 text-faint transition-transform print:hidden ${open ? 'rotate-180' : ''}`} />
                </button>

                <div className={`${open ? 'block' : 'hidden'} space-y-5 border-t border-line px-4 pb-5 pt-4 print:block`}>
                    {step.description && <p className="text-sm leading-relaxed text-gray-200">{step.description}</p>}

                    {topics.length > 0 && (
                        <div>
                            <h4 className="eyebrow mb-2">What to cover</h4>
                            <ul className="space-y-1.5 text-sm text-gray-200">
                                {topics.map((t) => (
                                    <li key={t} className="flex gap-2.5">
                                        <span className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                                        {t}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {notes && (
                        <div>
                            <h4 className="eyebrow mb-2">How to approach it</h4>
                            <p className="text-sm leading-relaxed text-gray-300">{notes}</p>
                        </div>
                    )}

                    {outcome && (
                        <div>
                            <h4 className="eyebrow mb-2">When you are done</h4>
                            <p className="text-sm leading-relaxed text-gray-300">{outcome}</p>
                        </div>
                    )}

                    {resources.length > 0 && (
                        <div>
                            <h4 className="eyebrow mb-2">Resources</h4>
                            <ul className="divide-y divide-line overflow-hidden rounded-md border border-line">
                                {resources.map((r, i) => <Resource key={`${r.url}-${i}`} resource={r} />)}
                            </ul>
                        </div>
                    )}

                    {canTrack && (
                        <button type="button" onClick={() => onToggleDone(index)} className={`btn print:hidden ${done ? 'btn-secondary' : 'btn-primary'}`}>
                            {done ? 'Mark as not done' : <><IconCheck size={15} /> Mark as done</>}
                        </button>
                    )}
                </div>
            </article>
        </li>
    );
};

const RoadmapView = () => {
    const { id } = useParams();
    const isPreview = id === 'preview';
    const navigate = useNavigate();
    const toast = useToast();
    const { currentUser, login } = useAuth();

    const [roadmap, setRoadmap] = useState(null);
    const [draft, setDraft] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [completed, setCompleted] = useState([]);
    const [expanded, setExpanded] = useState(() => new Set());
    const [busy, setBusy] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const pendingSave = useRef(null);
    const seededId = useRef(null);

    usePageTitle(roadmap?.title || (isPreview ? 'Draft roadmap' : 'Roadmap'));

    const openFirstUnfinished = (steps, done) => {
        const first = steps.findIndex((_, i) => !done.includes(i));
        setExpanded(new Set([first === -1 ? 0 : first]));
    };

    useEffect(() => {
        if (isPreview) {
            const saved = readDraft();
            if (!saved?.roadmap?.steps) {
                navigate('/create', { replace: true });
                return undefined;
            }
            setDraft(saved);
            setRoadmap(saved.roadmap);
            openFirstUnfinished(saved.roadmap.steps, []);
            return undefined;
        }

        let cancelled = false;
        setLoadError(null);
        const seed = takeRoadmapSeed(id);
        if (seed) {
            seededId.current = id;
            setRoadmap(seed);
            openFirstUnfinished(seed.steps, []);
        } else if (seededId.current !== id) {
            seededId.current = null;
        }
        api.get(`/roadmaps/${id}`)
            .then((res) => {
                if (cancelled) return;
                const data = res.data;
                setRoadmap(data);
                setCompleted(data.completed || []);
                if (seededId.current !== id || data.completed?.length) {
                    openFirstUnfinished(data.steps || [], data.completed || []);
                }

                const viewedKey = `viewed:${id}`;
                if (data.isPublic && !data.isOwner && !sessionStorage.getItem(viewedKey)) {
                    sessionStorage.setItem(viewedKey, '1');
                    api.post(`/roadmaps/${id}/view`).catch(() => {});
                }
            })
            .catch((err) => {
                // A roadmap already shown from the embedded copy stays on screen.
                if (!cancelled && seededId.current !== id) {
                    setLoadError(err.response?.status === 404 ? 'notfound' : errorMessage(err));
                }
            });
        return () => {
            cancelled = true;
        };
    }, [id, isPreview, currentUser?.uid, navigate]);

    useEffect(() => {
        if (!confirmDelete) return undefined;
        const timer = setTimeout(() => setConfirmDelete(false), 4000);
        return () => clearTimeout(timer);
    }, [confirmDelete]);

    const persistProgress = useCallback((next) => {
        api.put(`/roadmaps/${id}/progress`, { completed: next })
            .then((res) => {
                if (res.data.savedByMe) setRoadmap((r) => (r && !r.savedByMe ? { ...r, savedByMe: true } : r));
            })
            .catch((err) => toast(errorMessage(err, "Couldn't save your progress."), 'error'));
    }, [id, toast]);

    // Progress is saved shortly after the last click; a pending save is flushed when leaving the page.
    useEffect(() => () => {
        if (pendingSave.current) {
            clearTimeout(pendingSave.current.timer);
            persistProgress(pendingSave.current.next);
        }
    }, [persistProgress]);

    const signIn = async () => {
        try {
            return await login();
        } catch (err) {
            toast(err.message, 'error');
            return null;
        }
    };

    const steps = useMemo(() => roadmap?.steps || [], [roadmap]);
    const phases = useMemo(() => {
        const groups = [];
        steps.forEach((step, index) => {
            const last = groups[groups.length - 1];
            if (last && last.name === (step.phase || null)) last.items.push(index);
            else groups.push({ name: step.phase || null, items: [index] });
        });
        return groups;
    }, [steps]);

    const canTrack = !isPreview && Boolean(currentUser);

    const toggleOpen = (index) =>
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
        });

    const toggleDone = async (index) => {
        if (isPreview) return;
        if (!currentUser) {
            await signIn();
            return;
        }
        const wasDone = completed.includes(index);
        const next = wasDone ? completed.filter((i) => i !== index) : [...completed, index].sort((a, b) => a - b);
        setCompleted(next);

        if (!wasDone) {
            const following = steps.findIndex((_, i) => i > index && !next.includes(i));
            setExpanded((prev) => {
                const open = new Set(prev);
                open.delete(index);
                if (following !== -1) open.add(following);
                return open;
            });
        }

        if (pendingSave.current) clearTimeout(pendingSave.current.timer);
        const timer = setTimeout(() => {
            pendingSave.current = null;
            persistProgress(next);
        }, 500);
        pendingSave.current = { timer, next };
    };

    const saveToAccount = async () => {
        if (!currentUser && !(await signIn())) return;
        setBusy('save');
        try {
            const res = await api.post('/save', { roadmap: draft.roadmap, signature: draft.signature, issuedAt: draft.issuedAt });
            clearDraft();
            toast('Saved to your roadmaps.');
            navigate(`/roadmap/${res.data.id}`, { replace: true });
        } catch (err) {
            toast(errorMessage(err, "Couldn't save this roadmap."), 'error');
        } finally {
            setBusy(null);
        }
    };

    const discard = () => {
        clearDraft();
        navigate('/create');
    };

    const toggleVisibility = async () => {
        setBusy('publish');
        try {
            const res = await api.post(`/roadmaps/${id}/publish`, { isPublic: !roadmap.isPublic });
            setRoadmap((r) => ({ ...r, isPublic: res.data.isPublic }));
            toast(res.data.isPublic ? 'Published. It now shows on Explore.' : 'Made private. Only you can open it now.');
        } catch (err) {
            toast(errorMessage(err), 'error');
        } finally {
            setBusy(null);
        }
    };

    const toggleLike = async () => {
        if (!currentUser && !(await signIn())) return;
        try {
            const res = await api.post(`/roadmaps/${id}/like`);
            setRoadmap((r) => ({ ...r, likedByMe: res.data.liked, likes: res.data.likes }));
        } catch (err) {
            toast(errorMessage(err), 'error');
        }
    };

    const toggleSave = async () => {
        if (!currentUser && !(await signIn())) return;
        try {
            const res = await api.post(`/roadmaps/${id}/bookmark`);
            setRoadmap((r) => ({ ...r, savedByMe: res.data.saved }));
            toast(res.data.saved ? 'Saved to your roadmaps.' : 'Removed from your saved roadmaps.');
        } catch (err) {
            toast(errorMessage(err), 'error');
        }
    };

    const remove = async () => {
        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }
        setBusy('delete');
        try {
            await api.delete(`/roadmaps/${id}`);
            toast('Roadmap deleted.');
            navigate('/profile', { replace: true });
        } catch (err) {
            toast(errorMessage(err), 'error');
            setBusy(null);
        }
    };

    const copyLink = async () => {
        const url = `${window.location.origin}/roadmap/${id}`;
        try {
            await navigator.clipboard.writeText(url);
            toast(roadmap.isPublic ? 'Link copied.' : 'Link copied. Only you can open it until you publish it.');
        } catch {
            toast(url);
        }
    };

    if (loadError) {
        return (
            <div className="mx-auto max-w-xl px-4 py-24 text-center">
                <h1 className="text-3xl font-medium">{loadError === 'notfound' ? 'Roadmap not found' : 'Could not load this roadmap'}</h1>
                <p className="mt-3 text-muted">
                    {loadError === 'notfound'
                        ? 'It may have been deleted, or it is private and you are not signed in as its owner.'
                        : loadError}
                </p>
                <div className="mt-8 flex justify-center gap-3">
                    {!currentUser && loadError === 'notfound' && <button type="button" onClick={signIn} className="btn btn-secondary">Sign in</button>}
                    <Link to="/browse" className="btn btn-primary">Explore roadmaps</Link>
                </div>
            </div>
        );
    }

    if (!roadmap) {
        return (
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12" aria-busy="true">
                <div>
                    <div className="skeleton h-3 w-32" />
                    <div className="skeleton mt-4 h-8 w-full" />
                    <div className="skeleton mt-2 h-8 w-2/3" />
                    <div className="skeleton mt-6 h-20 w-full" />
                </div>
                <div className="mt-10 space-y-3 lg:mt-0">
                    {Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-20 w-full" />)}
                </div>
            </div>
        );
    }

    const doneCount = completed.filter((i) => i < steps.length).length;
    const allOpen = expanded.size === steps.length;
    const checkedOn = formatDate(roadmap.linksCheckedAt);

    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12">
            <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-2 print:static print:max-h-none">
                {isPreview && (
                    <div className="mb-8 rounded-lg border border-primary/40 bg-primary/5 p-4 print:hidden">
                        <p className="font-medium text-white">Draft, not saved yet</p>
                        <p className="mt-1 text-sm text-muted">Save it to keep it, track your progress and share it.</p>
                        <div className="mt-4 flex gap-2">
                            <button type="button" onClick={saveToAccount} disabled={busy === 'save'} className="btn btn-primary flex-1">
                                {busy === 'save' ? 'Saving…' : 'Save roadmap'}
                            </button>
                            <button type="button" onClick={discard} className="btn btn-ghost">Discard</button>
                        </div>
                    </div>
                )}

                <p className="eyebrow flex flex-wrap items-center gap-2">
                    <span>{roadmap.level}</span>
                    {roadmap.goal && GOAL_LABEL[roadmap.goal] && <><span aria-hidden="true">·</span><span>{GOAL_LABEL[roadmap.goal]}</span></>}
                    {!isPreview && roadmap.isOwner && (
                        <span className="ml-auto flex items-center gap-1 normal-case tracking-normal text-faint">
                            {roadmap.isPublic ? <><IconGlobe size={12} /> Public</> : <><IconLock size={12} /> Private</>}
                        </span>
                    )}
                </p>
                <h1 className="mt-3 text-3xl font-medium leading-tight">{roadmap.title}</h1>
                {roadmap.description && <p className="mt-4 leading-relaxed text-muted">{roadmap.description}</p>}

                <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-line py-5">
                    <Meta label="Total time">{roadmap.totalHours ? `${roadmap.totalHours} hours` : roadmap.estimated_total_time || 'Flexible'}</Meta>
                    {roadmap.durationDays ? (
                        <Meta label="Pace">{durationLabel(roadmap.durationDays)}, {roadmap.hoursPerDay} h a day</Meta>
                    ) : (
                        <Meta label="Steps">{steps.length}</Meta>
                    )}
                    {roadmap.durationDays && <Meta label="Steps">{steps.length}</Meta>}
                    {!isPreview && roadmap.isPublic && (
                        <Meta label="Activity">{plural(roadmap.likes || 0, 'like')} · {plural(roadmap.views || 0, 'view')}</Meta>
                    )}
                    {!isPreview && !roadmap.isOwner && roadmap.authorName && <Meta label="Shared by">{roadmap.authorName}</Meta>}
                </dl>

                {canTrack && (
                    <ProgressBar done={doneCount} total={steps.length} className="mt-5 print:hidden" />
                )}

                {!isPreview && (
                    <div className="mt-6 space-y-2 print:hidden">
                        {roadmap.isOwner ? (
                            <button type="button" onClick={toggleVisibility} disabled={busy === 'publish'} className="btn btn-secondary w-full">
                                {roadmap.isPublic ? <><IconLock size={15} /> Make private</> : <><IconGlobe size={15} /> Publish to Explore</>}
                            </button>
                        ) : currentUser ? (
                            <div className="flex gap-2">
                                <button type="button" onClick={toggleSave} aria-pressed={Boolean(roadmap.savedByMe)} className={`btn flex-1 ${roadmap.savedByMe ? 'btn-secondary' : 'btn-primary'}`}>
                                    <IconBookmark size={15} filled={roadmap.savedByMe} /> {roadmap.savedByMe ? 'Saved' : 'Save'}
                                </button>
                                <button type="button" onClick={toggleLike} aria-pressed={Boolean(roadmap.likedByMe)} className="btn btn-secondary">
                                    <IconHeart size={15} filled={roadmap.likedByMe} className={roadmap.likedByMe ? 'text-primary' : ''} /> {roadmap.likes || 0}
                                </button>
                            </div>
                        ) : (
                            <button type="button" onClick={signIn} className="btn btn-primary w-full">Sign in to save and track progress</button>
                        )}

                        <div className="flex gap-2">
                            <button type="button" onClick={copyLink} className="btn btn-ghost flex-1"><IconLink size={15} /> Copy link</button>
                            <button type="button" onClick={() => window.print()} className="btn btn-ghost flex-1"><IconPrinter size={15} /> Print</button>
                        </div>

                        {roadmap.isOwner && (
                            <button type="button" onClick={remove} disabled={busy === 'delete'} className={`btn w-full ${confirmDelete ? 'btn-danger bg-red-400/10' : 'btn-ghost text-faint'}`}>
                                <IconTrash size={15} /> {confirmDelete ? 'Click again to delete for good' : 'Delete roadmap'}
                            </button>
                        )}
                    </div>
                )}

                {roadmap.expectationNote && (
                    <div className="mt-8 rounded-lg border border-line bg-card p-4">
                        <p className="eyebrow text-primary">Worth knowing</p>
                        <p className="mt-2 text-sm leading-relaxed text-gray-300">{roadmap.expectationNote}</p>
                    </div>
                )}

                {Array.isArray(roadmap.prerequisites) && roadmap.prerequisites.length > 0 && (
                    <div className="mt-8">
                        <p className="eyebrow">Before you start</p>
                        <ul className="mt-3 space-y-1.5 text-sm text-gray-300">
                            {roadmap.prerequisites.map((p) => (
                                <li key={p} className="flex gap-2.5">
                                    <span className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden="true" />
                                    {p}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </aside>

            <section className="mt-12 lg:mt-0" aria-label="Roadmap steps">
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-xl font-medium">The plan</h2>
                    <button
                        type="button"
                        onClick={() => setExpanded(allOpen ? new Set() : new Set(steps.map((_, i) => i)))}
                        className="btn btn-ghost h-8 px-3 print:hidden"
                    >
                        {allOpen ? 'Collapse all' : 'Expand all'}
                    </button>
                </div>

                <div className="space-y-10">
                    {phases.map((phase, p) => {
                        const hours = phase.items.reduce((sum, i) => sum + (Number(steps[i].estimated_hours) || 0), 0);
                        return (
                            <div key={`${phase.name}-${p}`}>
                                {phase.name && (
                                    <div className="mb-4 flex items-baseline gap-3 pl-12">
                                        <span className="font-mono text-xs text-primary">Phase {p + 1}</span>
                                        <h3 className="text-lg font-medium">{phase.name}</h3>
                                        {hours > 0 && <span className="ml-auto font-mono text-xs text-faint">{hours} h</span>}
                                    </div>
                                )}
                                <ol>
                                    {phase.items.map((i) => (
                                        <Step
                                            key={i}
                                            step={steps[i]}
                                            index={i}
                                            open={expanded.has(i)}
                                            done={completed.includes(i)}
                                            canTrack={canTrack}
                                            onToggleOpen={toggleOpen}
                                            onToggleDone={toggleDone}
                                        />
                                    ))}
                                </ol>
                            </div>
                        );
                    })}
                </div>

                <p className="mt-10 border-t border-line pt-5 text-xs leading-relaxed text-faint">
                    {checkedOn
                        ? `Resource links were checked on ${checkedOn}. `
                        : 'This roadmap was made before links were checked automatically, so some links may be out of date. '}
                    Plans are generated automatically. Treat this as a starting point and adjust it to what works for you.
                </p>
            </section>
        </div>
    );
};

export default RoadmapView;
