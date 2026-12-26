# Lift Log (Phase 1)

1. console.firebase.google.com: create a project on the free Spark plan and add a Web app.
2. Enable Authentication > Email/Password, and create a Firestore database.
3. Paste `firestore.rules` into Firestore > Rules and publish.
4. Copy `.env.example` to `.env` and fill in the web app config values.
5. `npm install`, then `npm run dev`. `npm run build` type-checks and builds.
6. Push to GitHub, import into Vercel, and add the same four variables there.
7. In Firebase Authentication > Settings > Authorized domains, add your Vercel domain.
