/*
 * PraiseHub download site configuration.
 *
 * source:
 *   "auto"     - try the GitHub Releases API first, fall back to the manifest file.
 *   "github"   - only use the GitHub Releases API (repo must be PUBLIC).
 *   "manifest" - only use the local manifest file (releases.json).
 */
window.PRAISEHUB_CONFIG = {
  appName: "Praisehub",
  githubRepo: "SLCC-Bench/PraisehubWeb",
  // Reads public releases from SLCC-Bench/PraisehubWeb automatically;
  // falls back to releases.json if no public releases exist yet.
  source: "auto",
  manifest: "releases.json",
  includePrereleases: true,

  // Combine the initial release history into the v1.52.2 notes entry.
  // Releases newer than throughVersion continue to appear separately.
  releaseNotesArchive: {
    fromVersion: "1.51.1",
    throughVersion: "1.52.2",
  },

  // Optional fast CDN mirror base URL (e.g. Cloudflare R2: "https://pub-xxxx.r2.dev").
  // When set, download links use "<downloadBaseUrl>/v<version>/<filename>" instead of GitHub Releases.
  downloadBaseUrl: "",

  // Filename patterns used to classify GitHub release assets by platform.
  platformPatterns: {
    windows: /(\.exe|\.msi|\.msix|\.appx)$|win(dows)?[-_.]?(x64|x86|arm64)?.*\.zip$/i,
    mac: /(\.dmg|\.pkg)$|(mac|macos|darwin|osx).*\.(zip|tar\.gz)$/i,
  },
};
