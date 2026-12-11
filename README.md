# PraisehubWeb

Static download site for **PraiseHub**. It lists every version and has download buttons for Windows and macOS.

No build step. It's plain HTML, CSS and JS, so you can host it on GitHub Pages, Netlify, Cloudflare Pages, or anywhere else that serves static files.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup |
| `styles.css` | Styling |
| `app.js` | Loads releases, detects the visitor's OS, renders everything |
| `config.js` | Settings: repo name, data source, asset filename patterns |
| `releases.json` | Manual release manifest (the fallback data source) |

## Where release data comes from

`config.js` → `source`:

- **`"auto"`** (default): tries the GitHub Releases API for `githubRepo` first. If that fails, it falls back to `releases.json`.
- **`"github"`**: GitHub Releases API only.
- **`"manifest"`**: `releases.json` only.

### Option A: GitHub Releases (automatic)

Publish a GitHub Release for each version and attach the installers, e.g. `PraiseHub-Setup-1.2.0.exe` and `PraiseHub-1.2.0.dmg`. The site sorts assets by file extension:

- Windows: `.exe`, `.msi`, `.msix`, `.appx`, or a `.zip` with `win` in the name
- macOS: `.dmg`, `.pkg`, or a `.zip` / `.tar.gz` with `mac`, `macos`, `darwin` or `osx` in the name

> **Note:** Browsers can only read the GitHub API anonymously for a **public** repository. If `SLCC-Bench/Praisehub` is private, publish releases to a public repo instead (for example, this one) and point `githubRepo` at it. You can also use Option B.

### Option B: `releases.json` (manual)

Add one entry per version (newest first):

```json
{
  "version": "1.2.0",
  "date": "2026-12-11",
  "prerelease": false,
  "notes": "## What's new\n- Feature A\n- Fix B",
  "downloads": {
    "windows": { "file": "PraiseHub-Setup-1.2.0.exe", "url": "https://.../PraiseHub-Setup-1.2.0.exe", "size": 98566144 },
    "mac":     { "file": "PraiseHub-1.2.0.dmg",       "url": "https://.../PraiseHub-1.2.0.dmg",       "size": 112197632 }
  }
}
```

`url` can be any public link, or a path relative to the site (e.g. `downloads/PraiseHub-1.2.0.dmg`).

> The site uses `source: "auto"` pointing at `SLCC-Bench/PraisehubWeb`, so any release published there appears automatically. Until a public release is published, it falls back to `releases.json`.
> You can also regenerate `releases.json` from `SLCC-Bench/Praisehub` with:
>
> ```powershell
> ./scripts/update-releases.ps1   # uses your Git Credential Manager login, or $env:GITHUB_TOKEN
> ```

## Run locally

```powershell
# any static server works, e.g.
python -m http.server 8080
# or
npx serve .
```

Then open http://localhost:8080. Opening `index.html` directly from disk (`file://`) won't work, because `fetch` of `releases.json` is blocked there.

## Deploy to GitHub Pages

1. Push to `main`.
2. Go to repo **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then `main` / `root`.
3. The site goes live at `https://slcc-bench.github.io/PraisehubWeb/`.
