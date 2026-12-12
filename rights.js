/* ==========================================================================
   SafeHer — Legal Rights Explorer
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const { escapeHtml } = window.WSApp;

  const RIGHTS_DATA = [
    {
      category: 'female',
      tag: 'Workplace Protection',
      title: 'Sexual Harassment of Women at Workplace (POSH) Act (2013)',
      summary: 'Protects women from unwelcome sexual behavior at any workplace (organized or unorganized) and mandates an Internal Complaints Committee (ICC) for organizations with 10+ employees.',
      action: 'File a written complaint to the ICC within 3 months of the incident, or approach the Local Complaints Committee (LCC) at the district level.'
    },
    {
      category: 'female',
      tag: 'Domestic Protection',
      title: 'Protection of Women from Domestic Violence Act (2005)',
      summary: 'Provides immediate civil remedies and protection against physical, emotional, verbal, sexual, and economic abuse in domestic relationships.',
      action: 'Contact a Protection Officer, call 181, or approach the nearest Magistrate for a Protection Order, Residence Order, or Monetary Relief.'
    },
    {
      category: 'female',
      tag: 'Anti-Dowry Law',
      title: 'Dowry Prohibition Act (1961)',
      summary: 'Giving, taking, or demanding dowry directly or indirectly is a cognizable, non-bailable criminal offense punishable with imprisonment and fines.',
      action: 'Report dowry harassment immediately to the nearest Women Police Station or call Women Helpline 1091.'
    },
    {
      category: 'female',
      tag: 'Police Procedure',
      title: 'Right to Privacy During Statement & No Night Arrest',
      summary: 'Women cannot be arrested after sunset and before sunrise except in exceptional cases with prior judicial magistrate permission, and statements in harassment cases should be recorded by a woman officer.',
      action: 'Politely insist on recording statements in a safe, private setting or in the presence of a female officer/counsel.'
    },
    {
      category: 'male',
      tag: 'Legal Safeguard',
      title: 'Protection Against Misuse of Section 498A / BNSS Safeguards',
      summary: 'Supreme Court guidelines require preliminary inquiry and safeguards against arbitrary arrest in matrimonial disputes, allowing falsely accused individuals to seek anticipatory bail or quashing.',
      action: 'Preserve chats, call logs, and financial records; consult a lawyer for anticipatory bail or petitioning the High Court.'
    },
    {
      category: 'male',
      tag: 'Defamation & False Complaints',
      title: 'Remedies Against Malicious or False Allegations',
      summary: 'Filing knowingly false criminal charges or fabricating evidence is a punishable offense; victims of malicious prosecution can pursue counter-action and approach the Human Rights Commission.',
      action: 'Document all alibis and digital evidence immediately and file a complaint for false evidence or defamation after clearance.'
    },
    {
      category: 'male',
      tag: 'Workplace Fairness',
      title: 'Equal Opportunity & Workplace Harassment Redressal',
      summary: 'Employees facing workplace bullying, discrimination, or unfair termination are protected under labor laws and company grievance policies.',
      action: 'Escalate formally to HR with written timestamps, or approach the Labour Commissioner for statutory violations.'
    },
    {
      category: 'general',
      tag: 'Immediate Filing',
      title: 'Right to Zero FIR (File at Any Police Station)',
      summary: 'Any police station is legally obligated to register your First Information Report (FIR) regardless of where the crime occurred, and then transfer it to the appropriate jurisdiction.',
      action: 'Ask for a free copy of the FIR; if refused, escalate to the Superintendent of Police or file online via state citizen portals.'
    },
    {
      category: 'general',
      tag: 'Cyber Safety',
      title: 'IT Act Protections Against Stalking, Morphing & Online Abuse',
      summary: 'Non-consensual sharing of private images, cyberstalking, impersonation, and online blackmail are serious criminal offenses under the Information Technology Act and criminal law.',
      action: 'Take screenshots with URLs/timestamps, call 1930 immediately for financial/cyber fraud, or report at cybercrime.gov.in.'
    },
    {
      category: 'general',
      tag: 'Legal Access',
      title: 'Right to Free Legal Aid (NALSA)',
      summary: 'Women, children, and eligible citizens are entitled to free legal representation and advice through District & State Legal Services Authorities.',
      action: 'Call the National Legal Services Authority helpline at 15100 or visit the nearest District Court Legal Aid Clinic.'
    }
  ];

  let activeCategory = 'female';
  const rightsList = document.getElementById('rightsList');
  const searchInput = document.getElementById('rightsSearch');
  const tabButtons = document.querySelectorAll('.tab-btn[data-category]');

  function renderRights() {
    const query = (searchInput.value || '').toLowerCase().trim();
    const filtered = RIGHTS_DATA.filter((item) => {
      const catOk = activeCategory === 'all' || item.category === activeCategory;
      const searchOk = !query ||
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query) ||
        item.tag.toLowerCase().includes(query) ||
        item.action.toLowerCase().includes(query);
      return catOk && searchOk;
    });

    rightsList.innerHTML = '';
    if (filtered.length === 0) {
      rightsList.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:1.5rem;">No matching laws found. Try another keyword or switch to "View All".</p>`;
      return;
    }

    filtered.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.style.background = 'var(--bg)';
      card.style.boxShadow = 'none';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.45rem;">
          <h3 style="font-size:1.08rem;">${escapeHtml(item.title)}</h3>
          <span class="badge badge-primary">${escapeHtml(item.tag)}</span>
        </div>
        <p style="color:var(--text-muted);font-size:0.94rem;margin-bottom:0.75rem;">${escapeHtml(item.summary)}</p>
        <div style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-sm);padding:0.7rem 0.9rem;font-size:0.88rem;">
          <strong>How to Act:</strong> ${escapeHtml(item.action)}
        </div>
      `;
      rightsList.appendChild(card);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabButtons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      activeCategory = btn.getAttribute('data-category');
      renderRights();
    });
  });

  searchInput.addEventListener('input', renderRights);
  renderRights();
});
