# Taskly – To Do List

A full-stack to-do app: accounts, task lists, reminders (real push notifications), light and dark themes, and four languages (Nepali, English, Chinese, Hindi).

- **Backend:** Node.js + Express REST API + MongoDB (Mongoose) → deploys to **Render**
- **Frontend:** plain HTML, CSS, JavaScript, no build step → deploys to **Vercel**

```
todo-app/
  render.yaml      <- tells Render how to run the backend
  backend/         <- the API
  frontend/        <- the website (vercel.json lives here)
```

---

## 1. Run it on your computer

**You need:** Node.js LTS (https://nodejs.org), VS Code with the *Live Server* extension, and a MongoDB (a free MongoDB Atlas cluster is easiest, or MongoDB Community on your PC).

**Backend**

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run generate-keys       # prints two VAPID lines: paste them into .env
```

Edit `backend/.env`: set `MONGO_URI`, `JWT_SECRET` (any long random text) and keep `FRONTEND_URL=http://127.0.0.1:5500`. Then:

```bash
npm start
```

You should see `MongoDB connected` and `Server running on port 5000`. Check http://localhost:5000/api/health → `{"ok":true}`.

**Frontend:** open the **`frontend`** folder in VS Code, right-click `login.html` → **Open with Live Server** (http://127.0.0.1:5500).

You do not have to edit any address: `frontend/js/config.js` automatically uses the same computer on port 5000 whenever the page is opened from `localhost`, `127.0.0.1` or a home-network address.

## 2. Open it on your phone (same Wi-Fi)

A phone cannot open `localhost`: on a phone, "localhost" means the phone itself. Use your computer's network address instead.

1. Find your computer's IP: Windows → `ipconfig` (IPv4 Address, like `192.168.1.7`); Mac → System Settings → Wi-Fi → Details.
2. Make sure the backend is running, and that the phone is on the **same Wi-Fi**.
3. On the phone open `http://192.168.1.7:5500/login.html` (your IP, Live Server's port).
4. If it does not load, allow **Node.js** and **VS Code** through the Windows Firewall (Windows asks the first time: choose "Private networks"), or try another Wi-Fi network (some guest/office Wi-Fi blocks devices from seeing each other).

In development the backend accepts requests from home-network addresses automatically. Push notifications do not work on `http://192.168...` (browsers require HTTPS); reminders still pop up while the page is open. For real notifications on the phone, use the deployed site below.

---

## 3. Deploy: MongoDB Atlas + Render + Vercel

Order matters: database → backend → frontend → connect them. About 20 minutes, all free.

### Step 1: Database (MongoDB Atlas)
1. Create a free cluster at https://www.mongodb.com/atlas.
2. **Database Access** → add a user (username + password; avoid special characters in the password to keep things simple).
3. **Network Access** → add `0.0.0.0/0` (Render's addresses change).
4. **Connect → Drivers** → copy the connection string. Replace `<password>` and add the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/todo-app?retryWrites=true&w=majority`

### Step 2: Put the project on GitHub
Create a new repository and upload the whole `todo-app` folder (the `.gitignore` already keeps `node_modules` and `.env` out).

```bash
git init && git add . && git commit -m "Taskly" 
git branch -M main && git remote add origin https://github.com/YOU/taskly.git && git push -u origin main
```

### Step 3: Backend on Render
1. https://render.com → **New → Blueprint** → choose your repository. Render reads `render.yaml` and proposes the `taskly-api` service. (Manual alternative: **New → Web Service**, Root Directory `backend`, Build `npm install`, Start `npm start`, Health check `/api/health`.)
2. Fill in the secret values it asks for:

| Variable | Value |
|---|---|
| `MONGO_URI` | the Atlas string from step 1 |
| `FRONTEND_URL` | your Vercel address, e.g. `https://taskly.vercel.app` (you can type a guess now and fix it in step 5) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | from `npm run generate-keys` on your computer (use the same ones every time) |
| `VAPID_SUBJECT` | `mailto:you@example.com` |

`JWT_SECRET`, `NODE_ENV` and `KEEP_AWAKE` are set for you. Do **not** set `PORT`.

3. When the deploy finishes you get an address like `https://taskly-api.onrender.com`. Open `https://taskly-api.onrender.com/api/health`: it must show `{"ok":true}`.

### Step 4: Frontend on Vercel
1. Open `frontend/js/config.js` and change this one line to your Render address (keep `/api` at the end), then commit and push:
   ```js
   var PRODUCTION_API_URL = 'https://taskly-api.onrender.com/api';
   ```
2. https://vercel.com → **Add New → Project** → import the repository.
3. Set **Root Directory** to `frontend`. **Framework Preset:** Other. Leave Build Command and Output Directory empty.
4. **Deploy.** You get `https://something.vercel.app`: this is the link to open on any phone or share.

### Step 5: Connect them
Back on Render → your service → **Environment** → set `FRONTEND_URL` to the exact Vercel address (no `/` at the end) → it redeploys. Without this the browser blocks the requests (CORS).
Want Vercel's preview links to work too? Use a comma list: `https://taskly.vercel.app,https://taskly-*.vercel.app`.

### Step 6: Try it
Open the Vercel link on your phone, sign up, add a task. In **Settings → Turn on notifications on this device**, allow it, and create a task due in 2 minutes with the reminder "At due time".
On iPhone, notifications work only after you use **Share → Add to Home Screen** and open the app from the home screen.

### Good to know about the free plans
- Render's free service sleeps after 15 minutes without visitors, and the first request afterwards takes up to a minute (the app shows a "waking up the server" message). `KEEP_AWAKE=true` makes the server ping itself every 10 minutes so it stays awake and reminders keep firing. A free instance has about 750 hours a month, which covers one always-on service.
- Redeploying: pushing to GitHub redeploys both Render and Vercel automatically.
- If you change the VAPID keys, everyone has to switch notifications off and on again.
- The password-reset link is printed in the Render **Logs** unless you set the `SMTP_*` variables.

---

## 4. What changed in version 2
- New look: fog-blue and ink-navy palette with a highlighter-yellow accent, tasks as ruled rows grouped by day, finished tasks get a highlighter stroke. Dark theme follows your phone's setting the first time.
- Mobile fix: the app now finds the backend from the page address instead of assuming `localhost`.
- Whole task row opens the editor on phones, swipe left deletes, swipe right completes.
- Backend: smarter CORS (Vercel/wildcard addresses, home-network addresses in development), `KEEP_AWAKE` option, `/` info route, fixed a variable that shadowed Express's `next` in the toggle route.
- Fixed a crash in reminders on iPhone Safari (it has no `Notification` object outside home-screen apps).
- Clear messages when the server is waking up or `PRODUCTION_API_URL` was not set.

## 5. API summary (base path `/api`)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/signup`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`; `GET /auth/me` |
| User | `PUT /user/profile`, `/user/password`, `/user/settings`; `DELETE /user` (password in the body) |
| Lists | `GET/POST /lists`, `PUT/DELETE /lists/:id` |
| Tasks | `GET /tasks?list=&search=&sort=&completed=`, `POST /tasks`, `PUT/DELETE /tasks/:id`, `PATCH /tasks/:id/toggle` |
| Push | `GET /push/public-key`, `POST /push/subscribe`, `DELETE /push/unsubscribe`, `POST /push/test` |
| Data | `GET /data/backup`, `POST /data/restore` |

Errors look like `{ "error": { "code": "EMAIL_TAKEN", "message": "...", "fields": [] } }`; the frontend translates `code` into the user's language.

## 6. Testing checklist
- [ ] Sign up (wrong phone → error, weak password → error, valid → lands on Tasks)
- [ ] Same email again → "already registered"
- [ ] Log out, log in with email; log in with phone number
- [ ] Add a task with due date + reminder; edit it (tap the row); delete it
- [ ] Complete a task (highlighter stroke) → it appears under **Finished**; tap again to restore
- [ ] Complete a daily task → tomorrow's copy appears
- [ ] Lists: Edit → add / rename / delete
- [ ] Search, sort, change theme (stays after reload)
- [ ] Profile: change name, email, phone, language; change password (wrong current password → error)
- [ ] Switch language to Nepali / 中文 / हिन्दी → whole app changes and stays after reload
- [ ] Notification arrives about a minute after the due time, tab closed (needs HTTPS: use the Vercel link)
- [ ] Settings → Download backup; delete a task; Restore → task is back
- [ ] Forgot password → copy link from the backend log → set a new password
- [ ] Log out; delete account (password asked) → old login no longer works

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| **Link does not open on a phone (local)** | Use `http://<your-computer-IP>:5500/login.html`, same Wi-Fi, backend running, allow Node/VS Code in the firewall (section 2). `localhost` never works on a phone. |
| **"The app does not know where the server is"** | `PRODUCTION_API_URL` in `frontend/js/config.js` is still the placeholder. Paste your Render address (ends with `/api`), push, redeploy. |
| **"Cannot reach the server [https://…]"** | The address in the brackets is what the app tried. Open that address + `/health` in a browser. If it is wrong, fix `config.js`. If Render is asleep, wait a minute and retry. |
| **CORS error in the browser console** | `FRONTEND_URL` on Render must be exactly your Vercel address (https, no trailing `/`). Change it, wait for the redeploy. The Render log line "CORS blocked an origin: …" shows what the browser sent. |
| **Signup works locally but not on Vercel** | Same two causes above: `PRODUCTION_API_URL` or `FRONTEND_URL`. |
| **MongoDB: could not connect** | Atlas Network Access must allow `0.0.0.0/0`; password characters must be URL-encoded; the string needs `/todo-app` before the `?`. |
| **Render build fails** | Root Directory must be `backend` (the Blueprint does this). Node 18+ is required. |
| **Port 5000 in use** | Another program is running there (maybe an old backend). Close it, or set `PORT` in `.env` and also change `LOCAL_API_PORT` in `config.js`. On macOS, turn off AirPlay Receiver. |
| **No notifications** | Allow them in the browser (lock icon → Notifications). Check the VAPID keys on Render. HTTPS is required (Vercel is fine, `http://192.168…` is not). iPhone: add to Home Screen first. Do-Not-Disturb hides them. |
| **Texts show like `auth.welcome`** | You opened the file directly; use Live Server or the Vercel link. |
| **Page looks old after a deploy** | Hard refresh; on phones close the tab. The service worker is not cached (`vercel.json`). |
