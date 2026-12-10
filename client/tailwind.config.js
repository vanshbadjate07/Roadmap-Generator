/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                primary: { DEFAULT: '#F2C94C', hover: '#E2B637' }, // gold, the brand accent
                dark: '#0B0B0C', // page background
                card: '#131316', // cards and panels
                raised: '#1B1B1F', // hover and elevated surfaces
                line: { DEFAULT: '#26262B', strong: '#36363C' }, // borders
                muted: '#9B9BA3', // secondary text
                faint: '#6C6C74', // tertiary text
            },
            fontFamily: {
                sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
                heading: ['Outfit', 'system-ui', 'sans-serif'],
                mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
            },
        },
    },
    plugins: [],
};
