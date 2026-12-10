import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => (
    <footer className="mt-auto border-t border-line print:hidden">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} Roadmap.Gen</p>
            <div className="flex gap-5">
                <Link to="/browse" className="hover:text-white">Explore</Link>
                <Link to="/create" className="hover:text-white">New roadmap</Link>
                <Link to="/privacy" className="hover:text-white">Privacy & terms</Link>
            </div>
        </div>
    </footer>
);

export default Footer;
