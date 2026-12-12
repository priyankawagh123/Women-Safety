/* ==========================================================================
   SafeHer — Safety Video Sharing Page
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const { escapeHtml, showToast } = window.WSApp;

  const form = document.getElementById('safetyVideoForm');
  const input = document.getElementById('videoLinkInput');
  const videoList = document.getElementById('videoList');

  function convertToEmbedURL(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.replace(/^www\./, '');

      if (host === 'youtube.com' || host === 'm.youtube.com') {
        if (parsed.pathname === '/watch') {
          const v = parsed.searchParams.get('v');
          if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
        }
        if (parsed.pathname.startsWith('/shorts/')) {
          const id = parsed.pathname.split('/shorts/')[1]?.split('/')[0];
          if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
        }
      } else if (host === 'youtu.be') {
        const id = parsed.pathname.slice(1).split('/')[0];
        if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
      } else if (host === 'vimeo.com') {
        const id = parsed.pathname.slice(1).split('/')[0];
        if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
      }
    } catch {
      return null;
    }
    return null;
  }

  function getLinks() {
    try {
      return JSON.parse(localStorage.getItem('safetyVideos')) || [];
    } catch {
      return [];
    }
  }

  function displayVideos() {
    const links = getLinks();
    videoList.innerHTML = '';

    if (links.length === 0) {
      videoList.innerHTML = `<p style="color:var(--text-muted);">No videos shared yet. Paste a YouTube or Vimeo link above to add one.</p>`;
      return;
    }

    links.forEach((link, idx) => {
      const embedUrl = convertToEmbedURL(link);
      if (!embedUrl) return;

      const card = document.createElement('article');
      card.className = 'video-card';
      card.innerHTML = `
        <iframe class="video-frame" src="${escapeHtml(embedUrl)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        <div class="video-card-body">
          <div class="btn-group">
            <a href="${escapeHtml(link)}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">Open Original ↗</a>
            <button type="button" class="btn btn-sm btn-outline" data-del="${idx}">Remove</button>
          </div>
        </div>
      `;
      card.querySelector('[data-del]').addEventListener('click', () => {
        const next = getLinks();
        next.splice(idx, 1);
        localStorage.setItem('safetyVideos', JSON.stringify(next));
        displayVideos();
        showToast('Video removed.', 'info');
      });
      videoList.appendChild(card);
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const link = input.value.trim();
    if (!convertToEmbedURL(link)) {
      showToast('Please enter a valid YouTube, Shorts, or Vimeo link.', 'error');
      return;
    }
    const links = getLinks();
    links.unshift(link);
    localStorage.setItem('safetyVideos', JSON.stringify(links));
    input.value = '';
    displayVideos();
    showToast('Safety video added!', 'success');
  });

  displayVideos();
});
