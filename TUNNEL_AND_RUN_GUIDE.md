# Pariwar Bakery — Run App + Cloudflare Tunnel (Step-by-step)

This guide explains **how to start the local server**, **how to open the web app**, **how to start/stop Cloudflare Tunnel**, and **how to verify everything works**.

---

## Prerequisites (once)

### 1) Install Node.js
- Install **Node.js (LTS)** from: https://nodejs.org
- After install, verify in PowerShell:
  ```powershell
  node -v
  npm -v
  ```

### 2) Install Cloudflare `cloudflared`
- Install Cloudflare Tunnel client (cloudflared) from Cloudflare.
- Verify executable exists:
  ```powershell
  where cloudflared
  ```
- If `where` doesn’t work, we found your executable here:
  `C:\Program Files (x86)\cloudflared\cloudflared.exe`

---

## Section A — Start the local app server

### Step A1) Open PowerShell and go to project folder
```powershell
cd d:\Pariwar_order_System
```

### Step A2) Install dependencies (only if needed)
```powershell
npm install
```

### Step A3) Start the Express server (important)
Run one of these:

**Option 1 (recommended if `node` is on PATH):**
```powershell
npm start
```

**Option 2 (use full node path):**
```powershell
& "C:\Program Files\nodejs\node.exe" server.js
```

### What you should see
Server log ending with something like:
- `✅ Server running at: http://localhost:3000`

> Keep this terminal **running**. Do not close it.

---

## Section B — Open the app locally

### Step B1) Open in browser
Go to:
- http://localhost:3000

### Typical usage flows
- Login as:
  - Admin: `admin / admin123`
  - Manager: `manager1 / mgr123`
  - Employee: `emp1..emp5 / emp123`

---

## Section C — Start Cloudflare Tunnel

### Why Tunnel?
Cloudflare Tunnel exposes your local server to the internet using a public URL (without opening router ports).

### Step C1) Keep server running
Confirm:
- local server is reachable at `http://localhost:3000`

### Step C2) Open a NEW PowerShell window
Do **not** stop your server terminal.

### Step C3) Start a quick tunnel to your local server
Run:
```powershell
& "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:3000 --logfile cloudflared.log
```
+
### Step C4) Copy the public URL
Cloudflared prints something like:
- `Your quick Tunnel has been created! Visit it at ...trycloudflare.com`

Use the URL in your browser, e.g.:
- https://xxxxxxxxxxxxx.trycloudflare.com

### Step C5) Verify
- Open the public URL from your phone or another PC (or just your browser).
- You should see the app (same login page).

---

## Section D — Close / Stop everything

### Step D1) Stop Cloudflare Tunnel
In the tunnel terminal where `cloudflared` is running:
- Press **Ctrl + C**

Alternatively, if you want to kill by process:
```powershell
Get-Process cloudflared
Stop-Process -Name cloudflared -Force
```

### Step D2) Stop the local server
In the server terminal where `server.js` is running:
- Press **Ctrl + C**

---

## Section E — Troubleshooting

### 1) Port 3000 already in use (EADDRINUSE)
Find who uses port 3000:
```powershell
netstat -ano | findstr :3000
```
Kill the PID shown:
```powershell
taskkill /PID <PID> /F
```

### 2) `start.bat` says Node.js not installed
That usually means `start.bat` can’t find `node` on PATH.
Use the full path command instead:
```powershell
& "C:\Program Files\nodejs\node.exe" server.js
```

### 3) Tunnel executable not found
If Cloudflare isn’t on PATH, use the known location:
`C:\Program Files (x86)\cloudflared\cloudflared.exe`

---

## Quick checklist (most common)

1. Start server:
   - `& "C:\Program Files\nodejs\node.exe" server.js`
2. Open locally:
   - http://localhost:3000
3. Start tunnel in new terminal:
   - `cloudflared.exe tunnel --url http://localhost:3000 ...`
4. Open public URL from cloudflared output
5. Stop:
   - Ctrl+C on cloudflared
   - Ctrl+C on server

