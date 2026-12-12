(function () {
  "use strict";

  const CFG = window.PRAISEHUB_CONFIG || {};
  const $ = (sel) => document.querySelector(sel);

  const ICONS = {
    windows:
      '<svg class="os-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5 10.5 4.5v7H3zM11.5 4.35 21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.35z"/></svg>',
    mac:
      '<svg class="os-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.89 1.15 9.15.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.1 1.76-.96 2.8 1.01.08 2.05-.52 2.68-1.28z"/></svg>',
    download:
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16"/></svg>',
    sun:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  };

  const PLATFORM_LABEL = { windows: "Windows", mac: "macOS" };

  // ---------- helpers ----------
  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatSize(bytes) {
    if (!bytes) return "";
    const units = ["B", "KB", "MB", "GB"];
    let i = 0, n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function formatDate(d) {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date)) return d;
    return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  }

  function detectOS() {
    const ua = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "";
    if (/win/i.test(ua)) return "windows";
    if (/mac|iphone|ipad/i.test(ua)) return "mac";
    return null;
  }

  // Tiny, safe markdown renderer (headings, lists, bold, italics, code, links).
  function renderMarkdown(md) {
    if (!md) return '<p class="muted">No release notes.</p>';
    const inline = (t) =>
      escapeHtml(t)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    const out = [];
    let inList = false;
    for (const raw of md.replace(/\r\n/g, "\n").split("\n")) {
      const cleaned = raw
        .trimEnd()
        .replace(/\s*\(\[[0-9a-f]{7,40}\]\([^)]+\)\)/gi, "")
        .replace(/\s*\(#\d+\)\s*$/g, "");
      if (/^##\s+\[?\d+\.\d+/.test(cleaned.trim())) continue;
      const li = cleaned.match(/^\s*[-*+]\s+(.*)$/);
      const h = cleaned.match(/^(#{1,4})\s+(.*)$/);
      if (li) {
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push(`<li>${inline(li[1])}</li>`);
        continue;
      }
      if (inList) { out.push("</ul>"); inList = false; }
      if (h) out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`);
      else if (cleaned.trim()) out.push(`<p>${inline(cleaned)}</p>`);
    }
    if (inList) out.push("</ul>");
    return out.join("");
  }

  // ---------- data sources ----------
  function rewriteDownloadUrl(version, asset) {
    if (!asset) return asset;
    const base = String(CFG.downloadBaseUrl || "").replace(/\/+$/, "");
    if (!base) return asset;
    const tag = `v${String(version || "").replace(/^v/i, "")}`;
    return { ...asset, url: `${base}/${tag}/${encodeURIComponent(asset.file)}` };
  }

  function pickBestAsset(assets, patterns, version) {
    for (const re of patterns) {
      const hit = assets.find((a) => re.test(a.name));
      if (hit) {
        return rewriteDownloadUrl(version, { file: hit.name, url: hit.browser_download_url, size: hit.size });
      }
    }
    return null;
  }

  async function loadFromGitHub() {
    if (!CFG.githubRepo) throw new Error("No githubRepo configured");
    const res = await fetch(`https://api.github.com/repos/${CFG.githubRepo}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`GitHub API responded ${res.status}`);
    const data = await res.json();
    const p = CFG.platformPatterns || {};
    const winPatterns = [/\.exe$/i, /\.msi$/i, p.windows].filter(Boolean);
    const macPatterns = [/\.pkg$/i, /\.dmg$/i, p.mac].filter(Boolean);
    const releases = data
      .filter((r) => !r.draft)
      .map((r) => {
        const version = (r.tag_name || r.name || "").replace(/^v/i, "");
        const assets = r.assets || [];
        const downloads = {};
        const win = pickBestAsset(assets, winPatterns, version);
        const mac = pickBestAsset(assets, macPatterns, version);
        if (win) downloads.windows = win;
        if (mac) downloads.mac = mac;
        return {
          version,
          name: r.name,
          date: r.published_at || r.created_at,
          prerelease: !!r.prerelease,
          notes: r.body || "",
          url: r.html_url,
          downloads,
        };
      });
    if (!releases.length) throw new Error("No releases found on GitHub");
    return { releases, source: `GitHub · ${CFG.githubRepo}` };
  }

  async function loadFromManifest() {
    const manifest = CFG.manifest || "releases.json";
    const sep = manifest.includes("?") ? "&" : "?";
    const res = await fetch(`${manifest}${sep}t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Manifest responded ${res.status}`);
    const data = await res.json();
    const releases = (data.releases || []).map((r) => {
      const version = String(r.version || "").replace(/^v/i, "");
      const downloads = {};
      if (r.downloads?.windows) downloads.windows = rewriteDownloadUrl(version, r.downloads.windows);
      if (r.downloads?.mac) downloads.mac = rewriteDownloadUrl(version, r.downloads.mac);
      return { ...r, version, downloads };
    });
    releases.sort((a, b) => new Date(b.date) - new Date(a.date));
    return { releases, source: "releases.json" };
  }

  async function loadReleases() {
    const mode = CFG.source || "auto";
    if (mode === "github") return loadFromGitHub();
    if (mode === "manifest") return loadFromManifest();
    try {
      return await loadFromGitHub();
    } catch (e) {
      console.info("[PraiseHub] GitHub source unavailable, using manifest:", e.message);
      return loadFromManifest();
    }
  }

  function compareVersions(a, b) {
    const left = String(a || "").match(/\d+/g) || [];
    const right = String(b || "").match(/\d+/g) || [];
    const length = Math.max(left.length, right.length);
    for (let i = 0; i < length; i++) {
      const difference = Number(left[i] || 0) - Number(right[i] || 0);
      if (difference) return difference;
    }
    return 0;
  }

  function archiveReleaseNotes(releases) {
    const archive = CFG.releaseNotesArchive;
    if (!archive || !archive.fromVersion || !archive.throughVersion) return releases;

    const baseline = releases.find((release) => compareVersions(release.version, archive.throughVersion) === 0);
    if (!baseline) {
      // Keep the requested history window visible until its baseline release is available.
      return releases.filter((release) => compareVersions(release.version, archive.fromVersion) >= 0);
    }

    const archivedReleases = releases
      .filter((release) => compareVersions(release.version, archive.fromVersion) >= 0 && compareVersions(release.version, archive.throughVersion) <= 0)
      .sort((a, b) => compareVersions(a.version, b.version));
    const sections = new Map();
    const unsectionedLines = [];
    let activeSection = null;
    for (const release of archivedReleases) {
      for (const line of String(release.notes || "").split(/\r?\n/)) {
        const heading = line.trim();
        if (/^#{1,6}\s+\[?v?\d+\.\d+/.test(heading)) {
          activeSection = null;
          continue;
        }
        const sectionHeading = heading.match(/^#{1,6}\s+(.+?)\s*#*$/);
        if (sectionHeading) {
          const title = sectionHeading[1].trim();
          activeSection = /^features?$/i.test(title) ? "Features" : /^bug fixes$/i.test(title) ? "Bug Fixes" : title;
          if (!sections.has(activeSection)) sections.set(activeSection, []);
          continue;
        }
        if (activeSection) sections.get(activeSection).push(line);
        else if (line.trim()) unsectionedLines.push(line);
      }
    }
    const sectionOrder = [
      ...["Features", "Bug Fixes"].filter((title) => sections.has(title)),
      ...[...sections.keys()].filter((title) => !["Features", "Bug Fixes"].includes(title)),
    ];
    const sectionNotes = sectionOrder.flatMap((title) => {
      const content = sections.get(title).join("\n").trim();
      return content ? [`### ${title}\n\n${content}`] : [];
    });
    if (unsectionedLines.length) sectionNotes.push(unsectionedLines.join("\n"));
    const combinedNotes = sectionNotes.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    const archivedEntry = { ...baseline, notes: combinedNotes };
    const futureReleases = releases.filter((release) => compareVersions(release.version, archive.throughVersion) > 0);
    return [...futureReleases, archivedEntry];
  }

  // ---------- rendering ----------
  function renderHero(latest, os) {
    const badge = $("#latest-badge");
    const cards = $("#download-cards");

    if (!latest) {
      badge.textContent = "No releases yet";
      cards.innerHTML = "";
      return;
    }

    badge.textContent = `Latest version · v${latest.version}${latest.date ? " · " + formatDate(latest.date) : ""}`;

    const order = os === "mac" ? ["mac", "windows"] : ["windows", "mac"];
    cards.innerHTML = order
      .map((platform) => {
        const dl = latest.downloads && latest.downloads[platform];
        const recommended = platform === os;
        const meta = dl ? [dl.file, formatSize(dl.size)].filter(Boolean).join(" · ") : "Not available for this version";
        return `
          <div class="dl-card spotlight ${recommended ? "recommended" : ""}">
            ${recommended ? '<span class="rec-tag">Recommended for you</span>' : ""}
            ${ICONS[platform]}
            <h3>${PLATFORM_LABEL[platform]}</h3>
            <p class="meta">${escapeHtml(meta)}</p>
            ${
              dl
                ? `<a class="btn" href="${escapeHtml(dl.url)}" download>${ICONS.download} Download for ${PLATFORM_LABEL[platform]}</a>`
                : `<span class="btn" aria-disabled="true">Unavailable</span>`
            }
          </div>`;
      })
      .join("");

    $("#os-hint").innerHTML = os
      ? `We detected you're on <strong>${PLATFORM_LABEL[os]}</strong>. Looking for older versions? <a href="#versions">See all versions</a>.`
      : `Looking for older versions? <a href="#versions">See all versions</a>.`;
  }

  function renderList(releases, latestVersion, showPre) {
    const list = $("#release-list");
    const visible = archiveReleaseNotes(releases).filter((r) => showPre || !r.prerelease);
    if (!visible.length) {
      list.innerHTML = '<p class="muted">No releases to show.</p>';
      return;
    }
    list.innerHTML = visible
      .map((r, i) => {
        const buttons = ["windows", "mac"]
          .map((p) => {
            const dl = r.downloads && r.downloads[p];
            const title = dl ? `${dl.file}${dl.size ? " (" + formatSize(dl.size) + ")" : ""}` : "Not available";
            return dl
              ? `<a class="btn btn-sm" href="${escapeHtml(dl.url)}" title="${escapeHtml(title)}" download>${ICONS.download} ${PLATFORM_LABEL[p]}</a>`
              : `<span class="btn btn-sm" aria-disabled="true" title="Not available">${PLATFORM_LABEL[p]}</span>`;
          })
          .join("");
        return `
          <article class="release">
            <div class="release-head">
              <div class="release-title">
                <h3>v${escapeHtml(r.version)}</h3>
                ${r.version === latestVersion ? '<span class="pill latest">Latest</span>' : ""}
                ${r.prerelease ? '<span class="pill pre">Pre-release</span>' : ""}
                <span class="release-date">${escapeHtml(formatDate(r.date))}</span>
              </div>
              <div class="release-actions">
                ${buttons}
              </div>
            </div>
            <details class="notes" ${i === 0 ? "open" : ""}>
              <summary>Release notes</summary>
              <div class="notes-body">${renderMarkdown(r.notes)}</div>
            </details>
          </article>`;
      })
      .join("");
  }

  function hasCompleteInstallers(release) {
    return ["windows", "mac"].every((platform) => {
      const asset = release.downloads && release.downloads[platform];
      return !!(asset && asset.url);
    });
  }

  // ---------- theme ----------
  function setupThemeToggle() {
    const btn = $("#theme-toggle");
    if (!btn) return;
    const sync = () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      btn.innerHTML = dark ? ICONS.sun : ICONS.moon;
      const label = dark ? "Switch to light mode" : "Switch to dark mode";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    };
    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("praisehub-web-theme", next); } catch (e) {}
      sync();
    });
    sync();
  }

  // ---------- motion & modern interactions ----------
  function setupModernEffects() {
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Scroll reveal via IntersectionObserver
    const reveals = document.querySelectorAll(".reveal");
    if (reduced || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("in-view"));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              e.target.classList.add("in-view");
              io.unobserve(e.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
      );
      reveals.forEach((el) => io.observe(el));
    }

    // Cursor-tracking spotlight on .spotlight cards (delegated for dynamic cards)
    document.addEventListener("pointermove", (e) => {
      const card = e.target && e.target.closest && e.target.closest(".spotlight");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }, { passive: true });

    // Scroll progress bar + subtle parallax
    const progress = $("#scroll-progress");
    const heroParallax = document.querySelectorAll("[data-parallax]");
    const imgParallax = document.querySelectorAll("[data-parallax-img]");
    let ticking = false;

    const updateScroll = () => {
      ticking = false;
      const scrollY = window.scrollY || 0;
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.width = max > 0 ? `${Math.min(100, (scrollY / max) * 100)}%` : "0%";
      }
      if (reduced) return;

      for (const el of heroParallax) {
        const speed = parseFloat(el.getAttribute("data-parallax")) || 0.25;
        el.style.transform = `translate3d(0, ${Math.round(scrollY * speed)}px, 0)`;
      }
      const vh = window.innerHeight || 800;
      for (const img of imgParallax) {
        const range = parseFloat(img.getAttribute("data-parallax-img")) || 20;
        const rect = img.parentElement.getBoundingClientRect();
        if (rect.bottom < -50 || rect.top > vh + 50) continue;
        const ratio = (rect.top + rect.height / 2 - vh / 2) / vh;
        img.style.transform = `translate3d(0, ${(ratio * range).toFixed(1)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    updateScroll();
  }

  // ---------- init ----------
  async function init() {
    setupThemeToggle();
    setupModernEffects();
    $("#year").textContent = new Date().getFullYear();
    const os = detectOS();

    try {
      const { releases, source } = await loadReleases();
      // A release can appear in GitHub before its platform installers finish uploading.
      // Keep incomplete builds out of the page until both installers are available.
      const readyReleases = releases.filter(hasCompleteInstallers);
      const stable = readyReleases.filter((r) => !r.prerelease);
      const latest = stable[0] || readyReleases[0];
      const hasPre = readyReleases.some((r) => r.prerelease);

      renderHero(latest, os);

      const toggle = $("#prerelease-toggle");
      const checkbox = $("#show-prereleases");
      checkbox.checked = !!CFG.includePrereleases;
      toggle.hidden = !hasPre;
      const draw = () => renderList(readyReleases, latest && latest.version, checkbox.checked);
      checkbox.addEventListener("change", draw);
      draw();

      $("#source-note").textContent = `Releases from ${source}`;
    } catch (err) {
      console.error(err);
      $("#latest-badge").textContent = "Unable to load releases";
      $("#download-cards").innerHTML = "";
      $("#release-list").innerHTML = `<div class="error-box">Couldn't load release information. ${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
