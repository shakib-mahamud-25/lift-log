# Lift Log

## Firebase
1. Authentication > Sign-in method: enable Google.
2. Create a Firestore database, paste `firestore.rules` into its Rules tab, publish.
3. Project settings > Your apps: add a Web app and copy its config.

## Run
Copy `.env.example` to `.env.local`, fill it in, then `npm install && npm run dev`.

## Deploy
Push to GitHub, import the repo in Vercel, add the four `VITE_FIREBASE_*` variables, deploy.
Then add your Vercel domain under Firebase Authentication > Settings > Authorized domains.
