// A public roadmap that the server embedded in the page, so it can show before the API answers.
// Read once: later navigations in the app load roadmaps from the API as usual.
export const takeRoadmapSeed = (id) => {
    const el = document.getElementById('roadmap-seed');
    if (!el) return null;
    el.remove();
    try {
        const data = JSON.parse(el.textContent);
        return data?.id === id && Array.isArray(data.steps) ? data : null;
    } catch {
        return null;
    }
};
