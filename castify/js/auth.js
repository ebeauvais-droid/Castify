// ── AUTH ──────────────────────────────────────────────────

async function sendMagicLink() {
  const email = document.getElementById('email-input').value.trim();
  const btn   = document.getElementById('login-btn');
  const msg   = document.getElementById('auth-message');

  if (!email) return showMsg(msg, 'Veuillez entrer votre adresse email.', 'error');

  btn.disabled = true;
  btn.textContent = 'Envoi en cours...';

  // Determine redirect based on user type
  const redirectTo = isProductionUser(email)
    ? `${location.origin}/pages/production.html`
    : `${location.origin}/pages/intermittent.html`;

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo }
  });

  if (error) {
    showMsg(msg, '❌ Erreur : ' + error.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Recevoir le lien de connexion';
  } else {
    showMsg(msg, '✅ Lien envoyé ! Vérifiez votre boîte mail (et les spams).', 'success');
    btn.textContent = 'Lien envoyé ✓';
  }
}

// ── SESSION CHECK ─────────────────────────────────────────

async function requireAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.href = '/index.html';
    return null;
  }
  return session;
}

async function logout() {
  await supabase.auth.signOut();
  window.location.href = '/index.html';
}

// ── NAVIGATION ────────────────────────────────────────────

const panelConfig = {
  'dashboard':        { title: 'Tableau de bord',    sub: 'Vue d\'ensemble' },
  'demandes':         { title: 'Demandes',             sub: 'Historique des demandes' },
  'nouvelle-demande': { title: 'Nouvelle demande',    sub: 'Envoyer une demande de disponibilité' },
  'intermittents':    { title: 'Intermittents',        sub: 'Gérez votre vivier' },
  'notifications':    { title: 'Mes demandes',         sub: 'Répondez aux demandes de disponibilité' },
  'disponibilites':   { title: 'Mes disponibilités',  sub: 'Gérez votre calendrier' },
  'profil':           { title: 'Mon profil',           sub: 'Vos informations personnelles' },
};

function showPanel(key) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const panel = document.getElementById('panel-' + key);
  if (panel) panel.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(n => {
    if (n.dataset.panel === key) n.classList.add('active');
  });

  const cfg = panelConfig[key];
  if (cfg) {
    const t = document.getElementById('topbar-title');
    const s = document.getElementById('topbar-sub');
    if (t) t.textContent = cfg.title;
    if (s) s.textContent = cfg.sub;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-item[data-panel]').forEach(item => {
    item.addEventListener('click', () => showPanel(item.dataset.panel));
  });
});

// ── MODAL ─────────────────────────────────────────────────

function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.add('hidden');
  }
});

// ── TOAST ─────────────────────────────────────────────────

function toast(msg, type = 'success') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.style.background = type === 'error' ? 'var(--red)' : type === 'green' ? 'var(--green)' : 'var(--accent)';
  t.style.color = type === 'error' ? '#fff' : '#000';
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3000);
}

// ── UTILS ─────────────────────────────────────────────────

function showMsg(el, msg, type) {
  el.textContent = msg;
  el.className = 'auth-message ' + type;
}

function avatarColor(name) {
  const colors = ['av-a','av-b','av-c','av-d','av-e','av-f'];
  const i = (name?.charCodeAt(0) || 0) % colors.length;
  return colors[i];
}

function initials(prenom, nom) {
  return ((prenom?.[0] || '') + (nom?.[0] || '')).toUpperCase();
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusBadge(status) {
  const map = {
    'en_cours':   ['badge-orange', 'En cours'],
    'complet':    ['badge-accent',  'Complet'],
    'annule':     ['badge-red',     'Annulé'],
    'en_attente': ['badge-grey',    'En attente'],
  };
  const [cls, label] = map[status] || ['badge-grey', status];
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${label}</span>`;
}

function repBadge(rep) {
  if (rep === 'disponible')    return `<span class="badge badge-green"><span class="badge-dot"></span>Disponible</span>`;
  if (rep === 'indisponible')  return `<span class="badge badge-red"><span class="badge-dot"></span>Indisponible</span>`;
  return `<span class="badge badge-orange"><span class="badge-dot"></span>En attente</span>`;
}
