import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import usePageTitle from '../lib/usePageTitle';
import { useAuth } from '../contexts/AuthContext';
import RoadmapCard, { RoadmapCardSkeleton } from '../components/RoadmapCard';
import SettingsModal from '../components/SettingsModal';
import { IconKey, IconLogOut, IconPlus } from '../components/Icons';

const TABS = [
    { key: 'created', label: 'Created by you', empty: 'You have not made a roadmap yet.' },
    { key: 'saved', label: 'Saved', empty: 'Roadmaps you save or start from Explore show up here.' },
];

const Profile = () => {
    usePageTitle('My roadmaps');
    const { currentUser, logout } = useAuth();
    const navigate = useNavigate();
    const [library, setLibrary] = useState(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('created');
    const [settingsOpen, setSettingsOpen] = useState(false);

    useEffect(() => {
        api.get('/library')
            .then((res) => {
                setLibrary(res.data);
                if (!res.data.created.length && res.data.saved.length) setTab('saved');
            })
            .catch((err) => {
                setError(errorMessage(err, "Couldn't load your roadmaps."));
                setLibrary({ created: [], saved: [] });
            });
    }, []);

    const items = library?.[tab] || [];
    const current = TABS.find((t) => t.key === tab);

    return (
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

            <div className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
                {currentUser.photoURL && (
                    <img src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full border border-line" />
                )}
                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-3xl font-medium">{currentUser.displayName || 'Your account'}</h1>
                    <p className="mt-1 truncate text-sm text-muted">{currentUser.email}</p>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => setSettingsOpen(true)} className="btn btn-secondary"><IconKey size={15} /> API key</button>
                    <button type="button" onClick={async () => { await logout(); navigate('/'); }} className="btn btn-ghost"><IconLogOut size={15} /> Sign out</button>
                </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1" role="tablist">
                    {TABS.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            aria-selected={tab === t.key}
                            onClick={() => setTab(t.key)}
                            className={`rounded-md px-3 py-2 text-sm transition-colors ${tab === t.key ? 'bg-raised text-white' : 'text-muted hover:text-white'}`}
                        >
                            {t.label}
                            {library && <span className="ml-2 font-mono text-xs text-faint">{library[t.key].length}</span>}
                        </button>
                    ))}
                </div>
                <Link to="/create" className="btn btn-primary"><IconPlus size={15} /> New roadmap</Link>
            </div>

            {error && <p role="alert" className="mt-6 text-sm text-red-300">{error}</p>}

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="tabpanel">
                {library === null
                    ? Array.from({ length: 3 }, (_, i) => <RoadmapCardSkeleton key={i} />)
                    : items.map((r) => <RoadmapCard key={r.id} roadmap={r} showVisibility={tab === 'created'} />)}
            </div>

            {library && !items.length && (
                <div className="rounded-lg border border-dashed border-line p-12 text-center">
                    <p className="text-muted">{current.empty}</p>
                    <Link to={tab === 'created' ? '/create' : '/browse'} className="btn btn-secondary mt-5">
                        {tab === 'created' ? 'Plan your first roadmap' : 'Explore roadmaps'}
                    </Link>
                </div>
            )}
        </div>
    );
};

export default Profile;
