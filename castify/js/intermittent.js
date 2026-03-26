// ── INTERMITTENT PORTAL ───────────────────────────────────

let myProfile = null;
let calState  = {};

document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const email = session.user.email;

  // Load profile
  const { data: profil } = await supabase
    .from('intermittents')
    .select('*')
    .eq('email', email)
    .single();

  myProfile = profil;

  if (profil) {
    const name = profil.prenom + ' ' + profil.nom;
    document.getElementById('user-name-display').textContent = name;
    document.getElementById('user-initials').textContent = initials(profil.prenom, profil.nom);
    document.getElementById('hero-name').textContent = 'Bonjour, ' + profil.prenom + ' !';
    fillProfilForm(profil);
  } else {
    document.getElementById('hero-name').textContent = 'Bonjour !';
    document.getElementById('user-name-display').textContent = email;
    document.getElementById('user-initials').textContent = email.substring(0, 2).toUpperCase();
  }

  await loadMyDemandes();
  buildCalendar();
});

// ── MES DEMANDES ─────────────────────────────────────────

async function loadMyDemandes() {
  if (!myProfile) return;

  const { data } = await supabase
    .from('reponses')
    .select('*, demandes(nom_projet, date_tournage, heure_debut, lieu, profil, tarif, details, type_production)')
    .eq('intermittent_id', myProfile.id)
    .order('created_at', { ascending: false });

  const pending  = document.getElementById('demandes-pending');
  const answered = document.getElementById('demandes-answered');

  const enAttente  = data?.filter(r => r.reponse === 'en_attente')  || [];
  const repondues  = data?.filter(r => r.reponse !== 'en_attente') || [];

  // En attente
  if (!enAttente.length) {
    pending.innerHTML = '<div class="empty-state"><div class="icon">🎉</div><p>Aucune demande en attente.</p></div>';
  } else {
    document.getElementById('hero-sub').textContent =
      `Vous avez ${enAttente.length} demande${enAttente.length > 1 ? 's' : ''} en attente de réponse.`;

    pending.innerHTML = enAttente.map(r => {
      const d = r.demandes;
      return `<div class="notif-card" id="rep-${r.id}">
        <div class="notif-icon">🎬</div>
        <div style="flex:1;">
          <div class="notif-title">${d?.nom_projet || '—'}</div>
          <div class="notif-meta">
            📅 ${formatDate(d?.date_tournage)}${d?.heure_debut ? ' · ' + d.heure_debut : ''}
            ${d?.lieu ? ' · ' + d.lieu : ''}
            ${d?.profil ? ' · ' + d.profil : ''}
            ${d?.tarif ? ' · ' + d.tarif + ' €/jour' : ''}
          </div>
          ${d?.details ? `<div style="font-size:12px;margin-top:6px;color:var(--text-muted);">${d.details}</div>` : ''}
          <div class="notif-actions">
            <button class="btn btn-accept"  onclick="repondre('${r.id}', 'disponible')">✓ Je suis disponible</button>
            <button class="btn btn-decline" onclick="repondre('${r.id}', 'indisponible')">✗ Je suis indisponible</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  // Répondues
  if (!repondues.length) {
    answered.innerHTML = '<div style="color:var(--text-muted);font-size:13px;padding:8px 0;">Aucune réponse récente.</div>';
  } else {
    answered.innerHTML = repondues.slice(0, 5).map(r => {
      const d   = r.demandes;
      const ico = r.reponse === 'disponible' ? '✅' : '❌';
      return `<div class="response-item">
        <div style="font-size:18px;">${ico}</div>
        <div style="flex:1;font-size:13px;font-weight:500;">${d?.nom_projet || '—'}</div>
        ${repBadge(r.reponse)}
        <div style="font-size:11px;color:var(--text-muted);">${formatDate(r.updated_at)}</div>
      </div>`;
    }).join('');
  }
}

async function repondre(reponseId, rep) {
  const card = document.getElementById('rep-' + reponseId);

  const { error } = await supabase
    .from('reponses')
    .update({ reponse: rep, updated_at: new Date().toISOString() })
    .eq('id', reponseId);

  if (error) { toast('❌ Erreur', 'error'); return; }

  // Update intermittent statut
  if (myProfile) {
    await supabase.from('intermittents')
      .update({ statut: rep === 'disponible' ? 'disponible' : 'indisponible' })
      .eq('id', myProfile.id);
  }

  if (card) {
    card.querySelector('.notif-actions').innerHTML = repBadge(rep);
    card.style.borderLeft = rep === 'disponible'
      ? '3px solid var(--green)' : '3px solid var(--red)';
  }
  toast(rep === 'disponible' ? '✓ Disponibilité confirmée !' : '✗ Indisponibilité signalée.', rep === 'disponible' ? 'green' : 'error');
  await loadMyDemandes();
}

// ── CALENDRIER ───────────────────────────────────────────

function buildCalendar() {
  const now      = new Date();
  const year     = now.getFullYear();
  const month    = now.getMonth();
  const days     = new Date(year, month + 1, 0).getDate();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7; // lundi = 0
  const labels   = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
  const monthName = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  // Header
  const hdr = document.getElementById('cal-header');
  hdr.innerHTML = labels.map(l => `<div>${l}</div>`).join('');

  // Titre du mois
  const title = document.querySelector('#panel-disponibilites .card-title');
  if (title) title.textContent = `📅 Mes disponibilités — ${monthName}`;

  // Grid
  const grid = document.getElementById('cal-grid');
  let html = '';
  for (let i = 0; i < firstDay; i++) html += `<div class="avail-day empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const key   = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const state = calState[key] || '';
    const dayIdx = (firstDay + d - 1) % 7;
    html += `<div class="avail-day ${state}" onclick="toggleDay(this,'${key}')" title="${labels[dayIdx]} ${d}">
      <div class="day-num">${d}</div>
    </div>`;
  }
  grid.innerHTML = html;
}

function toggleDay(el, key) {
  if (el.classList.contains('available'))        { el.classList.replace('available', 'unavailable'); calState[key] = 'unavailable'; }
  else if (el.classList.contains('unavailable')) { el.classList.remove('unavailable');               calState[key] = ''; }
  else                                           { el.classList.add('available');                    calState[key] = 'available'; }
}

async function saveDispos() {
  if (!myProfile) return;
  const dispos = Object.entries(calState)
    .filter(([, v]) => v !== '')
    .map(([date, etat]) => ({ intermittent_id: myProfile.id, date, etat }));

  // Upsert
  if (dispos.length) {
    await supabase.from('disponibilites').upsert(dispos, { onConflict: 'intermittent_id,date' });
  }
  toast('📅 Disponibilités enregistrées !');
}

// ── PROFIL ───────────────────────────────────────────────

function fillProfilForm(p) {
  document.getElementById('profil-prenom').value = p.prenom || '';
  document.getElementById('profil-nom').value    = p.nom    || '';
  document.getElementById('profil-tel').value    = p.telephone || '';
  document.getElementById('profil-ville').value  = p.ville  || '';
  document.getElementById('profil-tarif').value  = p.tarif  || '';
  document.getElementById('profil-notes').value  = p.notes  || '';
  const sel = document.getElementById('profil-metier');
  if (sel) [...sel.options].forEach(o => { if (o.value === p.metier) o.selected = true; });
}

async function saveProfil() {
  const msg = document.getElementById('profil-message');
  const data = {
    prenom:    document.getElementById('profil-prenom').value.trim(),
    nom:       document.getElementById('profil-nom').value.trim(),
    telephone: document.getElementById('profil-tel').value.trim(),
    ville:     document.getElementById('profil-ville').value.trim(),
    metier:    document.getElementById('profil-metier').value,
    tarif:     document.getElementById('profil-tarif').value || null,
    notes:     document.getElementById('profil-notes').value.trim(),
  };

  let error;
  if (myProfile) {
    ({ error } = await supabase.from('intermittents').update(data).eq('id', myProfile.id));
  } else {
    // Nouveau profil
    const { data: { user } } = await supabase.auth.getUser();
    ({ error } = await supabase.from('intermittents').insert({ ...data, email: user.email, statut: 'non_renseigne' }));
  }

  if (error) return showMsg(msg, '❌ Erreur : ' + error.message, 'error');
  showMsg(msg, '✅ Profil enregistré !', 'success');
  toast('✅ Profil mis à jour !');
}
