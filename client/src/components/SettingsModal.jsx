import React, { useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { useToast } from './Toast';
import { IconClose, IconKey } from './Icons';

const SettingsModal = ({ isOpen, onClose }) => {
    const toast = useToast();
    const inputRef = useRef(null);
    const [status, setStatus] = useState(null); // { hasKey, last4 }
    const [key, setKey] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return undefined;
        setKey('');
        setError('');
        api.get('/user/key').then((res) => setStatus(res.data)).catch(() => setStatus({ hasKey: false }));
        inputRef.current?.focus();
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const save = async (e) => {
        e.preventDefault();
        if (!key.trim()) return;
        setBusy(true);
        setError('');
        try {
            const res = await api.put('/user/key', { key: key.trim() });
            setStatus(res.data);
            setKey('');
            toast('Key saved. Your next roadmaps will use it.');
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        setBusy(true);
        try {
            const res = await api.delete('/user/key');
            setStatus(res.data);
            toast('Key removed. The shared key will be used.');
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div role="dialog" aria-modal="true" aria-labelledby="settings-title" className="w-full max-w-md rounded-lg border border-line bg-card shadow-2xl shadow-black/60">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 id="settings-title" className="flex items-center gap-2 text-lg font-medium">
                        <IconKey size={18} className="text-primary" /> Gemini API key
                    </h2>
                    <button type="button" onClick={onClose} className="btn btn-ghost h-8 w-8 px-0" aria-label="Close">
                        <IconClose size={18} />
                    </button>
                </div>

                <form onSubmit={save} className="space-y-4 p-5">
                    <p className="text-sm leading-relaxed text-muted">
                        Optional. Roadmaps are generated with a shared key. If you add your own key, your roadmaps use your own
                        Google quota instead. It is stored encrypted and is never shown again.{' '}
                        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            Get a key from Google AI Studio
                        </a>
                    </p>

                    <div className="rounded-md border border-line bg-dark px-3 py-2.5 text-sm">
                        {status === null ? (
                            <span className="text-faint">Checking…</span>
                        ) : status.hasKey ? (
                            <span className="text-gray-200">Using your key ending in <span className="font-mono text-primary">{status.last4}</span></span>
                        ) : (
                            <span className="text-muted">Using the shared key</span>
                        )}
                    </div>

                    <div>
                        <label htmlFor="api-key" className="eyebrow mb-2 block">{status?.hasKey ? 'Replace key' : 'Your key'}</label>
                        <input
                            id="api-key"
                            ref={inputRef}
                            type="password"
                            autoComplete="off"
                            value={key}
                            onChange={(e) => setKey(e.target.value)}
                            placeholder="Paste your Gemini API key"
                            className="input font-mono"
                        />
                    </div>

                    {error && <p className="text-sm text-red-300" role="alert">{error}</p>}

                    <div className="flex gap-3 pt-1">
                        {status?.hasKey && (
                            <button type="button" onClick={remove} disabled={busy} className="btn btn-danger flex-1">Remove key</button>
                        )}
                        <button type="submit" disabled={busy || !key.trim()} className="btn btn-primary flex-1">
                            {busy ? 'Checking key…' : 'Save key'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SettingsModal;
