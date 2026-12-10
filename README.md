# Roadmap.Gen

Roadmap.Gen turns "I want to learn X" into a study plan you can follow. You pick a skill, your level, how long you have and how many hours a day you can give it. The app builds a step-by-step roadmap with a day-by-day schedule, a project or checkpoint in every phase, and resource links that have been checked before you see them.

Live site: https://roadmap-generator-seven.vercel.app

## What it does

- **Plans that fit your time.** Every step has an hour estimate. The server scales them to the time you said you have (for example 30 days × 2 h = 60 h) and works out the day ranges itself, so the schedule always adds up.
- **Checked links.** Every resource link is opened on the server before the roadmap is shown. Dead pages, soft 404s and redirects to a homepage are removed. YouTube links show the real video title and channel. A step with no working link gets a search link instead of a made-up one.
- **Honest scope.** If the time is too short for the goal (job-ready DSA in 7 hours, say), the plan says so instead of pretending.
- **Progress tracking.** Tick off steps as you go. Progress is saved to your account.
- **Sharing.** Roadmaps are private until you publish them. Published roadmaps appear on Explore, where others can like them, save them and track their own progress.
- **Your own key (optional).** Users can add their own Gemini API key in Settings. It is stored encrypted on the server and only its last four characters are ever shown.

## How it is built

| Part | Stack |
| --- | --- |
| Client | React 18, Vite, Tailwind CSS, React Router, Firebase Auth (Google sign-in) |
| Server | Node.js, Express, Firebase Admin (Firestore), Gemini REST API |
| Hosting | Client on Vercel, server on Render |

### Generation flow

1. The client sends the plan details with the user's Firebase ID token.
2. The server validates the input and asks Gemini for a roadmap using a fixed JSON schema.
3. Gemini calls go through a failover queue: models are tried in `GEMINI_MODELS` order and keys in `GEMINI_API_KEYS` rotate. A key that hits its limit rests for a minute, and a model that stops responding for 20 seconds is dropped for the next one. If every model is busy, the list is tried again after a short pause.
4. The server rescales the hours to the user's budget, builds the schedule and checks every link.
5. The finished roadmap is returned as a signed draft. Saving sends it back untouched, and the server only stores it if the signature matches, so a client can't save content the server didn't generate.

### API

All routes are under `/api`. Routes that need sign-in take a Firebase ID token in `Authorization: Bearer <token>`.

| Method | Route | Sign-in | What it does |
| --- | --- | --- | --- |
| POST | `/generate` | Yes | Generate a draft roadmap |
| POST | `/save` | Yes | Save a signed draft |
| GET | `/public` | No | Published roadmaps (summaries) |
| GET | `/library` | Yes | Your created and saved roadmaps, with progress |
| GET | `/roadmaps/:id` | Optional | One roadmap (private ones only for their owner) |
| POST | `/roadmaps/:id/publish` | Yes | Owner: make public or private |
| POST | `/roadmaps/:id/like` | Yes | Like or unlike |
| POST | `/roadmaps/:id/bookmark` | Yes | Save or unsave |
| POST | `/roadmaps/:id/view` | No | Count a view |
| POST | `/roadmaps/:id/clone` | Yes | Copy to your account |
| PUT | `/roadmaps/:id/progress` | Yes | Save completed steps |
| DELETE | `/roadmaps/:id` | Yes | Owner: delete |
| GET, PUT, DELETE | `/user/key` | Yes | Your saved Gemini key |
| GET | `/health` | No | Health check |

## Running it locally

You need Node.js 18 or newer, a Firebase project with Google sign-in and Firestore enabled, and at least one Gemini API key from https://aistudio.google.com/app/apikey.

```bash
git clone https://github.com/vanshbadjate07/Roadmap-Generator.git
cd Roadmap-Generator
```

**Server**

```bash
cd server
npm install
cp .env.example .env   # then fill in the values
npm run dev            # http://localhost:5001
```

`APP_SECRET` is required and must be at least 32 characters. The server won't start without it. All variables are explained in `server/.env.example`.

**Client**

```bash
cd client
npm install
cp .env.example .env   # add your Firebase web config
npm run dev            # http://localhost:5173
```

Leave `VITE_API_URL` empty locally. Vite forwards `/api` to the server on port 5001.

## Deploying

- **Server (Render):** set the variables from `server/.env.example`, and set `ALLOWED_ORIGINS` to your frontend URL.
- **Client (Vercel):** set the variables from `client/.env.example`, with `VITE_API_URL` pointing at the server. `client/vercel.json` sends every route to the app, so links like `/roadmap/abc` open directly.
- Add the frontend domain to Firebase Authentication > Settings > Authorized domains.

## License

MIT
