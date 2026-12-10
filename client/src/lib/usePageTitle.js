import { useEffect } from 'react';

const usePageTitle = (title) => {
    useEffect(() => {
        document.title = title ? `${title} · Roadmap.Gen` : 'Roadmap.Gen · Study plans that fit your time';
    }, [title]);
};

export default usePageTitle;
