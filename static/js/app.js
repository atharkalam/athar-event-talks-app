/**
 * BigQuery Release Notes – Client-side logic
 */

(() => {
  "use strict";

  // ── DOM refs ───────────────────────────────────────────────────
  const releasesContainer = document.getElementById("releases-container");
  const refreshBtn = document.getElementById("btn-refresh");
  const countEl = document.getElementById("release-count");
  const lastUpdatedEl = document.getElementById("last-updated");
  const toastEl = document.getElementById("toast");

  let selectedCardId = null;
  let toastTimer = null;

  // ── Fetch releases ────────────────────────────────────────────
  async function loadReleases() {
    refreshBtn.disabled = true;
    refreshBtn.classList.add("loading");
    releasesContainer.innerHTML = renderLoading();

    try {
      const res = await fetch("/api/releases");
      const data = await res.json();

      if (data.status !== "ok") {
        throw new Error(data.message || "Unknown error");
      }

      const entries = data.entries || [];
      countEl.innerHTML = `<strong>${entries.length}</strong> release notes`;
      lastUpdatedEl.textContent = `Updated ${new Date().toLocaleTimeString()}`;

      if (entries.length === 0) {
        releasesContainer.innerHTML = `<div class="empty-state">No release notes found.</div>`;
      } else {
        releasesContainer.innerHTML = entries.map((e, i) => renderCard(e, i)).join("");
        attachCardListeners();
      }

      showToast("Release notes refreshed ✓");
    } catch (err) {
      releasesContainer.innerHTML = renderError(err.message);
    } finally {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove("loading");
    }
  }

  // ── Renderers ─────────────────────────────────────────────────
  function renderLoading() {
    return `
      <div class="loading-container">
        <div class="spinner"></div>
        <span class="loading-text">Fetching release notes…</span>
      </div>`;
  }

  function renderError(msg) {
    return `
      <div class="error-container">
        <div class="error-icon">⚠</div>
        <div class="error-message">Failed to load release notes</div>
        <div class="error-detail">${escapeHtml(msg)}</div>
      </div>`;
  }

  function renderCard(entry, index) {
    const id = `card-${index}`;
    return `
      <article class="release-card" data-id="${id}" data-title="${escapeAttr(entry.title)}" data-link="${escapeAttr(entry.link)}">
        <div class="card-header">
          <h2 class="card-title">${escapeHtml(entry.title)}</h2>
          <time class="card-date" datetime="${escapeAttr(entry.updated)}">${escapeHtml(entry.display_date)}</time>
        </div>
        <div class="card-content">${entry.content}</div>
        <div class="card-footer">
          <a class="card-link" href="${escapeAttr(entry.link)}" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
            Read full note
          </a>
          <button class="btn-tweet" data-index="${index}" title="Post on X (Twitter)">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
            </svg>
            Post
          </button>
        </div>
      </article>`;
  }

  // ── Card interactions ─────────────────────────────────────────
  function attachCardListeners() {
    document.querySelectorAll(".release-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        // Don't toggle selection when clicking links or tweet button
        if (e.target.closest("a") || e.target.closest(".btn-tweet")) return;
        toggleSelect(card);
      });
    });

    document.querySelectorAll(".btn-tweet").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const card = btn.closest(".release-card");
        tweetAbout(card);
      });
    });
  }

  function toggleSelect(card) {
    const id = card.dataset.id;

    if (selectedCardId === id) {
      card.classList.remove("selected");
      selectedCardId = null;
    } else {
      // Deselect previous
      document.querySelectorAll(".release-card.selected").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      selectedCardId = id;
    }
  }

  // ── Tweet ─────────────────────────────────────────────────────
  function tweetAbout(card) {
    const title = card.dataset.title;
    const link = card.dataset.link;

    const text = `📢 BigQuery Update: ${title}\n\nCheck it out 👇\n${link}\n\n#BigQuery #GoogleCloud #DataEngineering`;

    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, "_blank", "noopener,width=600,height=400");
  }

  // ── Toast ─────────────────────────────────────────────────────
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("visible"), 2500);
  }

  // ── Util ──────────────────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // ── Init ──────────────────────────────────────────────────────
  refreshBtn.addEventListener("click", loadReleases);
  loadReleases();
})();
