import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import usePageTitle from '../lib/usePageTitle';
import Logo from '../components/Logo';
import { GoogleMark } from '../components/Icons';

const Login = () => {
    usePageTitle('Sign in');
    const { login, currentUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [error, setError] = useState('');

    useEffect(() => {
        if (currentUser) {
            const from = location.state?.from;
            navigate(from ? `${from.pathname}${from.search || ''}` : '/', { replace: true });
        }
    }, [currentUser, navigate, location]);

    const handleLogin = async () => {
        setError('');
        try {
            await login();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-4 py-16">
            <Logo />
            <h1 className="mt-8 text-3xl font-medium">Sign in</h1>
            <p className="mt-2 text-muted">Save roadmaps, track your progress and share plans with others.</p>
            <button type="button" onClick={handleLogin} className="btn mt-8 h-11 w-full border border-line bg-white text-dark hover:bg-gray-100">
                <GoogleMark /> Continue with Google
            </button>
            {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
            <p className="mt-6 text-xs leading-relaxed text-faint">
                By signing in you agree to the <Link to="/privacy" className="underline hover:text-white">terms and privacy policy</Link>.
            </p>
        </div>
    );
};

export default Login;
