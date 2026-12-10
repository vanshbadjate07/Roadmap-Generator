// The last generated (unsaved) roadmap lives in sessionStorage, so a refresh on the preview page keeps it.
const DRAFT_KEY = 'roadmap-draft';

export const saveDraft = (draft) => sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

export const readDraft = () => {
    try {
        return JSON.parse(sessionStorage.getItem(DRAFT_KEY));
    } catch {
        return null;
    }
};

export const clearDraft = () => sessionStorage.removeItem(DRAFT_KEY);
