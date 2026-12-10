import React from 'react';
import { Link } from 'react-router-dom';
import usePageTitle from '../lib/usePageTitle';

const NotFound = () => {
    usePageTitle('Page not found');
    return (
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
            <p className="font-mono text-sm text-primary">404</p>
            <h1 className="mt-3 text-3xl font-medium">This page does not exist</h1>
            <p className="mt-3 text-muted">The link may be wrong, or the page was moved.</p>
            <div className="mt-8 flex justify-center gap-3">
                <Link to="/" className="btn btn-secondary">Home</Link>
                <Link to="/browse" className="btn btn-primary">Explore roadmaps</Link>
            </div>
        </div>
    );
};

export default NotFound;
