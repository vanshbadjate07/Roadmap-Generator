import React from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

const Layout = ({ children }) => (
    <div className="flex min-h-screen flex-col bg-dark print:bg-white">
        <Navbar />
        <main className="flex-grow">{children}</main>
        <Footer />
    </div>
);

export default Layout;
