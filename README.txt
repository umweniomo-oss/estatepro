CLASS PORTAL — OFFLINE-RESILIENT PWA + GITHUB ACTIONS APK

WHAT IS NEW IN THIS VERSION (v3)
1. Offline Data Snapshot Cache: Once you sign in with internet, your profile, assignments, student list, submissions, and feedback are saved locally so you can still open and read them when offline.
2. Offline Action & File Queue (IndexedDB + localStorage): If internet drops while a student submits an assignment file (PDF/DOCX/image) or sends feedback—or while a teacher creates an assignment, approves a student, or grades work—the app saves the action/file on the phone and syncs it automatically to Supabase as soon as internet returns.
3. Live Connection Banner: Shows a clear Offline / Queued / Sync Now status bar at the top of the screen.
4. Automated GitHub Actions APK + PWA Build: Uploading this folder structure to GitHub automatically compiles `app-debug.apk` and deploys the live PWA.

IMPORTANT: WHAT STILL NEEDS INTERNET
- Initial login, signup, and password reset (Supabase Auth).
- Downloading student files that haven't been opened on your phone yet.
- Syncing queued items to the cloud database.

------------------------------------------------------------
STEP 1: ADD YOUR SUPABASE KEYS BEFORE UPLOADING
------------------------------------------------------------
1. Create a project at https://supabase.com/dashboard.
2. Open SQL Editor > New query, paste the contents of `schema.sql`, and click Run.
3. Go to Project Settings > API and copy your Project URL and `anon` public key.
4. Open `www/index.html` and replace:
   SUPABASE_URL: 'YOUR_SUPABASE_PROJECT_URL'
   SUPABASE_ANON_KEY: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY'

------------------------------------------------------------
STEP 2: UPLOAD TO GITHUB & GET YOUR APK
------------------------------------------------------------
1. Upload ALL files and folders from this extracted ZIP to your GitHub repo root, ensuring `.github/workflows/build-apk.yml` is included (enable "Show hidden files" in your phone's file manager if needed).
2. Open the **Actions** tab on GitHub, open the **"Build Android APK & Deploy PWA"** run, and download **`Class-Portal-Android-APK`** from the **Artifacts** section once the build finishes.
