import React, { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(() => {});

export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const show = useCallback((message, tone = 'default') => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts((list) => [...list, { id, message, tone }]);
        setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
    }, []);

    return (
        <ToastContext.Provider value={show}>
            {children}
            <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 print:hidden">
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        role={t.tone === 'error' ? 'alert' : 'status'}
                        className={`rounded-md border px-4 py-3 text-sm shadow-lg shadow-black/40 ${
                            t.tone === 'error' ? 'border-red-400/30 bg-[#1e1414] text-red-200' : 'border-line-strong bg-raised text-gray-100'
                        }`}
                    >
                        {t.message}
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};
