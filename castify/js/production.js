// ── PRODUCTION DASHBOARD ──────────────────────────────────

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;
  currentUser = session.user;

  // Display user info
  const email = currentUser.email;
  document.getElementById('user-email').textContent = email;
  document.getElementById('user-initials').textContent = email.substring(0, 2).toUpperCase();

  await Promise.all([loadStats(), loadDashboardDemandes(), loadIntermittents()]);
  loadDemandesPanel();
});

// ── STATS ─────────────────────────────────────────────────

async function loadStats() {
  const { data: intermittents } = await supabase.from('intermittents').select('id, statut');
  const { data: demandes }      = await supabase.from('demandes').select('id, statut');
  const { data: reponses }      = await supabase.from('reponses').select('id, reponse');

  const total   = intermittents?.length || 0;
  const dispo   = intermittents?.filter(i => i.statut === 'disponible').length || 0;
  const attente = reponses?.filter(r => r.reponse === 'en_attente').length || 0;
  const actives = demandes?.filter(d => d.statut === 'en_cours').length || 0;

  document.querySelector('#stat-total  .stat-value').textContent = total;
  document.querySelector('#stat-dispo  .stat-value').textContent = dispo;
  document.querySelector('#stat-attente .stat-value').textContent = attente;
  document.querySelector('#stat-demandes .stat-value').textContent = actives;
}

// ── DASHBOARD DEMANDES (last 3) ───────────────────────────

async function loadDashboardDemandes() {
  const { data } = await supabase
    .from('demandes')
    .select('*, reponses(id, reponse)')
    .order('created_at', { ascending: false })
    .limit(3);

  const el = document.getElementById('dashboard-demandes-list');
  if (!data?.length) { el.innerHTML = '<div class="empty-state"><div class="icon">📋</div><p>Aucune demande pour le moment.</p></div>'; return; }

  el.innerHTML = `<table>
    <thead><tr><th>Projet</th><th>Date</th><th>Profil</th><th>Réponses</th><th>Statut</th></tr></thead>
    <tbody>${data.map(d => demandeRow(d)).join('')}</tbody>
  </table>`;
}

function demandeRow(d) {
  const total  = d.reponses?.length || 0;
  const oui    = d.reponses?.filter(r => r.reponse === 'disponible').length || 0;
  const pct    = total > 0 ? Math.round((oui / total) * 100) : 0;
  return `<tr onclick="openDemandeDetail('${d.id}')" style="cursor:pointer;">
    <td><strong>${d.nom_projet}</strong></td>
    <td>${formatDate(d.date_tournage)}</td>
    <td><span class="tag">${d.profil}</span></td>
    <td>
      <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-muted);">
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
        ${oui}/${total}
      </div>
    </td>
    <td>${statusBadge(d.statut)}</td>
  </tr>`;
}

// ── DEMANDES PANEL ────────────────────────────────────────

async function loadDemandesPanel() {
  const { data } = await supabase
    .from('demandes')
    .select('*, reponses(id, reponse)')
    .order('created_at', { ascending: false });

  const el = document.getElementById('demandes-list');
  if (!data?.length) {
    el.innerHTML = '<div class="empty-state"><div class="icon">📋</div><p>Aucune demande. Créez-en une !</p></div>';
    return;
  }

  el.innerHTML = data.map(d => {
    const total   = d.reponses?.length || 0;
    const oui     = d.reponses?.filter(r => r.reponse === 'disponible').length || 0;
    const attente = d.reponses?.filter(r => r.reponse === 'en_attente').length || 0;
    const non     = d.reponses?.filter(r => r.reponse === 'indisponible').length || 0;
    const pct     = total > 0 ? Math.round((oui / total) * 100) : 0;
    return `<div class="demande-card" onclick="openDemandeDetail('${d.id}')">
      <div class="demande-card-header">
        <div>
          <div class="demande-card-title">🎬 ${d.nom_projet}</div>
          <div class="demande-card-meta">${formatDate(d.date_tournage)} · ${d.lieu || ''} · ${d.profil}</div>
        </div>
        ${statusBadge(d.statut)}
      </div>
      ${d.details ? `<div style="font-size:13px;color:var(--text-muted);">${d.details}</div>` : ''}
      <div class="demande-card-footer">
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-muted);">
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          ${total} réponse${total>1?'s':''}
        </div>
        <span class="badge badge-green"><span class="badge-dot"></span>${oui} oui</span>
        <span class="badge badge-orange"><span class="badge-dot"></span>${attente} en attente</span>
        <span class="badge badge-red"><span class="badge-dot"></span>${non} non</span>
      </div>
    </div>`;
  }).join('');
}

// ── DEMANDE DETAIL MODAL ──────────────────────────────────

async function openDemandeDetail(id) {
  openModal('modal-demande');
  document.getElementById('modal-demande-body').innerHTML = '<div style="padding:20px;color:var(--text-muted);">Chargement...</div>';

  const { data: d } = await supabase
    .from('demandes')
    .select('*, reponses(*, intermittents(prenom, nom, metier))')
    .eq('id', id)
    .single();

  if (!d) return;
  document.getElementById('modal-demande-title').textContent = '🎬 ' + d.nom_projet;

  const reps = d.reponses || [];
  document.getElementById('modal-demande-body').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
      <div><div class="stat-label">Date</div><strong>${formatDate(d.date_tournage)}</strong></div>
      <div><div class="stat-label">Lieu</div><strong>${d.lieu || '—'}</strong></div>
      <div><div class="stat-label">Profil</div><span class="tag">${d.profil}</span></div>
      <div><div class="stat-label">Tarif</div><strong>${d.tarif ? d.tarif + ' €/jour' : '—'}</strong></div>
    </div>
    ${d.details ? `<div style="background:var(--surface2);padding:12px;border-radius:8px;font-size:13px;margin-bottom:20px;color:var(--text-muted);">${d.details}</div>` : ''}
    <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:14px;margin-bottom:12px;">Réponses (${reps.length})</div>
    ${reps.length ? reps.map(r => {
      const p = r.intermittents;
      const av = p ? initials(p.prenom, p.nom) : '?';
      const col = avatarColor(p?.prenom || '');
      return `<div class="response-item">
        <div class="avatar ${col}">${av}</div>
        <div style="flex:1;font-weight:500;font-size:13px;">${p ? p.prenom + ' ' + p.nom : '—'} <span class="tag" style="margin-left:4px;">${p?.metier || ''}</span></div>
        ${repBadge(r.reponse)}
      </div>`;
    }).join('') : '<div style="color:var(--text-muted);font-size:13px;">Aucune réponse pour le moment.</div>'}
    <hr class="divider"/>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal('modal-demande')">Fermer</button>
      <button class="btn btn-primary" onclick="confirmerEquipe('${id}')">Confirmer l'équipe</button>
    </div>`;
}

async function confirmerEquipe(id) {
  await supabase.from('demandes').update({ statut: 'complet' }).eq('id', id);
  toast('✅ Équipe confirmée !');
  closeModal('modal-demande');
  loadDemandesPanel();
  loadDashboardDemandes();
  loadStats();
}

// ── INTERMITTENTS ─────────────────────────────────────────

let intermittentsData = [];

async function loadIntermittents() {
  const { data } = await supabase.from('intermittents').select('*').order('nom');
  intermittentsData = data || [];
  renderIntermittentsTable();
  renderIntermittentsCheckboxes();
}

function renderIntermittentsTable() {
  const el = document.getElementById('intermittents-list');
  if (!intermittentsData.length) {
    el.innerHTML = '<div class="empty-state"><div class="icon">👥</div><p>Aucun intermittent. Ajoutez-en un !</p></div>';
    return;
  }
  el.innerHTML = `<table>
    <thead><tr><th>Nom</th><th>Métier</th><th>Ville</th><th>Statut</th><th>Téléphone</th></tr></thead>
    <tbody>${intermittentsData.map(p => {
      const av  = initials(p.prenom, p.nom);
      const col = avatarColor(p.prenom);
      return `<tr>
        <td><div class="person-cell">
          <div class="avatar ${col}">${av}</div>
          <div class="person-info"><div class="name">${p.prenom} ${p.nom}</div><div class="meta">${p.email}</div></div>
        </div></td>
        <td><span class="tag">${p.metier || '—'}</span></td>
        <td>${p.ville || '—'}</td>
        <td>${statutBadgeInter(p.statut)}</td>
        <td>${p.telephone || '—'}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

function renderIntermittentsCheckboxes() {
  const el = document.getElementById('nd-intermittents-list');
  if (!el) return;
  if (!intermittentsData.length) { el.innerHTML = '<span style="color:var(--text-muted);font-size:13px;">Aucun intermittent dans le vivier.</span>'; return; }
  el.innerHTML = intermittentsData.map(p =>
    `<label class="checkbox-tag" onclick="this.classList.toggle('selected')">
      <input type="checkbox" value="${p.id}" style="display:none;"/>
      ${p.prenom} ${p.nom} <span style="opacity:.6;font-size:10px;">(${p.metier})</span>
    </label>`
  ).join('');
}

function statutBadgeInter(s) {
  if (s === 'disponible')    return `<span class="badge badge-green"><span class="badge-dot"></span>Disponible</span>`;
  if (s === 'indisponible')  return `<span class="badge badge-red"><span class="badge-dot"></span>Indisponible</span>`;
  if (s === 'en_attente')    return `<span class="badge badge-orange"><span class="badge-dot"></span>En attente</span>`;
  return `<span class="badge badge-grey"><span class="badge-dot"></span>Non renseigné</span>`;
}

async function addIntermittent() {
  const prenom = document.getElementById('add-prenom').value.trim();
  const nom    = document.getElementById('add-nom').value.trim();
  const email  = document.getElementById('add-email').value.trim();
  const tel    = document.getElementById('add-tel').value.trim();
  const metier = document.getElementById('add-metier').value;
  const ville  = document.getElementById('add-ville').value.trim();
  const notes  = document.getElementById('add-notes').value.trim();
  const msg    = document.getElementById('add-message');

  if (!prenom || !nom || !email) return showMsg(msg, 'Prénom, nom et email sont obligatoires.', 'error');

  const { error } = await supabase.from('intermittents').insert({
    prenom, nom, email, telephone: tel, metier, ville, notes, statut: 'non_renseigne'
  });

  if (error) return showMsg(msg, '❌ Erreur : ' + error.message, 'error');

  toast('👤 Intermittent ajouté !');
  closeModal('modal-add');
  ['add-prenom','add-nom','add-email','add-tel','add-ville','add-notes'].forEach(id => document.getElementById(id).value = '');
  await loadIntermittents();
  loadStats();
}

// ── CRÉER UNE DEMANDE ────────────────────────────────────

async function createDemande() {
  const projet  = document.getElementById('nd-projet').value.trim();
  const date    = document.getElementById('nd-date').value;
  const heure   = document.getElementById('nd-heure').value;
  const lieu    = document.getElementById('nd-lieu').value.trim();
  const type    = document.getElementById('nd-type').value;
  const profil  = document.getElementById('nd-profil').value;
  const nb      = document.getElementById('nd-nb').value;
  const tarif   = document.getElementById('nd-tarif').value;
  const details = document.getElementById('nd-details').value.trim();
  const msg     = document.getElementById('nd-message');

  if (!projet || !date || !lieu || !profil) return showMsg(msg, 'Veuillez remplir les champs obligatoires (*).', 'error');

  // Récupérer les intermittents sélectionnés
  const selected = [...document.querySelectorAll('#nd-intermittents-list .checkbox-tag.selected input')]
    .map(i => i.value);

  if (!selected.length) return showMsg(msg, 'Sélectionnez au moins un intermittent.', 'error');

  const btn = document.getElementById('send-btn');
  btn.disabled = true; btn.textContent = 'Envoi...';

  // Créer la demande
  const { data: demande, error } = await supabase.from('demandes').insert({
    nom_projet: projet, date_tournage: date, heure_debut: heure,
    lieu, type_production: type, profil, nb_personnes: parseInt(nb),
    tarif: tarif ? parseInt(tarif) : null, details,
    statut: 'en_cours', created_by: currentUser.id
  }).select().single();

  if (error) {
    showMsg(msg, '❌ Erreur : ' + error.message, 'error');
    btn.disabled = false; btn.textContent = '📨 Envoyer la demande';
    return;
  }

  // Créer les réponses (en attente) pour chaque intermittent sélectionné
  const reponses = selected.map(id => ({
    demande_id: demande.id,
    intermittent_id: id,
    reponse: 'en_attente'
  }));
  await supabase.from('reponses').insert(reponses);

  toast('✅ Demande envoyée !');
  btn.disabled = false; btn.textContent = '📨 Envoyer la demande';
  showMsg(msg, '✅ Demande créée avec succès !', 'success');

  // Reset form
  ['nd-projet','nd-lieu','nd-tarif','nd-details'].forEach(id => document.getElementById(id).value = '');
  document.querySelectorAll('#nd-intermittents-list .checkbox-tag').forEach(t => t.classList.remove('selected'));

  await loadDemandesPanel();
  await loadDashboardDemandes();
  await loadStats();
  showPanel('demandes');
}
