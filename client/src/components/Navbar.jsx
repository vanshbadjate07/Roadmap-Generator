import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import Logo from './Logo';
import { IconPlus, IconLogOut, IconBook } from './Icons';

const navLinkClass = ({ isActive }) =>
    `rounded-md px-2 py-2 text-sm sm:px-3 transition-colors ${isActive ? 'text-white' : 'text-muted hover:text-white'}`;

const Navbar = () => {
    const { currentUser, login, logout } = useAuth();
    const navigate = useNavigate();
    const toast = useToast();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const close = (e) => {
            if (e.type === 'keydown' ? e.key === 'Escape' : !menuRef.current?.contains(e.target)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', close);
        };
    }, [menuOpen]);

    const handleLogin = async () => {
        try {
            await login();
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    const handleLogout = async () => {
        setMenuOpen(false);
        await logout();
        navigate('/');
    };

    return (
        <header className="sticky top-0 z-40 border-b border-line bg-dark print:hidden">
            <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                <Link to="/" aria-label="Roadmap.Gen home">
                    <Logo />
                </Link>

                <div className="flex items-center gap-0.5 sm:gap-2">
                    <NavLink to="/browse" className={navLinkClass}>Explore</NavLink>
                    <Link to="/create" className="btn btn-primary ml-1 h-9 px-2.5 sm:px-4" aria-label="New roadmap">
                        <IconPlus size={15} />
                        <span className="hidden sm:inline">New roadmap</span>
                    </Link>

                    {currentUser ? (
                        <div className="relative ml-1" ref={menuRef}>
                            <button
                                type="button"
                                onClick={() => setMenuOpen((open) => !open)}
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line hover:border-line-strong"
                            >
                                {currentUser.photoURL ? (
                                    <img src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                                ) : (
                                    <span className="text-sm font-medium text-white">{(currentUser.displayName || '?')[0]}</span>
                                )}
                                <span className="sr-only">Account menu</span>
                            </button>
                            {menuOpen && (
                                <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-md border border-line bg-card shadow-xl shadow-black/50">
                                    <div className="border-b border-line px-4 py-3">
                                        <p className="truncate text-sm font-medium text-white">{currentUser.displayName}</p>
                                        <p className="truncate text-xs text-muted">{currentUser.email}</p>
                                    </div>
                                    <Link role="menuitem" to="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-200 hover:bg-raised">
                                        <IconBook size={15} /> My roadmaps
                                    </Link>
                                    <button role="menuitem" type="button" onClick={handleLogout} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-gray-200 hover:bg-raised">
                                        <IconLogOut size={15} /> Sign out
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <button type="button" onClick={handleLogin} className="btn btn-ghost h-9 px-2 sm:px-3">
                            Sign in
                        </button>
                    )}
                </div>
            </nav>
        </header>
    );
};

export default Navbar;
