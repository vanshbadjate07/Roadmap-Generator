const { admin, db } = require('../config/firebase');
const config = require('../config');
const asyncHandler = require('../lib/asyncHandler');
const HttpError = require('../lib/httpError');
const { sign, verifySignature } = require('../lib/secrets');
const { parsePlanRequest, generateRoadmap } = require('../services/roadmapBuilder');
const { getUserApiKey } = require('../services/userKeys');

const { FieldValue } = admin.firestore;
const roadmaps = db.collection('roadmaps');
const progressDoc = (uid, roadmapId) => db.doc(`users/${uid}/progress/${roadmapId}`);

const notFound = () => new HttpError(404, 'Roadmap not found.');

// Fields that make up a roadmap's content. Everything else (likes, owners, flags) is managed by the server.
const CONTENT_FIELDS = [
    'title', 'description', 'topic', 'level', 'goal', 'durationDays', 'hoursPerDay', 'knownSkills',
    'totalHours', 'estimated_total_time', 'expectationNote', 'prerequisites', 'steps', 'linksCheckedAt',
];
const pickContent = (data) =>
    Object.fromEntries(CONTENT_FIELDS.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));

const toIso = (value) => {
    if (!value) return null;
    const date = value.toDate ? value.toDate() : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

// Only the first name is shown publicly.
const firstName = (name) => (typeof name === 'string' && name.trim() ? name.trim().split(/\s+/)[0].slice(0, 40) : null);

const stepCountOf = (data) => data.stepCount ?? (Array.isArray(data.steps) ? data.steps.length : 0);

const canView = (data, uid) =>
    Boolean(data.isPublic || (uid && (data.authorId === uid || (data.savedBy || []).includes(uid))));

const toSummary = (doc, completed) => {
    const d = doc.data();
    const stepCount = stepCountOf(d);
    return {
        id: doc.id,
        title: d.title || 'Untitled roadmap',
        description: d.description || '',
        topic: d.topic || '',
        level: d.level || null,
        goal: d.goal || null,
        estimated_total_time: d.estimated_total_time || '',
        totalHours: d.totalHours ?? null,
        stepCount,
        likes: d.likes || 0,
        views: d.views || 0,
        isPublic: Boolean(d.isPublic),
        createdAt: toIso(d.createdAt),
        authorName: d.authorName || null,
        ...(completed ? { completedCount: Math.min(completed.length, stepCount) } : {}),
    };
};

const newestFirst = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');

let publicCache = { items: null, expires: 0 };
const invalidatePublicCache = () => {
    publicCache = { items: null, expires: 0 };
};

const loadViewable = async (id, uid) => {
    const doc = await roadmaps.doc(id).get();
    if (!doc.exists || !canView(doc.data(), uid)) throw notFound();
    return doc;
};

const loadOwned = async (id, uid) => {
    const doc = await roadmaps.doc(id).get();
    if (!doc.exists || !canView(doc.data(), uid)) throw notFound();
    if (doc.data().authorId !== uid) throw new HttpError(403, 'Only the author can change this roadmap.');
    return doc;
};

const draftPayload = (uid, issuedAt, roadmap) => `${uid}.${issuedAt}.${JSON.stringify(roadmap)}`;

// POST /api/generate
const generate = asyncHandler(async (req, res) => {
    const plan = parsePlanRequest(req.body);
    const userApiKey = await getUserApiKey(req.user.uid);
    const roadmap = await generateRoadmap(plan, { userApiKey });
    const issuedAt = Date.now();
    // The draft is signed so /save only accepts content this server generated for this user.
    res.json({ roadmap, issuedAt, signature: sign(draftPayload(req.user.uid, issuedAt, roadmap)) });
});

// POST /api/save
const save = asyncHandler(async (req, res) => {
    const { roadmap, issuedAt, signature } = req.body || {};
    const uid = req.user.uid;

    if (!roadmap || typeof roadmap !== 'object' || !Array.isArray(roadmap.steps) || !Number.isFinite(issuedAt)) {
        throw new HttpError(400, 'Missing roadmap data.');
    }
    if (!verifySignature(draftPayload(uid, issuedAt, roadmap), signature)) {
        throw new HttpError(400, "This roadmap couldn't be verified. Please generate it again.");
    }
    if (Date.now() - issuedAt > config.draftTtlHours * 60 * 60 * 1000) {
        throw new HttpError(410, 'This draft has expired. Please generate it again.');
    }

    // The signature doubles as the document ID, so saving the same draft twice can't create duplicates.
    const ref = roadmaps.doc(signature);
    try {
        await ref.create({
            ...pickContent(roadmap),
            stepCount: roadmap.steps.length,
            authorId: uid,
            authorName: firstName(req.user.name),
            createdAt: FieldValue.serverTimestamp(),
            isPublic: false,
            likes: 0,
            views: 0,
            likedBy: [],
            savedBy: [],
        });
    } catch (err) {
        if (err.code !== 6) throw err; // 6 = ALREADY_EXISTS: this draft was saved already
    }
    res.status(201).json({ id: ref.id });
});

// GET /api/public
const listPublic = asyncHandler(async (req, res) => {
    if (!publicCache.items || publicCache.expires < Date.now()) {
        const snapshot = await roadmaps.where('isPublic', '==', true).limit(200).get();
        publicCache = {
            items: snapshot.docs.map((doc) => toSummary(doc)).sort(newestFirst),
            expires: Date.now() + config.publicCacheSeconds * 1000,
        };
    }
    res.json(publicCache.items);
});

// GET /api/library
const library = asyncHandler(async (req, res) => {
    const uid = req.user.uid;
    const [owned, saved, progress] = await Promise.all([
        roadmaps.where('authorId', '==', uid).get(),
        roadmaps.where('savedBy', 'array-contains', uid).get(),
        db.collection(`users/${uid}/progress`).get(),
    ]);
    const completedById = new Map(progress.docs.map((p) => [p.id, p.data().completed || []]));
    const summarize = (doc) => toSummary(doc, completedById.get(doc.id) || []);

    res.json({
        created: owned.docs.map(summarize).sort(newestFirst),
        saved: saved.docs.filter((doc) => doc.data().authorId !== uid).map(summarize).sort(newestFirst),
    });
});

// GET /api/roadmaps/:id
const getOne = asyncHandler(async (req, res) => {
    const uid = req.user?.uid;
    const doc = await loadViewable(req.params.id, uid);
    const d = doc.data();

    let completed = [];
    if (uid) {
        const progress = await progressDoc(uid, doc.id).get();
        completed = progress.exists ? progress.data().completed || [] : [];
    }

    res.json({
        id: doc.id,
        ...pickContent(d),
        likes: d.likes || 0,
        views: d.views || 0,
        isPublic: Boolean(d.isPublic),
        createdAt: toIso(d.createdAt),
        authorName: d.authorName || null,
        isOwner: Boolean(uid) && d.authorId === uid,
        likedByMe: Boolean(uid) && (d.likedBy || []).includes(uid),
        savedByMe: Boolean(uid) && (d.savedBy || []).includes(uid),
        completed,
    });
});

// POST /api/roadmaps/:id/publish  { isPublic: boolean }
const setVisibility = asyncHandler(async (req, res) => {
    const doc = await loadOwned(req.params.id, req.user.uid);
    const isPublic = req.body?.isPublic !== false;
    await doc.ref.update({ isPublic, publishedAt: isPublic ? FieldValue.serverTimestamp() : null });
    invalidatePublicCache();
    res.json({ isPublic });
});

// POST /api/roadmaps/:id/like
const toggleLike = asyncHandler(async (req, res) => {
    const uid = req.user.uid;
    const ref = roadmaps.doc(req.params.id);
    const result = await db.runTransaction(async (tx) => {
        const doc = await tx.get(ref);
        if (!doc.exists || !canView(doc.data(), uid)) throw notFound();
        const wasLiked = (doc.data().likedBy || []).includes(uid);
        tx.update(ref, {
            likes: FieldValue.increment(wasLiked ? -1 : 1),
            likedBy: wasLiked ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid),
        });
        return { liked: !wasLiked, likes: Math.max(0, (doc.data().likes || 0) + (wasLiked ? -1 : 1)) };
    });
    res.json(result);
});

// POST /api/roadmaps/:id/bookmark
const toggleBookmark = asyncHandler(async (req, res) => {
    const uid = req.user.uid;
    const doc = await loadViewable(req.params.id, uid);
    const wasSaved = (doc.data().savedBy || []).includes(uid);
    await doc.ref.update({ savedBy: wasSaved ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid) });
    res.json({ saved: !wasSaved });
});

// POST /api/roadmaps/:id/view
const addView = asyncHandler(async (req, res) => {
    const doc = await roadmaps.doc(req.params.id).get();
    if (!doc.exists || !doc.data().isPublic) return res.status(204).end();
    await doc.ref.update({ views: FieldValue.increment(1) });
    res.status(204).end();
});

// POST /api/roadmaps/:id/clone
const clone = asyncHandler(async (req, res) => {
    const uid = req.user.uid;
    const doc = await loadViewable(req.params.id, uid);
    const d = doc.data();
    const ref = await roadmaps.add({
        ...pickContent(d),
        stepCount: stepCountOf(d),
        authorId: uid,
        authorName: firstName(req.user.name),
        createdAt: FieldValue.serverTimestamp(),
        isPublic: false,
        likes: 0,
        views: 0,
        likedBy: [],
        savedBy: [],
        originalId: doc.id,
    });
    res.status(201).json({ id: ref.id });
});

// PUT /api/roadmaps/:id/progress  { completed: number[] }
const saveProgress = asyncHandler(async (req, res) => {
    const uid = req.user.uid;
    const doc = await loadViewable(req.params.id, uid);
    const d = doc.data();
    const total = stepCountOf(d);
    const completed = [...new Set(Array.isArray(req.body?.completed) ? req.body.completed : [])]
        .filter((n) => Number.isInteger(n) && n >= 0 && n < total)
        .sort((a, b) => a - b);

    await progressDoc(uid, doc.id).set({ completed, total, updatedAt: FieldValue.serverTimestamp() });

    // Starting someone else's roadmap adds it to your library so you can find it again.
    let savedByMe = d.authorId === uid || (d.savedBy || []).includes(uid);
    if (!savedByMe && completed.length > 0) {
        await doc.ref.update({ savedBy: FieldValue.arrayUnion(uid) });
        savedByMe = true;
    }
    res.json({ completed, savedByMe });
});

// DELETE /api/roadmaps/:id
const remove = asyncHandler(async (req, res) => {
    const doc = await loadOwned(req.params.id, req.user.uid);
    await doc.ref.delete();
    await progressDoc(req.user.uid, doc.id).delete();
    invalidatePublicCache();
    res.status(204).end();
});

module.exports = {
    generate,
    save,
    listPublic,
    library,
    getOne,
    setVisibility,
    toggleLike,
    toggleBookmark,
    addView,
    clone,
    saveProgress,
    remove,
};
