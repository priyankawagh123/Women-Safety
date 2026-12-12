/* ==========================================================================
   SafeHer — Safety News & Community Updates Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const { escapeHtml, showToast } = window.WSApp;

  const newsForm = document.getElementById('newsForm');
  const dateInput = document.getElementById('date');
  const newsDisplay = document.getElementById('newsDisplay');
  const newsSearch = document.getElementById('newsSearch');
  const newsListEl = document.getElementById('news-list');

  // Default date input to today
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  function getUploadedNews() {
    try {
      return JSON.parse(localStorage.getItem('uploadedNews')) || [];
    } catch {
      return [];
    }
  }

  function saveUploadedNews(list) {
    localStorage.setItem('uploadedNews', JSON.stringify(list));
  }

  function safeExternalUrl(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
    } catch {}
    return null;
  }

  function displayUploadedNews() {
    const query = (newsSearch.value || '').toLowerCase().trim();
    const list = getUploadedNews().filter((item) => {
      if (!query) return true;
      return (item.title || '').toLowerCase().includes(query) ||
        (item.content || '').toLowerCase().includes(query) ||
        (item.category || '').toLowerCase().includes(query);
    });

    newsDisplay.innerHTML = '';
    if (list.length === 0) {
      newsDisplay.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:1rem;">No community updates yet. Use the form to post a safety advisory.</p>`;
      return;
    }

    list.forEach((news, idx) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.style.background = 'var(--bg)';
      card.style.boxShadow = 'none';
      const validLink = news.link ? safeExternalUrl(news.link) : null;

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.4rem;">
          <div>
            <span class="badge badge-primary" style="margin-bottom:0.35rem;">${escapeHtml(news.category || 'Safety Advisory')}</span>
            <h3 style="font-size:1.05rem;">${escapeHtml(news.title)}</h3>
          </div>
          <div style="display:flex;align-items:center;gap:0.4rem;">
            <small style="color:var(--text-muted);">${escapeHtml(news.date)}</small>
            <button type="button" class="btn btn-sm btn-secondary" data-del-news="${idx}" aria-label="Delete article">🗑️</button>
          </div>
        </div>
        <p style="color:var(--text-muted);font-size:0.93rem;">${escapeHtml(news.content)}</p>
        ${validLink ? `<div style="margin-top:0.6rem;"><a href="${escapeHtml(validLink)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline">Read Source ↗</a></div>` : ''}
      `;

      card.querySelector('[data-del-news]').addEventListener('click', () => {
        const all = getUploadedNews();
        const targetIdx = news.id ? all.findIndex((n) => n.id === news.id) : idx;
        if (targetIdx > -1) {
          all.splice(targetIdx, 1);
          saveUploadedNews(all);
          displayUploadedNews();
          showToast('Article removed.', 'info');
        }
      });

      newsDisplay.appendChild(card);
    });
  }

  newsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('title').value.trim();
    const category = document.getElementById('category').value;
    const content = document.getElementById('content').value.trim();
    const date = dateInput.value;
    const link = document.getElementById('sourceLink').value.trim();

    if (!title || !content || !date) {
      showToast('Please fill out title, date, and details.', 'error');
      return;
    }

    const newsItem = { id: Date.now(), title, category, content, date, link };
    const list = getUploadedNews();
    list.unshift(newsItem);
    saveUploadedNews(list);

    newsForm.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
    displayUploadedNews();
    showToast('Safety update published!', 'success');
  });

  newsSearch.addEventListener('input', displayUploadedNews);

  // Featured curated headlines
  const curatedHeadlines = [
    {
      title: 'Pune Bus Stand Safety Incident — Public Transit Vigilance Report',
      tag: 'Transit Safety',
      link: 'https://youtu.be/ccVjvcnG_lI?si=DIZMk0NDmcII95cO'
    },
    {
      title: 'Nashik Kidnapping Case — Importance of Immediate 112 Reporting',
      tag: 'Case Report',
      link: 'https://youtu.be/7HTRbyaMfqk?si=aZkOdr0cZWAq43ZR'
    },
    {
      title: 'Haryana Highway Safety Alert — Commute & Ride Verification',
      tag: 'Commute Alert',
      link: 'https://youtu.be/ueiOZfUUNYM?si=xweTgemFRfcVStHw'
    },
    {
      title: 'Dial 112 & 1091: How Emergency Response Support System Works Across India',
      tag: 'Awareness',
      link: 'https://112.gov.in/'
    }
  ];

  curatedHeadlines.forEach((article) => {
    const li = document.createElement('li');
    li.className = 'contact-item';
    li.innerHTML = `
      <div class="contact-info">
        <div class="contact-name">${escapeHtml(article.title)}</div>
        <div class="contact-meta"><span class="badge">${escapeHtml(article.tag)}</span></div>
      </div>
      <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline">Watch / Read ↗</a>
    `;
    newsListEl.appendChild(li);
  });

  displayUploadedNews();
});
