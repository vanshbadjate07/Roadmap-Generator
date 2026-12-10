import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => onAuthStateChanged(auth, (user) => {
        setCurrentUser(user);
        setLoading(false);
    }), []);

    // Resolves to the user, or null if they closed the popup. Throws a readable error otherwise.
    const login = async () => {
        try {
            const result = await signInWithPopup(auth, googleProvider);
            return result.user;
        } catch (err) {
            if (CANCELLED.includes(err.code)) return null;
            if (err.code === 'auth/popup-blocked') {
                throw new Error('Your browser blocked the sign-in window. Allow pop-ups for this site and try again.');
            }
            throw new Error('Sign-in failed. Please try again.');
        }
    };

    const logout = () => signOut(auth);

    return (
        <AuthContext.Provider value={{ currentUser, login, logout, loading }}>
            {loading ? <div className="min-h-screen bg-dark" /> : children}
        </AuthContext.Provider>
    );
};
