/* ==========================================================================
   SafeHer — Self-Defense & Safety Videos Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const { escapeHtml, showToast } = window.WSApp;

  const videoForm = document.getElementById('videoForm');
  const videoTitleInput = document.getElementById('videoTitle');
  const videoInput = document.getElementById('videoInput');
  const videoCategoryInput = document.getElementById('videoCategory');
  const container = document.getElementById('videoContainer');

  const DEFAULT_VIDEOS = [
    {
      id: 'def-1',
      title: '5 Essential Self-Defense Techniques Everyone Should Know',
      category: 'Self-Defense',
      url: 'https://www.youtube.com/watch?v=T7aNSRoDCmg',
      builtin: true
    },
    {
      id: 'def-2',
      title: 'Situational Awareness & Personal Safety Habits',
      category: 'Awareness',
      url: 'https://www.youtube.com/watch?v=KVpxP3ZZtAc',
      builtin: true
    }
  ];

  function parseVideoEmbed(rawUrl) {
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
        if (parsed.pathname.startsWith('/embed/')) {
          return parsed.href;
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

  function getStoredVideos() {
    try {
      const raw = JSON.parse(localStorage.getItem('videoLinks')) || [];
      return raw.map((item, idx) => {
        if (typeof item === 'string') {
          return { id: `legacy-${idx}`, title: 'Saved Safety Video', category: 'Self-Defense', url: item };
        }
        return item;
      });
    } catch {
      return [];
    }
  }

  function saveStoredVideos(list) {
    localStorage.setItem('videoLinks', JSON.stringify(list));
  }

  function displayVideos() {
    const userVideos = getStoredVideos();
    const allVideos = [...userVideos, ...DEFAULT_VIDEOS];
    container.innerHTML = '';

    allVideos.forEach((video) => {
      const embedUrl = parseVideoEmbed(video.url);
      if (!embedUrl) return;

      const card = document.createElement('article');
      card.className = 'video-card';
      card.innerHTML = `
        <iframe
          class="video-frame"
          src="${escapeHtml(embedUrl)}"
          title="${escapeHtml(video.title || 'Safety tutorial video')}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          loading="lazy"
        ></iframe>
        <div class="video-card-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <span class="badge badge-primary">${escapeHtml(video.category || 'Self-Defense')}</span>
            ${video.builtin ? '<span class="badge">Featured</span>' : ''}
          </div>
          <h3 style="font-size:1rem;">${escapeHtml(video.title || 'Self-Defense Tutorial')}</h3>
          <div class="btn-group" style="margin-top:auto;padding-top:0.4rem;">
            <a href="${escapeHtml(video.url)}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">Open Link ↗</a>
            ${!video.builtin ? `<button type="button" class="btn btn-sm btn-outline" data-del-vid="${escapeHtml(video.id)}">Remove</button>` : ''}
          </div>
        </div>
      `;

      const delBtn = card.querySelector('[data-del-vid]');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          const updated = getStoredVideos().filter((v) => v.id !== video.id);
          saveStoredVideos(updated);
          displayVideos();
          showToast('Video removed from your library.', 'info');
        });
      }

      container.appendChild(card);
    });
  }

  videoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = videoInput.value.trim();
    const title = videoTitleInput.value.trim() || 'Community Safety Video';
    const category = videoCategoryInput.value;

    if (!parseVideoEmbed(url)) {
      showToast('Please enter a valid YouTube, YouTube Shorts, or Vimeo URL.', 'error');
      return;
    }

    const list = getStoredVideos();
    list.unshift({
      id: `vid-${Date.now()}`,
      title,
      category,
      url,
      builtin: false
    });
    saveStoredVideos(list);

    videoForm.reset();
    displayVideos();
    showToast('Video added to library!', 'success');
  });

  displayVideos();
});
