// ─────────────────────────────────────────────
// MISSION.JS — CRUD missions terrain
// ─────────────────────────────────────────────

function openMission() {
  document.getElementById('mission-screen').classList.add('open');
  // Si on vient d'un devis, aller directement au formulaire vide pré-rempli
  if (window._devisToMission) {
    currentMissionIdx = null;
    missionView = 'form';
  }
  renderMissionScreen();
}

function closeMission() {
  document.getElementById('mission-screen').classList.remove('open');
  window._devisToMission = null;
}

function renderMissionScreen() {
  var body = document.getElementById('mission-body');
  if (missionView === 'form') renderMissionForm(body);
  else if (missionView === 'feuille_visite') renderFeuilleVisite(body);
  else if (missionView === 'dpe') renderDPEScreen(body);
  else if (missionView === 'calendar') renderMissionCalendar(body);
  else renderMissionList(body);
}

var _missionsFilter = '';

function renderMissionList(body) {
  var sorted = missions.slice().reverse();
  if (_missionsFilter) {
    var _mf = _missionsFilter.toUpperCase();
    sorted = sorted.filter(function(m) {
      return ((m.nom||'') + ' ' + (m.prenom||'') + ' ' + (m.societe||'')).toUpperCase().includes(_mf)
          || (m.adresse||'').toUpperCase().includes(_mf);
    });
  }
  body.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:8px">
      <button onclick="newMission()" style="flex:1;padding:14px;border-radius:12px;border:none;background:linear-gradient(135deg,#E8650A,#F4A261);color:#fff;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit">➕ Nouvelle mission</button>
      <button onclick="missionView='calendar';renderMissionScreen()" style="padding:14px 16px;border-radius:12px;border:1.5px solid #E2E5F0;background:#fff;color:#6B7280;font-size:18px;cursor:pointer" title="Vue calendrier">📅</button>
    </div>
    <input type="text" data-search="1" placeholder="🔍 Rechercher un client, une adresse..." value="${_missionsFilter.replace(/"/g,'&quot;')}" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:12px"/>
    ${sorted.length === 0 ? '<div style="text-align:center;padding:40px;color:#6B7280;font-size:14px">' + (_missionsFilter ? 'Aucun résultat pour "' + _missionsFilter + '"' : 'Aucune mission enregistrée') + '</div>' : ''}
    ${sorted.map(function(m, i) {
      var realIdx = missions.indexOf(m);
      return `
        <div class="mission-card" onclick="editMission(${realIdx})">
          <div class="mission-card-title">${m.societe ? m.societe+' — ' : ''}${m.nom||'Sans nom'} ${m.prenom||''}${m.tel ? ' — <a href="tel:'+m.tel+'" onclick="event.stopPropagation()" style="color:#059669;font-weight:600;font-size:13px;text-decoration:none">📞 '+m.tel+'</a>' : ''}</div>
          <div class="mission-card-sub">📍 ${m.adresse||'Adresse non renseignée'}</div>
          <div class="mission-card-sub">🏠 ${m.typeBien||'-'} • ${m.date||'-'}</div>
          ${m.devis_ref ? '<div class="mission-card-sub" style="color:#059669;font-weight:600">📄 Devis réf. ' + m.devis_ref + '</div>' : ''}
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            ${(m.diags||[]).map(function(d) {
              var isTravel = d === 'Frais déplacement';
              var _dk = document.body.classList.contains('dark');
              return '<span style="font-size:10px;padding:2px 8px;border-radius:999px;background:'
                + (isTravel ? (_dk ? 'rgba(252,211,77,0.22)' : '#FEF3C718') : (_dk ? 'rgba(82,183,136,0.22)' : '#2D6A4F18'))
                + ';color:' + (isTravel ? (_dk ? '#FCD34D' : '#B45309') : (_dk ? '#95D5B2' : '#2D6A4F'))
                + ';font-weight:600">' + d + '</span>';
            }).join('')}
          </div>
        </div>`;
    }).join('')}`;

  var _si = body.querySelector('input[data-search]');
  if (_si) {
    _si.addEventListener('input', function() { _missionsFilter = this.value; renderMissionList(body); });
    if (_missionsFilter) { _si.focus(); var _l = _missionsFilter.length; _si.setSelectionRange(_l, _l); }
  }
}

function newMission() {
  currentMissionIdx = null;
  window._missionLocked = false; // Mode édition direct pour une nouvelle mission
  missionView = 'form';
  renderMissionScreen();
}

function editMission(idx) {
  currentMissionIdx = idx;
  window._devisToMission = null; // On édite une mission existante, pas de pré-remplissage
  window._missionLocked = true;  // Mode lecture seule par défaut — clic cadenas pour modifier
  missionView = 'form';
  renderMissionScreen();
}

function _toggleMissionLock() {
  window._missionLocked = false;
  renderMissionScreen();
}

function renderMissionForm(body) {
  // ── Pré-remplissage depuis un devis si applicable ──
  var src = (currentMissionIdx === null && window._devisToMission) ? window._devisToMission : null;
  var m   = currentMissionIdx !== null ? (missions[currentMissionIdx] || {}) : {};

  if (src) {
    // Pré-remplir depuis le devis
    m = {
      societe:              src.client_societe|| '',
      nom:                  src.client_nom   || '',
      prenom:               src.client_prenom|| '',
      tel:                  src.client_tel   || '',
      email:                src.client_email || '',
      adresse:              src.bien_adresse || '',
      typeBien:             src.bien_type    || '',
      date:                 src.date_mission || new Date().toISOString().split('T')[0],
      diags:                src.diagnostics  || [],
      qte_manuels:          src.qte_manuels  || {},
      devis_ref:            src.numero       || '',
      periode_construction: src.periode_construction || '',
      nb_pieces:            src.nb_pieces    || '',
      type_transaction:     src.type_transaction || '',
      // Prix final en priorité (montant réel facturé), sinon total calculé depuis les tarifs
      total:                src.prix_final && parseFloat(src.prix_final) > 0
                              ? parseFloat(src.prix_final).toFixed(2)
                              : (src.total_ht ? parseFloat(src.total_ht).toFixed(2) : ''),
    };
    window._devisToMission = null; // Consommé
  }

  var diags = ['DPE','DPE Projeté','Amiante','DAPP','Prélèvement Amiante','Plomb','Prélèvement Plomb','Électricité','Gaz','Termites','ERP','Carrez','Boutin','Avant travaux','Avant démolition','Audit énergétique','État des lieux','Frais déplacement'];

  body.innerHTML = `
    <button onclick="missionView='list';renderMissionScreen()" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#2D6A4F;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>

    ${m.devis_ref || src ? `<div style="background:#D1FAE5;border:1px solid #6EE7B7;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#065F46;font-weight:600">
      📄 Mission créée depuis le devis N° ${m.devis_ref||''}
    </div>` : ''}

    <input type="hidden" id="m-devis_ref" value="${m.devis_ref||''}"/>

    <div class="mission-section">
      <h3>👤 Client</h3>
      <div class="mission-field"><label class="mission-label">Société (optionnel)</label><input class="mission-input" id="m-societe" type="text" value="${m.societe||''}" placeholder="Agence, notaire, SCI..."/></div>
      <div class="mission-field"><label class="mission-label">Nom</label><input class="mission-input" id="m-nom" type="text" value="${m.nom||''}" placeholder="Dupont"/></div>
      <div class="mission-field"><label class="mission-label">Prénom</label><input class="mission-input" id="m-prenom" type="text" value="${m.prenom||''}" placeholder="Jean"/></div>
      <div class="mission-field"><label class="mission-label">Téléphone</label><input class="mission-input" id="m-tel" type="tel" value="${m.tel||''}" placeholder="06 00 00 00 00"/></div>
      <div class="mission-field"><label class="mission-label">Email</label><input class="mission-input" id="m-email" type="email" value="${m.email||''}" placeholder="email@exemple.fr"/></div>
    </div>

    <div class="mission-section">
      <h3>🏠 Le Bien</h3>
      <div class="mission-field">
        <label class="mission-label">Adresse complète</label>
        <input class="mission-input" id="m-adresse" type="text" value="${m.adresse||''}" placeholder="12 rue des Lilas, 75001 Paris" oninput="updateMapsBtn(this.value)"/>
        <a id="maps-btn" href="#" target="_blank" onclick="openMaps()" style="display:${(m.adresse||'').length>5?'flex':'none'};align-items:center;gap:8px;margin-top:8px;padding:9px 14px;background:#4285F4;border-radius:8px;color:#fff;font-size:12px;font-weight:700;text-decoration:none">📍 Voir sur Google Maps</a>
        <a href="https://gorenove.fr/adresse" target="_blank" style="display:flex;align-items:center;gap:8px;margin-top:6px;padding:9px 14px;background:linear-gradient(135deg,#0E7490,#0891B2);border-radius:8px;color:#fff;font-size:12px;font-weight:700;text-decoration:none">🏡 Vérifier sur Gorenove</a>
        <a href="https://termite.com.fr/rechercher/" target="_blank" style="display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:11px;color:#059669;font-weight:600;text-decoration:none">🐜 Vérifier zone termites</a>
      </div>
      <div class="mission-field">
        <label class="mission-label">Type de bien</label>
        <select class="mission-select" id="m-typeBien">
          <option ${m.typeBien==='Maison'?'selected':''}>Maison</option>
          <option ${m.typeBien==='Appartement'?'selected':''}>Appartement</option>
          <option ${m.typeBien==='Local commercial'?'selected':''}>Local commercial</option>
          <option ${m.typeBien==='Immeuble'?'selected':''}>Immeuble</option>
          <option ${m.typeBien==='Partie commune'?'selected':''}>Partie commune</option>
          <option ${m.typeBien==='Cave / Box'?'selected':''}>Cave / Box</option>
          <option ${m.typeBien==='Dépendance'?'selected':''}>Dépendance</option>
        </select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="mission-field"><label class="mission-label">Période construction</label>
          <select class="mission-select" id="m-periode_construction">
            <option value="" ${!m.periode_construction?'selected':''}>— Non renseignée —</option>
            <option value="Avant 1949"  ${m.periode_construction==='Avant 1949' ?'selected':''}>Avant 1949</option>
            <option value="1949-1997"   ${m.periode_construction==='1949-1997'  ?'selected':''}>1949 — 1997</option>
            <option value="1997-2011"   ${m.periode_construction==='1997-2011'  ?'selected':''}>1997 — 2011</option>
            <option value="Après 2011"  ${m.periode_construction==='Après 2011' ?'selected':''}>À partir de 2012</option>
          </select>
        </div>
        <div class="mission-field"><label class="mission-label">Nb de pièces</label><input class="mission-input" id="m-nb_pieces" type="number" min="1" max="99" value="${m.nb_pieces||''}" placeholder="4"/></div>
        <div class="mission-field"><label class="mission-label">Surface approx.</label><input class="mission-input" id="m-surface" type="number" value="${m.surface||''}" placeholder="85 m²"/></div>
        <div class="mission-field"><label class="mission-label">Année construction</label><input class="mission-input" id="m-annee" type="number" value="${m.annee||''}" placeholder="1985"/></div>
        <div class="mission-field" style="grid-column:1/-1">
          <label class="mission-label">Type de transaction</label>
          <select class="mission-select" id="m-type_transaction">
            <option value="" ${!m.type_transaction?'selected':''}>— Non renseigné —</option>
            <option value="Vente" ${m.type_transaction==='Vente'?'selected':''}>Vente</option>
            <option value="Location" ${m.type_transaction==='Location'?'selected':''}>Location</option>
          </select>
        </div>
      </div>
      <div class="mission-field">
        <label class="mission-label">Description</label>
        <textarea class="mission-textarea" id="m-description" placeholder="Ex: Maison sur 2 niveaux...">${m.description||''}</textarea>
        <button id="vocal-desc-btn" class="vocal-btn idle" onclick="startVoiceDescription('m-description','vocal-desc-btn')" style="margin-top:8px">🎤 Dicter</button>
      </div>
      <div class="mission-field" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div><label class="mission-label">Date de mission</label><input class="mission-input" id="m-date" type="date" value="${m.date||new Date().toISOString().split('T')[0]}"/></div>
        <div><label class="mission-label">Heure du RDV</label><input class="mission-input" id="m-heure" type="time" value="${m.heure||'09:00'}"/></div>
      </div>
    </div>

    <div class="mission-section">
      <h3>📋 Diagnostics à réaliser</h3>
      <div class="diag-grid">
        ${diags.map(function(d) {
          // Nouvelle mission sans diags sauvegardés → pré-cocher "Frais déplacement"
          var isSel    = m.diags != null ? m.diags.includes(d) : (d === 'Frais déplacement');
          var isTravel = d === 'Frais déplacement';
          var isPrelev = typeof PRELEVEMENTS_WITH_QTE !== 'undefined' && PRELEVEMENTS_WITH_QTE.indexOf(d) >= 0;
          var qte_prel = isPrelev ? ((m.qte_manuels && m.qte_manuels[d]) ? m.qte_manuels[d] : 1) : 1;
          return '<div class="diag-item ' + (isSel?'selected':'') + '" onclick="toggleDiag(this,\'' + d + '\')">'
            + '<input type="checkbox" ' + (isSel?'checked':'') + ' readonly/>'
            + '<span style="font-size:13px' + (isTravel?';color:#B45309;font-weight:600':'') + '">' + d + '</span>'
            + (isPrelev ? '<input type="number" class="m-qte-prelev" data-diag="' + d + '" value="' + qte_prel + '" min="1" step="1" onclick="event.stopPropagation()" onchange="calculerTotalMission(false)" title="Nombre de prélèvements" style="width:28px;font-size:11px;color:#6366F1;font-weight:700;text-align:center;border:none;border-bottom:1px dashed #A5B4FC;background:transparent;outline:none;padding:0 1px"/><span style="font-size:10px;color:#6366F1;margin:0 2px">×</span>' : '')
            + '</div>';
        }).join('')}
      </div>
    </div>

    <div class="mission-section">
      <h3>💶 Tarif total</h3>
      <div style="background:#F0FDF4;border:1px solid #A7F3D0;border-radius:10px;padding:12px 14px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:11px;font-weight:600;color:#065F46;text-transform:uppercase;letter-spacing:.5px;margin-bottom:2px">Calculé depuis les tarifs</div>
          <div id="m-total-calc" style="font-size:18px;font-weight:800;color:#1B4332">—</div>
        </div>
        <button onclick="calculerTotalMission(true)" style="padding:8px 12px;border-radius:8px;border:none;background:#1B4332;color:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">🔄 Recalculer</button>
      </div>
      <div class="mission-field">
        <label class="mission-label">Montant final HT (modifiable)</label>
        <div style="position:relative">
          <input class="mission-input" id="m-total" type="number" step="0.01" min="0" value="${m.total||''}" placeholder="Laisser vide = tarif standard"/>
          <span style="position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:13px;color:#6B7280;pointer-events:none">€</span>
        </div>
        <div style="font-size:11px;color:#9CA3AF;margin-top:4px">Modifie ce montant pour appliquer une remise. Les statistiques utiliseront ce total.</div>
      </div>
    </div>

    <div class="mission-section">
      <h3>📝 Notes terrain</h3>
      <textarea class="mission-textarea" id="m-notes" placeholder="Notes libres, observations, anomalies...">${m.notes||''}</textarea>
      <button id="vocal-notes-btn" class="vocal-btn idle" onclick="startVoiceDescription('m-notes','vocal-notes-btn')" style="margin-top:8px">🎤 Dicter les notes</button>
    </div>

    <button class="mission-save-btn" onclick="saveMissionForm()">💾 Sauvegarder la mission</button>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px">
      <button onclick="addToGoogleCalendar()" style="padding:12px 6px;border-radius:12px;border:1.5px solid #E5E7EB;background:#fff;color:#0891B2;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">📅 Google Agenda</button>
      <button onclick="var p=document.getElementById('outils-terrain-panel');if(p)p.style.display=p.style.display==='none'?'block':'none'" style="padding:12px 6px;border-radius:12px;border:1.5px solid #E5E7EB;background:#fff;color:#374151;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">🛠️ Outils terrain ▾</button>
      <button onclick="openAvisGoogle()" style="padding:12px 6px;border-radius:12px;border:none;background:linear-gradient(135deg,#F59E0B,#D97706);color:#fff;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">⭐ Avis Google</button>
      ${currentMissionIdx !== null ? '<button onclick="envoyerMailRDVConfirme(missions[currentMissionIdx])" style="padding:12px 6px;border-radius:12px;border:none;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">✅ RDV client</button>' : '<div></div>'}
      ${currentMissionIdx !== null ? '<button onclick="envoyerMailRapport(missions[currentMissionIdx])" style="padding:12px 6px;border-radius:12px;border:1.5px solid #6366F1;background:#fff;color:#6366F1;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">📧 Envoyer rapport</button>' : '<div></div>'}
      ${currentMissionIdx !== null ? '<button onclick="convertirMissionEnFacture()" style="padding:12px 6px;border-radius:12px;border:1.5px solid #E5E7EB;background:#fff;color:#1B4332;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center">🧾 Convertir facture</button>' : '<div></div>'}
    </div>
    <div id="outils-terrain-panel" style="display:none;background:#F9FAFB;border-radius:12px;border:1.5px solid #E5E7EB;padding:10px;margin-bottom:10px">
      <button onclick="ouvrirFeuilleVisite()" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #E5E7EB;background:#fff;color:#2D6A4F;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">📋 Feuille de visite terrain</button>
      <button onclick="missionView='dpe';renderMissionScreen()" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #E5E7EB;background:#fff;color:#1D4ED8;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">📐 Relevé DPE — Analyser un croquis</button>
      ${currentMissionIdx !== null ? '<button onclick="openTerrain(currentMissionIdx)" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #E5E7EB;background:#fff;color:#374151;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">🎙️ Notes Terrain</button>' : ''}
      ${(function(){ var _p = getCompanyProfile(); return _p.url_espace_amiante ? '<button onclick="window.open(\''+_p.url_espace_amiante+'\',\'_blank\')" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #E5E7EB;background:#fff;color:#7C3AED;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">🔬 Mon espace amiante</button>' : ''; })()}
      ${(function(){ var _p = getCompanyProfile(); return _p.url_erp ? '<button onclick="window.open(\''+_p.url_erp+'\',\'_blank\')" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #E5E7EB;background:#fff;color:#B45309;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">📋 Mon espace ERP</button>' : ''; })()}
    </div>
    ${currentMissionIdx !== null ? '<button onclick="_ouvrirDossierClient()" style="width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#1B4332,#2D6A4F);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">📁 Dossier Client</button>' : ''}
    ${currentMissionIdx !== null ? '<button onclick="deleteMission()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #EF4444;background:#fff;color:#EF4444;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer cette mission</button>' : ''}`;
  // Calculer automatiquement le total depuis les tarifs au chargement
  setTimeout(function() {
    calculerTotalMission(false);
    // Si m-total est déjà pré-rempli (depuis un devis), on l'affiche dans m-total-calc
    var calcEl  = document.getElementById('m-total-calc');
    var totalEl = document.getElementById('m-total');
    if (calcEl && totalEl && totalEl.value && parseFloat(totalEl.value) > 0) {
      calcEl.textContent = parseFloat(totalEl.value).toFixed(2) + ' €';
    }
    // Autocomplétion clients
    if (typeof clientsAutocomplete === 'function') {
      var nomEl    = document.getElementById('m-nom');
      var prenomEl = document.getElementById('m-prenom');
      var telEl    = document.getElementById('m-tel');
      var emailEl  = document.getElementById('m-email');
      if (nomEl) {
        nomEl.addEventListener('input', function() {
          clientsAutocomplete(nomEl, telEl, prenomEl, emailEl);
        });
      }
    }
    // ─── Mode lecture (cadenas) — missions existantes ───
    if (window._missionLocked && currentMissionIdx !== null) {
      var mBody = document.getElementById('mission-body');
      if (mBody) {
        // Verrouiller tous les champs de saisie
        mBody.querySelectorAll('.mission-input, .mission-select, .mission-textarea').forEach(function(el) {
          el.disabled = true;
          el.style.background = '#F3F4F6';
          el.style.cursor = 'not-allowed';
        });
        // Désactiver les cases diagnostics
        mBody.querySelectorAll('.diag-item').forEach(function(el) {
          el.style.pointerEvents = 'none';
          el.style.opacity = '0.75';
        });
        // Masquer les boutons de dictée vocale
        mBody.querySelectorAll('.vocal-btn').forEach(function(el) { el.style.display = 'none'; });
        // Masquer le bouton Enregistrer
        mBody.querySelectorAll('[onclick*="saveMissionForm"]').forEach(function(el) { el.style.display = 'none'; });
        // Insérer le bandeau cadenas tout en haut
        var lockDiv = document.createElement('div');
        lockDiv.style.cssText = 'background:#FEF9C3;border:1.5px solid #FDE047;border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px';
        lockDiv.innerHTML = '<div style="font-size:13px;color:#713F12;font-weight:600">🔒 Fiche en lecture seule</div><button onclick="_toggleMissionLock()" style="padding:8px 14px;border-radius:8px;border:none;background:#EAB308;color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">✏️ Modifier</button>';
        mBody.insertBefore(lockDiv, mBody.firstChild);
      }
    }
  }, 50);
}

function toggleDiag(el, diag) {
  el.classList.toggle('selected');
  el.querySelector('input').checked = el.classList.contains('selected');
  calculerTotalMission(false);
}

function calculerTotalMission(forceOverwrite) {
  var tarifs = Object.assign({},
    typeof TARIFS_DEFAULT !== 'undefined' ? TARIFS_DEFAULT : {},
    JSON.parse(localStorage.getItem('dd_tarifs') || '{}')
  );
  var _PRELEV = typeof PRELEVEMENTS_WITH_QTE !== 'undefined' ? PRELEVEMENTS_WITH_QTE : ['Prélèvement Amiante', 'Prélèvement Plomb'];
  var total = 0;
  document.querySelectorAll('.diag-grid .diag-item.selected').forEach(function(el) {
    var d     = el.querySelector('span').textContent;
    var price = parseFloat(tarifs[d]) || 0;
    if (_PRELEV.indexOf(d) >= 0) {
      var qteInp = el.querySelector('.m-qte-prelev[data-diag="' + d + '"]');
      var qty = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
      total += price * qty;
    } else {
      total += price;
    }
  });
  var calcEl = document.getElementById('m-total-calc');
  if (calcEl) calcEl.textContent = total > 0 ? total.toFixed(2) + ' €' : '—';
  var input = document.getElementById('m-total');
  if (input && (forceOverwrite || !input.value)) {
    input.value = total > 0 ? total.toFixed(2) : '';
  }
}

function getMissionFormData() {
  var diags = Array.from(document.querySelectorAll('.diag-grid .diag-item.selected')).map(function(el) {
    return el.querySelector('span').textContent;
  });
  // Quantités des prélèvements
  var qte_manuels = {};
  document.querySelectorAll('.diag-grid .m-qte-prelev').forEach(function(inp) {
    qte_manuels[inp.dataset.diag] = Math.max(1, parseInt(inp.value) || 1);
  });
  return {
    id:                   _genId(),   // Sera écrasé par l'id existant dans saveMissionForm() si mise à jour
    societe:              document.getElementById('m-societe')?.value           || '',
    nom:                  document.getElementById('m-nom')?.value              || '',
    prenom:               document.getElementById('m-prenom')?.value           || '',
    tel:                  document.getElementById('m-tel')?.value              || '',
    email:                document.getElementById('m-email')?.value            || '',
    adresse:              document.getElementById('m-adresse')?.value          || '',
    typeBien:             document.getElementById('m-typeBien')?.value         || '',
    periode_construction: document.getElementById('m-periode_construction')?.value || '',
    nb_pieces:            document.getElementById('m-nb_pieces')?.value        || '',
    annee:                document.getElementById('m-annee')?.value            || '',
    surface:              document.getElementById('m-surface')?.value          || '',
    description:          document.getElementById('m-description')?.value      || '',
    date:                 document.getElementById('m-date')?.value             || '',
    heure:                document.getElementById('m-heure')?.value            || '',
    notes:                document.getElementById('m-notes')?.value            || '',
    devis_ref:            document.getElementById('m-devis_ref')?.value        || '',
    type_transaction:     document.getElementById('m-type_transaction')?.value || '',
    total:                document.getElementById('m-total')?.value            || '',
    diags,
    qte_manuels,
    updatedAt: Date.now(),
    savedAt: new Date().toISOString()
  };
}

function saveMissionForm() {
  var data = getMissionFormData();
  if (currentMissionIdx !== null) {
    // Préserver l'id existant (lire depuis localStorage qui est toujours à jour après sync)
    var freshList = JSON.parse(localStorage.getItem('dd_missions') || '[]');
    var existing  = freshList[currentMissionIdx] || missions[currentMissionIdx] || {};
    if (existing.id) data.id = existing.id;
    missions[currentMissionIdx] = data;
  } else {
    missions.push(data);
  }
  localStorage.setItem('dd_missions', JSON.stringify(missions));
  missionView = 'list';
  renderMissionScreen();
  if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
}

function deleteMission() {
  if (!confirm('Supprimer cette mission ?')) return;
  missions.splice(currentMissionIdx, 1);
  localStorage.setItem('dd_missions', JSON.stringify(missions));
  currentMissionIdx = null;
  missionView = 'list';
  renderMissionScreen();
}

function exportMission() {
  var m    = getMissionFormData();
  var text = '📋 MISSION DELY DIAG\n─────────────────────\n'
    + '👤 CLIENT\n' + (m.societe ? 'Société : ' + m.societe + '\n' : '') + 'Nom : ' + m.nom + ' ' + m.prenom
    + '\nTél : ' + m.tel + '\nEmail : ' + m.email
    + '\n🏠 LE BIEN\nAdresse : ' + m.adresse
    + '\nType : ' + m.typeBien
    + (m.periode_construction ? '\nPériode construction : ' + m.periode_construction : '')
    + (m.nb_pieces ? '\nNombre de pièces : ' + m.nb_pieces : '')
    + '\nAnnée : ' + m.annee + '\nSurface : ' + m.surface + ' m²'
    + '\nDate mission : ' + m.date
    + '\n📝 DESCRIPTION\n' + m.description
    + '\n🔬 DIAGNOSTICS\n' + m.diags.join(', ')
    + (m.devis_ref ? '\n📄 Devis réf. : ' + m.devis_ref : '')
    + '\n📌 NOTES TERRAIN\n' + m.notes
    + '\n─────────────────────\nDELY DIAG — Diagnostics Immobiliers';
  if (navigator.share) navigator.share({title: 'Mission DELY DIAG', text});
  else navigator.clipboard.writeText(text).then(function() { alert('✅ Copié !'); });
}

// ─── GOOGLE MAPS ───
function updateMapsBtn(addr) {
  var btn = document.getElementById('maps-btn');
  if (btn) btn.style.display = addr.length > 5 ? 'flex' : 'none';
}

function openMaps() {
  var addr = document.getElementById('m-adresse')?.value;
  if (addr) window.open('https://www.google.com/maps/search/' + encodeURIComponent(addr), '_blank');
  return false;
}

// ─── AGENDA (.ics) ───
function addToCalendar() {
  var date    = document.getElementById('m-date')?.value;
  var nom     = document.getElementById('m-nom')?.value    || '';
  var prenom  = document.getElementById('m-prenom')?.value || '';
  var adresse = document.getElementById('m-adresse')?.value|| '';
  var typeBien= document.getElementById('m-typeBien')?.value|| '';
  if (!date) { alert('Saisis d\'abord une date de mission !'); return; }
  var dateStr = date.replace(/-/g,'');
  var icsSavedAt = (currentMissionIdx !== null && missions[currentMissionIdx]) ? (missions[currentMissionIdx].savedAt || '') : '';
  var icsFicheUrl = icsSavedAt ? (window.location.origin + '/?open_mission=' + encodeURIComponent(icsSavedAt)) : '';
  var icsDescription = 'Diagnostic '+typeBien+' — '+adresse + (icsFicheUrl ? '\\n📋 Fiche mission : ' + icsFicheUrl : '');
  var icsContent = ['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',
    'DTSTART:'+dateStr+'T090000','DTEND:'+dateStr+'T110000',
    'SUMMARY:Mission DELY DIAG — '+nom+' '+prenom,
    'DESCRIPTION:'+icsDescription,
    'LOCATION:'+adresse,'END:VEVENT','END:VCALENDAR'].join('\n');
  var blob = new Blob([icsContent], {type:'text/calendar'});
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement('a');
  a.href   = url; a.download = 'mission_delydiag.ics'; a.click();
  URL.revokeObjectURL(url);
}

// ─── GOOGLE AGENDA ───
function addToGoogleCalendar() {
  var date    = document.getElementById('m-date')?.value;
  var heure   = document.getElementById('m-heure')?.value || '09:00';
  var nom     = document.getElementById('m-nom')?.value    || '';
  var prenom  = document.getElementById('m-prenom')?.value || '';
  var adresse = document.getElementById('m-adresse')?.value|| '';
  var typeBien= document.getElementById('m-typeBien')?.value|| '';
  var diags   = Array.from(document.querySelectorAll('.diag-grid .diag-item.selected')).map(function(el){return el.querySelector('span').textContent;}).join(', ');
  if (!date) { alert('Saisis d\'abord une date de mission !'); return; }
  var heureArr   = heure.split(':');
  var startH     = parseInt(heureArr[0]||9, 10);
  var startM     = parseInt(heureArr[1]||0, 10);
  var endH       = startH + 2;
  var pad        = function(n){return String(n).padStart(2,'0');};
  var dateBase   = date.replace(/-/g,'');
  var startStr   = dateBase + 'T' + pad(startH) + pad(startM) + '00';
  var endStr     = dateBase + 'T' + pad(endH)   + pad(startM) + '00';
  var title      = encodeURIComponent('Mission DELY DIAG — ' + nom + ' ' + prenom);
  // Lien fiche mission dans l'app
  var missionSavedAt = (currentMissionIdx !== null && missions[currentMissionIdx]) ? (missions[currentMissionIdx].savedAt || '') : '';
  var ficheUrl = missionSavedAt ? (window.location.origin + '/?open_mission=' + encodeURIComponent(missionSavedAt)) : '';
  var detailsText = 'Diagnostics : ' + (diags||typeBien) + '\nBien : ' + typeBien + '\nAdresse : ' + adresse + (ficheUrl ? '\n\n📋 Fiche mission : ' + ficheUrl : '');
  var details    = encodeURIComponent(detailsText);
  var location   = encodeURIComponent(adresse);
  var url = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
    + '&text='    + title
    + '&dates='   + startStr + '/' + endStr
    + '&details=' + details
    + '&location='+ location
    + '&sf=true';
  window.open(url, '_blank');
}

// ─── RAPPEL NOTIF ───
function setMissionRappel() {
  var date = document.getElementById('m-date')?.value;
  if (!date) { alert('Saisis d\'abord une date de mission !'); return; }
  if (!('Notification' in window)) { alert('Notifications non disponibles sur ce navigateur.'); return; }
  Notification.requestPermission().then(function(perm) {
    if (perm === 'granted') {
      var missionDate = new Date(date+'T08:00:00');
      var delay = missionDate - new Date() - (24*60*60*1000);
      if (delay > 0) {
        setTimeout(function() {
          new Notification('📋 Mission DELY DIAG demain !', {body:'N\'oubliez pas votre mission de diagnostic demain.',icon:'/icon-192.png'});
        }, delay);
        alert('✅ Rappel programmé la veille à 8h !');
      } else {
        alert('⚠️ La date est déjà passée ou trop proche.');
      }
    } else {
      alert('Notifications refusées. Active-les dans les paramètres du navigateur.');
    }
  });
}

// ─── AVIS GOOGLE ───
function openAvisGoogle() {
  var tel   = document.getElementById('m-tel')  ? document.getElementById('m-tel').value  : '';
  var lien  = localStorage.getItem('dd_avis_lien') || 'https://g.page/r/CT9LozHbnGhxEAE/review';
  var msg   = localStorage.getItem('dd_avis_msg')  || 'Bonjour,\nSi vous avez une minute, un petit avis sur Google m\'aiderait beaucoup\n'+lien+'\nMerci beaucoup et à bientôt !';
  var ex = document.getElementById('avis-modal');
  if (ex) ex.remove();
  var modal = document.createElement('div');
  modal.id = 'avis-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box';
  modal.innerHTML = '<div style="background:#fff;border-radius:16px;padding:24px;width:100%;max-width:380px;max-height:90vh;overflow-y:auto">'
    +'<h3 style="font-size:16px;font-weight:800;color:#1B4332;margin-bottom:4px">⭐ Demande d\'avis Google</h3>'
    +'<p style="font-size:12px;color:#6B7280;margin-bottom:16px">Personnalise et envoie le SMS à ton client</p>'
    +'<label style="font-size:11px;font-weight:700;color:#6B7280;display:block;margin-bottom:4px;text-transform:uppercase">Ton lien Google</label>'
    +'<input id="avis-lien" type="url" value="'+lien+'" style="width:100%;padding:10px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:12px;font-family:inherit;box-sizing:border-box;margin-bottom:4px"/>'
    +'<p style="font-size:10px;color:#9ca3af;margin-bottom:12px">💡 Remplace ce lien une seule fois — il sera sauvegardé</p>'
    +'<label style="font-size:11px;font-weight:700;color:#6B7280;display:block;margin-bottom:4px;text-transform:uppercase">Message SMS</label>'
    +'<textarea id="avis-msg" style="width:100%;padding:10px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;box-sizing:border-box;min-height:110px;resize:vertical;margin-bottom:12px">'+msg+'</textarea>'
    +'<label style="font-size:11px;font-weight:700;color:#6B7280;display:block;margin-bottom:4px;text-transform:uppercase">Téléphone client</label>'
    +'<input id="avis-tel" type="tel" value="'+tel+'" placeholder="06 00 00 00 00" style="width:100%;padding:10px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:14px;font-family:inherit;box-sizing:border-box;margin-bottom:16px"/>'
    +'<button onclick="sendAvisGoogle()" style="width:100%;padding:13px;border-radius:10px;border:none;background:linear-gradient(135deg,#F59E0B,#D97706);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">📱 Ouvrir SMS</button>'
    +'<button onclick="document.getElementById(\'avis-modal\').remove()" style="width:100%;padding:11px;border-radius:10px;border:2px solid #E2E5F0;background:#fff;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">Annuler</button>'
    +'</div>';
  document.body.appendChild(modal);
}

function sendAvisGoogle() {
  var lien = document.getElementById('avis-lien').value.trim();
  var msg  = document.getElementById('avis-msg').value;
  var tel  = document.getElementById('avis-tel').value.replace(/ /g,'');
  localStorage.setItem('dd_avis_lien', lien);
  localStorage.setItem('dd_avis_msg', msg);
  var smsUrl = tel ? 'sms:'+tel+'?body='+encodeURIComponent(msg) : 'sms:?body='+encodeURIComponent(msg);
  document.getElementById('avis-modal').remove();
  window.location.href = smsUrl;
}

// ─── RELEVÉ DPE — ANALYSE CROQUIS ───────────

function renderDPEScreen(body) {
  var savedResult = (currentMissionIdx !== null && missions[currentMissionIdx])
    ? (missions[currentMissionIdx].dpe_releve || '') : '';

  body.innerHTML = `
    <button onclick="missionView='form';renderMissionScreen()" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#1D4ED8;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour à la mission</button>

    <div style="background:linear-gradient(135deg,#1D4ED8,#2563EB);border-radius:14px;padding:16px 18px;margin-bottom:18px;color:#fff">
      <div style="font-size:17px;font-weight:800;margin-bottom:4px">📐 Relevé DPE</div>
      <div style="font-size:12px;opacity:.85">Photographiez votre croquis papier — l'IA lit le code couleur et extrait toutes les données</div>
    </div>

    <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:12px;color:#1E40AF;line-height:1.6">
      <strong>Code couleur reconnu :</strong><br>
      ⬛ Noir = murs &nbsp;|&nbsp; 🔴 Rouge = linéaires (m) &nbsp;|&nbsp; 🟢 Vert = menuiseries &nbsp;|&nbsp; 🔵 Bleu = surfaces (m²)<br>
      + toutes les annotations autour du plan
    </div>

    <!-- Zone upload -->
    <div id="dpe-upload-zone" onclick="document.getElementById('dpe-file-input').click()"
      style="border:2.5px dashed #93C5FD;border-radius:14px;padding:32px 20px;text-align:center;cursor:pointer;background:#F8FAFF;margin-bottom:14px;transition:all .2s"
      onmouseover="this.style.borderColor='#2563EB'" onmouseout="this.style.borderColor='#93C5FD'">
      <div style="font-size:44px;margin-bottom:10px">📷</div>
      <div style="font-size:14px;font-weight:700;color:#1D4ED8;margin-bottom:4px">Prendre une photo ou choisir une image</div>
      <div style="font-size:11px;color:#6B7280">JPG, PNG — la photo sera compressée automatiquement</div>
    </div>
    <input type="file" id="dpe-file-input" accept="image/*" capture="environment" style="display:none" onchange="dpeImageSelected(this)"/>

    <!-- Aperçu image -->
    <div id="dpe-preview" style="display:none;margin-bottom:14px">
      <img id="dpe-img" style="width:100%;max-height:300px;object-fit:contain;border-radius:10px;border:2px solid #E5E7EB;background:#F9FAFB"/>
      <button onclick="dpeAnalyser()" id="dpe-btn" style="width:100%;margin-top:12px;padding:15px;border-radius:12px;border:none;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;font-size:15px;font-weight:800;cursor:pointer;font-family:inherit">
        🔍 Analyser le croquis
      </button>
    </div>

    <!-- Chargement -->
    <div id="dpe-loading" style="display:none;text-align:center;padding:36px 20px;background:#F0FDF4;border-radius:12px;margin-bottom:14px">
      <div style="font-size:36px;margin-bottom:12px">🔍</div>
      <div style="font-size:14px;font-weight:700;color:#065F46;margin-bottom:6px">Analyse en cours...</div>
      <div style="font-size:12px;color:#6B7280">L'IA lit votre croquis — 15 à 30 secondes</div>
      <div style="margin-top:14px;height:4px;background:#D1FAE5;border-radius:99px;overflow:hidden">
        <div style="height:100%;background:#059669;border-radius:99px;animation:dpe-progress 25s linear forwards" id="dpe-progress-bar"></div>
      </div>
    </div>

    <!-- Résultat -->
    <div id="dpe-result" style="display:${savedResult ? 'block' : 'none'}">
      <div style="background:#F0FDF4;border:2px solid #6EE7B7;border-radius:12px;padding:16px;margin-bottom:12px">
        <div style="font-weight:800;color:#065F46;margin-bottom:12px;font-size:14px">📋 Récapitulatif relevé DPE</div>
        <pre id="dpe-result-text" style="white-space:pre-wrap;font-family:inherit;font-size:12.5px;color:#1F2937;line-height:1.7;margin:0">${savedResult.replace(/</g,'&lt;')}</pre>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <button onclick="dpeCopier()" style="padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366F1,#4F46E5);color:#fff;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">📋 Copier</button>
        <button onclick="dpeExporterPDF()" style="padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#E8650A,#F4A261);color:#fff;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">📄 Exporter PDF</button>
      </div>
      <button onclick="document.getElementById('dpe-file-input').click()" style="width:100%;margin-top:10px;padding:11px;border-radius:10px;border:2px solid #D1D5DB;background:#fff;color:#374151;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">🔄 Analyser un autre croquis</button>
    </div>

    <style>
      @keyframes dpe-progress { from{width:0} to{width:95%} }
    </style>
  `;
}

function dpeImageSelected(input) {
  if (!input.files || !input.files[0]) return;
  var file = input.files[0];
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = document.getElementById('dpe-img');
    img.src = e.target.result;
    document.getElementById('dpe-preview').style.display = 'block';
    document.getElementById('dpe-upload-zone').style.display = 'none';
    window._dpeImageData = e.target.result;
  };
  reader.readAsDataURL(file);
}

function dpeCompressImage(dataUrl) {
  return new Promise(function(resolve) {
    var img = new Image();
    img.onload = function() {
      var canvas = document.createElement('canvas');
      var maxSize = 1600;
      var scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
      canvas.width  = Math.round(img.width  * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = dataUrl;
  });
}

async function dpeAnalyser() {
  var imageData = window._dpeImageData;
  if (!imageData) return;

  var btn = document.getElementById('dpe-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Compression...';
  document.getElementById('dpe-loading').style.display = 'block';

  try {
    var compressed = await dpeCompressImage(imageData);
    btn.textContent = '⏳ Analyse IA...';

    var res = await fetch('/.netlify/functions/analyze-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: compressed })
    });

    var rawText = await res.text();
    document.getElementById('dpe-loading').style.display = 'none';

    var data;
    try { data = JSON.parse(rawText); }
    catch(parseErr) {
      alert('❌ Erreur serveur (HTTP ' + res.status + ') — ' + rawText.substring(0, 300));
      btn.disabled = false;
      btn.textContent = '🔍 Analyser le croquis';
      return;
    }

    if (data.error) {
      alert('❌ Erreur : ' + data.error);
      btn.disabled = false;
      btn.textContent = '🔍 Analyser le croquis';
      return;
    }

    var result = data.result || '';
    document.getElementById('dpe-result-text').textContent = result;
    document.getElementById('dpe-result').style.display = 'block';

    // Sauvegarder dans la mission
    if (currentMissionIdx !== null && missions[currentMissionIdx]) {
      missions[currentMissionIdx].dpe_releve = result;
      localStorage.setItem('dd_missions', JSON.stringify(missions));
    }

  } catch(e) {
    document.getElementById('dpe-loading').style.display = 'none';
    alert('❌ Erreur : ' + e.message);
  }

  btn.disabled = false;
  btn.textContent = '🔍 Analyser le croquis';
}

function dpeCopier() {
  var text = document.getElementById('dpe-result-text')?.textContent || '';
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(function() { alert('✅ Récapitulatif copié !'); });
  } else {
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); document.body.removeChild(ta);
    alert('✅ Copié !');
  }
}

function dpeExporterPDF() {
  var text = document.getElementById('dpe-result-text')?.textContent || '';
  if (!text) { alert('Aucun résultat à exporter.'); return; }

  var jsPDF = window.jspdf ? window.jspdf.jsPDF : window.jsPDF;
  if (!jsPDF) { alert('jsPDF non chargé.'); return; }

  var doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  var p = getCompanyProfile();

  // En-tête
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('📐 RELEVÉ DPE', 15, 14);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text((p.nom_societe || 'DELY DIAG') + ' — ' + new Date().toLocaleDateString('fr-FR'), 15, 22);

  // Mission info
  var m = currentMissionIdx !== null ? missions[currentMissionIdx] : null;
  if (m) {
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 30);
    doc.setFont('helvetica', 'bold');
    doc.text('Mission : ' + (m.adresse || ''), 15, 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text('Client : ' + (m.prenom || '') + ' ' + (m.nom || '') + (m.societe ? ' (' + m.societe + ')' : ''), 15, 42);
  }

  // Contenu
  doc.setFontSize(9);
  doc.setTextColor(30, 30, 30);
  doc.setFont('helvetica', 'normal');
  var lines = doc.splitTextToSize(text, 180);
  var y = m ? 50 : 36;
  lines.forEach(function(line) {
    if (y > 275) { doc.addPage(); y = 15; }
    doc.text(line, 15, y);
    y += 5;
  });

  // Pied de page
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text('Généré par Coup 2 Pouce — DELY DIAG — ' + new Date().toLocaleDateString('fr-FR'), 15, 287);

  var fileName = 'RelévéDPE_' + (m ? (m.nom || 'mission') : 'export') + '_' + new Date().toISOString().split('T')[0] + '.pdf';
  doc.save(fileName);
}

// ─────────────────────────────────────────────
// VUE CALENDRIER MISSIONS
// ─────────────────────────────────────────────

function renderMissionCalendar(body) {
  var year  = _calYear;
  var month = _calMonth;
  var monthNames = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

  // Premier jour du mois (0=dim → ajustement lundi=0)
  var firstDow    = new Date(year, month, 1).getDay();
  var startOffset = (firstDow === 0) ? 6 : firstDow - 1;
  var daysInMonth = new Date(year, month + 1, 0).getDate();

  // Aujourd'hui
  var now      = new Date();
  var todayStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');

  // Indexer missions par date
  var byDate = {};
  missions.forEach(function(m, idx) {
    var d = m.date || m.date_mission;
    if (d) {
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push({m: m, idx: idx});
    }
  });

  // Générer les cellules
  var rows = Math.ceil((startOffset + daysInMonth) / 7);
  var cells = '';
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < 7; c++) {
      var day = r * 7 + c - startOffset + 1;
      if (day < 1 || day > daysInMonth) {
        cells += '<div style="min-height:54px;background:#F9FAFB;border-radius:8px"></div>';
      } else {
        var ds        = year + '-' + String(month+1).padStart(2,'0') + '-' + String(day).padStart(2,'0');
        var list      = byDate[ds] || [];
        var isToday   = ds === todayStr;
        var hasMiss   = list.length > 0;
        var bgCell    = isToday ? '#2D6A4F' : (hasMiss ? '#FFF7ED' : '#fff');
        var borderCell= isToday ? '2px solid #2D6A4F' : (hasMiss ? '1.5px solid #FED7AA' : '1px solid #E2E5F0');
        var dots      = hasMiss
          ? '<div style="display:flex;gap:3px;margin-top:4px;flex-wrap:wrap">'
              + list.slice(0,3).map(function() { return '<div style="width:6px;height:6px;border-radius:50%;background:#E8650A"></div>'; }).join('')
              + (list.length > 3 ? '<span style="font-size:9px;color:#E8650A;font-weight:700">+' + (list.length-3) + '</span>' : '')
            + '</div>'
          : '';
        cells += '<div onclick="' + (hasMiss ? '_showDayMissions(\'' + ds + '\')' : '') + '" style="min-height:54px;background:' + bgCell + ';border:' + borderCell + ';border-radius:8px;padding:6px;cursor:' + (hasMiss ? 'pointer' : 'default') + '">'
          + '<div style="font-size:13px;font-weight:700;color:' + (isToday ? '#fff' : '#1A1D2E') + '">' + day + '</div>'
          + dots
          + '</div>';
      }
    }
  }

  body.innerHTML = ''
    // Toggle liste / calendrier
    + '<div style="display:flex;gap:8px;margin-bottom:16px">'
    + '<button onclick="missionView=\'list\';renderMissionScreen()" style="flex:1;padding:12px;border-radius:10px;border:1.5px solid #E2E5F0;background:#fff;color:#6B7280;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">📋 Liste</button>'
    + '<button onclick="newMission()" style="flex:1;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#E8650A,#F4A261);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">➕ Nouvelle</button>'
    + '<button style="flex:1;padding:12px;border-radius:10px;border:2px solid #E8650A;background:#FFF7ED;color:#E8650A;font-size:14px;font-weight:700;font-family:inherit">📅 Calendrier</button>'
    + '</div>'
    // Navigation mois
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">'
    + '<button onclick="_calMonth--;if(_calMonth<0){_calMonth=11;_calYear--;}renderMissionScreen()" style="background:#F5F6FA;border:none;border-radius:8px;padding:8px 16px;font-size:20px;cursor:pointer;font-weight:700">‹</button>'
    + '<div style="font-size:16px;font-weight:800;color:#1A1D2E">' + monthNames[month] + ' ' + year + '</div>'
    + '<button onclick="_calMonth++;if(_calMonth>11){_calMonth=0;_calYear++;}renderMissionScreen()" style="background:#F5F6FA;border:none;border-radius:8px;padding:8px 16px;font-size:20px;cursor:pointer;font-weight:700">›</button>'
    + '</div>'
    // En-têtes jours
    + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:4px">'
    + ['Lu','Ma','Me','Je','Ve','Sa','Di'].map(function(d) {
        return '<div style="text-align:center;font-size:11px;font-weight:700;color:#9CA3AF;padding:3px 0">' + d + '</div>';
      }).join('')
    + '</div>'
    // Grille
    + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">' + cells + '</div>'
    // Légende
    + '<div style="display:flex;align-items:center;gap:8px;margin-top:14px;font-size:12px;color:#6B7280;flex-wrap:wrap">'
    + '<div style="width:8px;height:8px;border-radius:50%;background:#E8650A"></div><span>Mission</span>'
    + '<div style="width:14px;height:14px;border-radius:4px;background:#2D6A4F;margin-left:8px"></div><span>Aujourd\'hui</span>'
    + '</div>';
}

function _showDayMissions(dateStr) {
  var parts  = dateStr.split('-');
  var monthNames = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  var label  = parseInt(parts[2]) + ' ' + monthNames[parseInt(parts[1])-1] + ' ' + parts[0];
  var list   = missions.reduce(function(acc, m, idx) {
    if ((m.date || m.date_mission) === dateStr) acc.push({m: m, idx: idx});
    return acc;
  }, []);

  var modal = document.createElement('div');
  modal.id  = 'day-missions-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
  modal.onclick = function(e) { if (e.target === modal) modal.remove(); };

  modal.innerHTML = '<div style="background:#fff;border-radius:16px 16px 0 0;padding:20px;width:100%;max-width:480px;max-height:70vh;overflow-y:auto">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">'
    + '<h3 style="font-size:15px;font-weight:800;color:#1B4332;margin:0">📅 ' + label + '</h3>'
    + '<button onclick="document.getElementById(\'day-missions-modal\').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#9ca3af">✕</button>'
    + '</div>'
    + list.map(function(item) {
        var m = item.m;
        return '<div style="background:#FFF7ED;border:1.5px solid #FED7AA;border-radius:10px;padding:12px 14px;margin-bottom:10px">'
          + '<div style="font-weight:700;font-size:14px;color:#1A1D2E">' + (m.societe ? m.societe + ' — ' : '') + (m.nom || '') + ' ' + (m.prenom || '') + '</div>'
          + '<div style="font-size:12px;color:#6B7280;margin-top:3px">📍 ' + (m.adresse || 'Adresse non renseignée') + '</div>'
          + (m.heure ? '<div style="font-size:12px;color:#E8650A;font-weight:600;margin-top:3px">🕐 ' + m.heure + '</div>' : '')
          + '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px">'
          + (m.diags || []).slice(0,4).map(function(d) {
              var _dk2 = document.body.classList.contains('dark');
              return '<span style="font-size:10px;padding:2px 8px;border-radius:999px;background:' + (_dk2 ? 'rgba(82,183,136,0.22)' : '#2D6A4F18') + ';color:' + (_dk2 ? '#95D5B2' : '#2D6A4F') + ';font-weight:600">' + d + '</span>';
            }).join('')
          + '</div>'
          + '<button onclick="document.getElementById(\'day-missions-modal\').remove();editMission(' + item.idx + ')" style="margin-top:10px;width:100%;padding:9px 14px;border-radius:8px;border:none;background:linear-gradient(135deg,#E8650A,#F4A261);color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">📋 Ouvrir la fiche mission</button>'
          + '</div>';
      }).join('')
    + '</div>';

  document.body.appendChild(modal);
}

// ─── Conversion Mission → Facture ───
function convertirMissionEnFacture() {
  var m = currentMissionIdx !== null ? missions[currentMissionIdx] : null;
  if (!m) return;

  // Sauvegarder d'abord la mission (état actuel du formulaire)
  saveMissionForm();
  m = missions[currentMissionIdx];

  // Mapper les champs mission → format compatible facture
  var factureData = {
    client_societe: m.societe        || '',
    client_nom:     m.nom            || '',
    client_prenom:  m.prenom         || '',
    client_tel:     m.tel            || '',
    client_email:   m.email          || '',
    bien_adresse:   m.adresse        || '',
    bien_type:      m.typeBien       || 'Appartement',
    date_mission:   m.date           || '',
    diagnostics:    m.diags          || [],
    qte_manuels:    m.qte_manuels   || {},
    total_ht:       parseFloat(m.total) || 0,
    // prix_final verrouille le montant exact (calculé ou ajusté)
    prix_final:     parseFloat(m.total) > 0 ? parseFloat(m.total) : '',
    numero:         m.devis_ref      || '',
    _source:        'mission'
  };

  // Injecter dans la variable globale de facture.js et ouvrir le module
  _factureFromDevis = factureData;
  _factureEdit      = null;
  closeMission();
  openFacture();
}

// ─── Pré-remplissage depuis un deep link agent commercial ─────────────────
// Appelée par app.js après décodage de ?import_mission=BASE64
// data = { client_nom, client_prenom, client_tel, client_email,
//          bien_adresse, typeBien, periode_construction, nb_pieces,
//          surface, annee, type_transaction, diags[], total, devis_ref }
function preRemplirMissionFromAgent(data) {
  if (!data || typeof data !== 'object') return;

  // Adapter les champs au format attendu par renderMissionForm (_devisToMission)
  window._devisToMission = {
    client_societe:       data.client_societe       || '',
    client_nom:           data.client_nom            || '',
    client_prenom:        data.client_prenom         || '',
    client_tel:           data.client_tel            || '',
    client_email:         data.client_email          || '',
    bien_adresse:         data.bien_adresse          || '',
    bien_type:            data.typeBien              || '',
    periode_construction: data.periode_construction  || '',
    nb_pieces:            data.nb_pieces             || '',
    type_transaction:     data.type_transaction      || '',
    diagnostics:          Array.isArray(data.diags) ? data.diags : [],
    total_ht:             parseFloat(data.total)     || 0,
    prix_final:           parseFloat(data.total)     || 0,
    numero:               data.devis_ref             || '',
    date_mission:         ''
  };

  // Naviguer vers le formulaire de nouvelle mission
  currentMissionIdx = null;
  missionView = 'form';
  openMission();
}

// ─── Consentement ADEME ────────────────────────────────────────────────────

// ─── B4 : DOCUMENTS LIÉS À LA MISSION ────────────────────────
/**
 * Télécharge le PDF du devis associé à la mission (depuis la fiche mission).
 */
function _telechargerDevisDepuisMission(devisRef) {
  var allD = typeof getAllDevis === 'function' ? getAllDevis() : [];
  var dv = null;
  for (var i = 0; i < allD.length; i++) { if (allD[i].numero === devisRef) { dv = allD[i]; break; } }
  if (!dv) { alert('Devis N° ' + devisRef + ' introuvable.'); return; }
  if (dv.type === 'special')      genererPDFDevisSpecial(dv);
  else if (dv.type === 'libre')   genererPDFDevisLibre(dv);
  else                            genererPDFDevis(dv);
}

/**
 * Télécharge le PDF du devis signé associé à la mission (depuis la fiche mission).
 */
function _telechargerDevisSigneDepuisMission(devisRef) {
  var allD = typeof getAllDevis === 'function' ? getAllDevis() : [];
  var dv = null;
  for (var i = 0; i < allD.length; i++) { if (allD[i].numero === devisRef) { dv = allD[i]; break; } }
  if (!dv) { alert('Devis N° ' + devisRef + ' introuvable.'); return; }
  genererPDFSigne(dv);
}

/**
 * Ouvre le modal "Dossier Client" pour la mission courante.
 * Regroupe : Devis PDF, Devis signé, Consentement ADEME, Facture(s).
 * CGV et CGI exclus volontairement (inutiles une fois envoyés au client).
 */
function _ouvrirDossierClient() {
  var m = currentMissionIdx !== null ? missions[currentMissionIdx] : null;
  if (!m) return;

  // ── Trouver le devis lié ──────────────────────────────────────────────────
  var allD  = typeof getAllDevis === 'function' ? getAllDevis() : [];
  var devis = null;
  if (m.devis_ref) {
    for (var i = 0; i < allD.length; i++) {
      if (allD[i].numero === m.devis_ref) { devis = allD[i]; break; }
    }
  }
  var hasSig  = devis && devis.signature && devis.signature.accepte
    && (devis.signature.signature_img || devis.signature.image);
  var safeRef = (m.devis_ref || '').replace(/'/g, '');

  // ── Trouver les factures liées (par numéro de devis source) ──────────────
  var allF     = typeof getAllFactures === 'function' ? getAllFactures() : [];
  var factures = m.devis_ref
    ? allF.filter(function(f) { return f.numero === m.devis_ref; })
    : [];

  // ── Consentement ─────────────────────────────────────────────────────────
  var token      = m.consentement_token || '';
  var consentUrl = token ? (window.location.origin + '/consentement.html?token=' + token) : '';
  var invToken   = (devis && devis.invariant_token) ? devis.invariant_token : '';
  var uplToken   = (devis && devis.upload_token)    ? devis.upload_token    : '';
  var devisRef   = m.devis_ref || '';

  // ── Construction du HTML du modal ─────────────────────────────────────────
  var html = '';

  // En-tête
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px">'
    + '<div>'
    + '<div style="font-size:16px;font-weight:800;color:#1B4332">📁 Dossier Client</div>'
    + '<div style="font-size:12px;color:#6B7280;margin-top:3px">'
    + ((m.prenom || m.nom) ? ((m.prenom || '') + ' ' + (m.nom || '')).trim() : 'Mission')
    + (m.devis_ref ? ' — Devis N° ' + m.devis_ref : '')
    + '</div>'
    + '</div>'
    + '<button onclick="_fermerDossierClient()" style="background:none;border:none;font-size:22px;cursor:pointer;color:#6B7280;padding:0 4px;line-height:1;flex-shrink:0">✕</button>'
    + '</div>';

  // ─ Section Devis ─
  if (m.devis_ref) {
    html += '<div style="background:#F9FAFB;border:1.5px solid #E5E7EB;border-radius:12px;padding:14px 16px;margin-bottom:10px">'
      + '<div style="font-size:11px;font-weight:800;color:#374151;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">📄 Devis N° ' + m.devis_ref + '</div>';
    if (devis) {
      html += '<div style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<button onclick="_telechargerDevisDepuisMission(\'' + safeRef + '\')" style="padding:9px 14px;border-radius:8px;border:1.5px solid #E5E7EB;background:#fff;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;color:#374151">📄 Devis PDF</button>'
        + (hasSig
            ? '<button onclick="_telechargerDevisSigneDepuisMission(\'' + safeRef + '\')" style="padding:9px 14px;border-radius:8px;border:none;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit">✅ Devis signé</button>'
            : '<span style="font-size:12px;color:#9CA3AF;padding:9px 0;display:inline-block">Pas encore signé</span>')
        + '</div>';
    } else {
      html += '<div style="font-size:12px;color:#9CA3AF">Devis N° ' + m.devis_ref + ' introuvable en local.</div>';
    }
    html += '</div>';
  }

  // ─ Section Consentement ADEME ─
  html += '<div id="consent-block" style="background:#EFF6FF;border:1.5px solid #BFDBFE;border-radius:12px;padding:14px 16px;margin-bottom:10px">'
    + '<div style="font-size:11px;font-weight:800;color:#1E40AF;text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">📝 Consentement ADEME</div>';
  if (token) {
    html += '<div id="consent-status" style="font-size:13px;color:#6B7280;margin-bottom:10px">⏳ Vérification...</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + '<button onclick="_copierLienConsentement(\'' + consentUrl + '\')" style="padding:8px 12px;border-radius:8px;border:1.5px solid #BFDBFE;background:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;color:#1E40AF">📋 Copier le lien</button>'
      + '<button id="consent-pdf-btn" onclick="_voirConsentement(\'' + token + '\')" style="display:none;padding:8px 12px;border-radius:8px;border:none;background:#1E40AF;color:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">⬇️ Télécharger PDF</button>'
      + '</div>';
  } else {
    html += '<div style="font-size:12px;color:#6B7280">Envoyez d\'abord le mail de confirmation RDV pour générer automatiquement le lien de consentement.</div>';
  }
  html += '</div>';

  // ─ Section Factures ─
  html += '<div style="background:#FFFBEB;border:1.5px solid #FDE68A;border-radius:12px;padding:14px 16px;margin-bottom:4px">'
    + '<div style="font-size:11px;font-weight:800;color:#92400E;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">🧾 Factures (' + factures.length + ')</div>';
  if (factures.length === 0) {
    html += '<div style="font-size:12px;color:#9CA3AF">Aucune facture liée à ce dossier.</div>';
  } else {
    for (var j = 0; j < factures.length; j++) {
      var fct       = factures[j];
      var fctIdx    = allF.indexOf(fct);
      var isAcompte = fct.type_facture === 'acompte';
      var montant   = parseFloat(fct.prix_final && fct.prix_final > 0 ? fct.prix_final : fct.total_ht) || 0;
      var pdfFn     = isAcompte ? 'genererPDFFactureAcompte' : 'genererPDFFacture';
      html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;'
        + (j < factures.length - 1 ? 'border-bottom:1px solid #FDE68A;' : '') + '">'
        + '<div>'
        + '<div style="font-size:13px;font-weight:700;color:#374151">'
        + (fct.numero_facture || '—')
        + (isAcompte ? ' <span style="font-size:10px;font-weight:800;background:#0891B2;color:#fff;border-radius:20px;padding:1px 7px;vertical-align:middle">Acompte</span>' : '')
        + '</div>'
        + (montant > 0 ? '<div style="font-size:11px;color:#6B7280">' + montant.toFixed(2) + ' € HT — ' + (fct.statut || 'Facturé') + '</div>' : '')
        + '</div>'
        + '<button onclick="' + pdfFn + '(getAllFactures()[' + fctIdx + '])" '
        + 'style="padding:7px 12px;border-radius:8px;border:1.5px solid #FDE68A;background:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;color:#92400E;flex-shrink:0">📄 PDF</button>'
        + '</div>';
    }
  }
  html += '</div>';

  // ─ Section Invariant fiscal ─
  if (invToken) {
    html += '<div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:12px;padding:14px 16px;margin-bottom:4px">'
      + '<div style="font-size:11px;font-weight:800;color:#92400E;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">📋 Invariant fiscal</div>'
      + '<div id="dc-invariant-status" style="font-size:12px;color:#9CA3AF">⏳ Chargement...</div>'
      + '</div>';
  }

  // ─ Section Documents client ─
  if (uplToken) {
    html += '<div style="background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin-bottom:4px">'
      + '<div style="font-size:11px;font-weight:800;color:#1D4ED8;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">📂 Documents client</div>'
      + '<div id="dc-upload-status" style="font-size:12px;color:#9CA3AF">⏳ Chargement...</div>'
      + '</div>';
  }

  // ── Injection du modal dans le DOM ───────────────────────────────────────
  var existing = document.getElementById('dossier-client-overlay');
  if (existing) existing.remove();

  var overlay = document.createElement('div');
  overlay.id = 'dossier-client-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) _fermerDossierClient();
  });

  var sheet = document.createElement('div');
  sheet.style.cssText = 'background:#fff;border-radius:20px 20px 0 0;width:100%;max-width:520px;max-height:90vh;overflow-y:auto;padding:20px 16px 36px;box-sizing:border-box';
  sheet.innerHTML = html;
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);

  // ── Charger le statut consentement si token présent ──────────────────────
  if (token)    _loadConsentStatus(token);
  if (invToken) _loadInvariantStatus(invToken, devisRef);
  if (uplToken) _loadUploadStatus(uplToken, devisRef);
}

/**
 * Ferme le modal "Dossier Client"
 */
function _fermerDossierClient() {
  var overlay = document.getElementById('dossier-client-overlay');
  if (overlay) overlay.remove();
}

/**
 * Charge et affiche le statut de l'invariant fiscal depuis Firestore.
 * Si rempli, sauvegarde les données dans le devis local (localStorage).
 */
function _loadInvariantStatus(invToken, devisRef) {
  var el = document.getElementById('dc-invariant-status');
  if (!el) return;
  var FS_KEY     = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  var FS_SIG_URL = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/';
  var invUrl     = window.location.origin + '/invariant.html?token=' + invToken;

  fetch(FS_SIG_URL + invToken + '?key=' + FS_KEY)
    .then(function(r) { return r.ok ? r.json() : Promise.reject('http'); })
    .then(function(doc) {
      if (!doc.fields) { el.innerHTML = '<span style="color:#EF4444">Lien invalide</span>'; return; }
      var f = doc.fields;

      if (!(f.filled && f.filled.booleanValue)) {
        // Pas encore rempli
        el.innerHTML = '<div style="color:#92400E;margin-bottom:8px">⏳ En attente — le client n\'a pas encore rempli le formulaire</div>'
          + '<button onclick="_copierLienConsentement(\'' + invUrl.replace(/\\/g, '\\\\').replace(/'/g, '\\\'') + '\')" '
          + 'style="padding:7px 12px;border-radius:8px;border:1.5px solid #FCD34D;background:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;color:#92400E">'
          + '📋 Copier le lien</button>';
        return;
      }

      // Rempli — extraire les données
      var data = {
        invariant_num:     (f.invariant_num     && f.invariant_num.stringValue)     || '',
        bien_annee:        (f.bien_annee        && f.bien_annee.stringValue)        || '',
        bien_surface:      (f.bien_surface      && f.bien_surface.stringValue)      || '',
        bien_etage:        (f.bien_etage        && f.bien_etage.stringValue)        || '',
        lot_numeros:       (f.lot_numeros       && f.lot_numeros.stringValue)       || '',
        tantiemes:         (f.tantiemes         && f.tantiemes.stringValue)         || '',
        plu:               (f.plu               && f.plu.stringValue)               || '',
        proprio_prenom:    (f.proprio_prenom    && f.proprio_prenom.stringValue)    || '',
        proprio_nom:       (f.proprio_nom       && f.proprio_nom.stringValue)       || '',
        proprio_situation: (f.proprio_situation && f.proprio_situation.stringValue) || '',
        filledAt:          (f.filledAt          && f.filledAt.stringValue)          || ''
      };

      // Sauvegarder dans le devis local
      if (devisRef && typeof getAllDevis === 'function' && typeof saveAllDevis === 'function') {
        var allD = getAllDevis();
        for (var k = 0; k < allD.length; k++) {
          if (allD[k].numero === devisRef) {
            allD[k].invariant_data = data;
            saveAllDevis(allD);
            break;
          }
        }
      }

      var filledDate = data.filledAt ? new Date(data.filledAt).toLocaleDateString('fr-FR') : '';
      el.innerHTML = '<div style="font-size:12px;color:#065F46;font-weight:700;margin-bottom:8px">✅ Reçu' + (filledDate ? ' le ' + filledDate : '') + '</div>'
        + '<div style="font-size:12px;color:#374151;line-height:1.8">'
        + (data.invariant_num  ? '<b>N° invariant :</b> ' + data.invariant_num + '<br>' : '')
        + (data.bien_etage     ? '<b>Étage :</b> ' + data.bien_etage + '<br>' : '')
        + (data.lot_numeros    ? '<b>N° de lot(s) :</b> ' + data.lot_numeros + '<br>' : '')
        + (data.tantiemes      ? '<b>Tantièmes :</b> ' + data.tantiemes + '<br>' : '')
        + (data.plu            ? '<b>PLU :</b> ' + (data.plu === 'oui' ? 'Oui' : 'Non') + '<br>' : '')
        + ((data.proprio_prenom || data.proprio_nom)
          ? '<b>Propriétaire :</b> ' + data.proprio_prenom + ' ' + data.proprio_nom
            + (data.proprio_situation ? ' (' + data.proprio_situation + ')' : '') : '')
        + '</div>';
    })
    .catch(function() {
      el.innerHTML = '<span style="color:#9CA3AF;font-size:12px">Impossible de charger — vérifiez votre connexion</span>';
    });
}

/**
 * Charge et affiche les documents uploadés depuis Firestore.
 * Si présents, sauvegarde la liste dans le devis local (localStorage).
 */
function _loadUploadStatus(uplToken, devisRef) {
  var el = document.getElementById('dc-upload-status');
  if (!el) return;
  var FS_KEY     = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  var FS_SIG_URL = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/';
  var uplUrl     = window.location.origin + '/upload.html?token=' + uplToken;

  fetch(FS_SIG_URL + uplToken + '?key=' + FS_KEY)
    .then(function(r) { return r.ok ? r.json() : Promise.reject('http'); })
    .then(function(doc) {
      if (!doc.fields) { el.innerHTML = '<span style="color:#EF4444">Lien invalide</span>'; return; }
      var f       = doc.fields;
      var docsStr = (f.documents && f.documents.stringValue) || '[]';
      var docs    = [];
      try { docs = JSON.parse(docsStr); } catch(e) {}

      if (!docs.length) {
        el.innerHTML = '<div style="color:#1D4ED8;margin-bottom:8px">⏳ Aucun document envoyé pour l\'instant</div>'
          + '<button onclick="_copierLienConsentement(\'' + uplUrl.replace(/\\/g, '\\\\').replace(/'/g, '\\\'') + '\')" '
          + 'style="padding:7px 12px;border-radius:8px;border:1.5px solid #BFDBFE;background:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;color:#1D4ED8">'
          + '📂 Copier le lien</button>';
        return;
      }

      // Sauvegarder dans le devis local
      if (devisRef && typeof getAllDevis === 'function' && typeof saveAllDevis === 'function') {
        var allD = getAllDevis();
        for (var k = 0; k < allD.length; k++) {
          if (allD[k].numero === devisRef) {
            allD[k].upload_docs = docs;
            saveAllDevis(allD);
            break;
          }
        }
      }

      var html = '<div style="font-size:12px;color:#1D4ED8;font-weight:700;margin-bottom:8px">✅ ' + docs.length + ' document(s) reçu(s)</div>';
      docs.forEach(function(d) {
        var ext  = (d.name || '').split('.').pop().toLowerCase();
        var icon = (ext === 'pdf') ? '📄' : (ext === 'jpg' || ext === 'jpeg' || ext === 'png') ? '🖼️' : '📎';
        html += '<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #EFF6FF">'
          + '<span style="font-size:16px;flex-shrink:0">' + icon + '</span>'
          + '<div style="flex:1;min-width:0">'
          + '<div style="font-size:12px;font-weight:600;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (d.name || '—') + '</div>'
          + '<div style="font-size:11px;color:#9CA3AF">' + (d.type || '') + '</div>'
          + '</div>'
          + (d.url ? '<a href="' + d.url + '" target="_blank" rel="noopener" style="font-size:12px;color:#2563EB;font-weight:600;flex-shrink:0;text-decoration:none">⬇️ Ouvrir</a>' : '')
          + '</div>';
      });
      el.innerHTML = html;
    })
    .catch(function() {
      el.innerHTML = '<span style="color:#9CA3AF;font-size:12px">Impossible de charger — vérifiez votre connexion</span>';
    });
}

/**
 * Charge depuis Firestore le statut du consentement et met à jour le bloc HTML
 */
function _loadConsentStatus(token) {
  if (!token) return;
  var fbToken = localStorage.getItem('fb_token') || '';
  var FS_BASE = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents';
  var FS_KEY  = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';

  fetch(FS_BASE + '/signatures/' + token + '?key=' + FS_KEY)
    .then(function(r) { return r.json(); })
    .then(function(doc) {
      var statusEl  = document.getElementById('consent-status');
      var pdfBtn    = document.getElementById('consent-pdf-btn');
      if (!statusEl) return;

      if (!doc.fields) {
        statusEl.textContent = '⚠️ Lien introuvable en base';
        return;
      }
      var signe    = doc.fields.signe    && doc.fields.signe.booleanValue;
      var reponse  = doc.fields.reponse  && doc.fields.reponse.stringValue;
      var signedAt = doc.fields.signed_at && doc.fields.signed_at.stringValue;

      if (signe) {
        var dateStr = signedAt ? new Date(signedAt).toLocaleDateString('fr-FR') : '';
        var repLabel = reponse === 'oui' ? '✅ Consenti' : '🚫 Refusé';
        statusEl.innerHTML = '<strong style="color:' + (reponse === 'oui' ? '#059669' : '#C2410C') + '">' + repLabel + '</strong>'
          + (dateStr ? '<span style="color:#9CA3AF;font-size:11px;margin-left:8px">le ' + dateStr + '</span>' : '');
        if (pdfBtn) pdfBtn.style.display = 'inline-block';
        // B5 — Mettre en cache local les données essentielles du consentement
        if (currentMissionIdx !== null && missions[currentMissionIdx]
            && missions[currentMissionIdx].consentement_token === token) {
          missions[currentMissionIdx].consentement_signe     = true;
          missions[currentMissionIdx].consentement_reponse   = reponse || 'oui';
          missions[currentMissionIdx].consentement_signed_at = signedAt || '';
          localStorage.setItem('dd_missions', JSON.stringify(missions));
        }
      } else {
        statusEl.innerHTML = '⏳ <span style="color:#F59E0B;font-weight:600">En attente de signature client</span>';
      }
    })
    .catch(function() {
      var statusEl = document.getElementById('consent-status');
      if (statusEl) statusEl.textContent = '⚠️ Impossible de vérifier le statut';
    });
}

/**
 * Copie le lien de consentement dans le presse-papier
 */
function _copierLienConsentement(lien) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(lien).then(function() {
      alert('✅ Lien copié !\n' + lien);
    });
  } else {
    prompt('Copiez ce lien :', lien);
  }
}

/**
 * Génère et télécharge le PDF du formulaire de consentement signé
 */
function _voirConsentement(token) {
  var FS_KEY  = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  var FS_BASE = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents';

  fetch(FS_BASE + '/signatures/' + token + '?key=' + FS_KEY)
    .then(function(r) { return r.json(); })
    .then(function(doc) {
      if (!doc.fields || !(doc.fields.signe && doc.fields.signe.booleanValue)) {
        alert('Le formulaire n\'a pas encore été signé.');
        return;
      }
      var f = doc.fields;
      var g = function(k) { return (f[k] && f[k].stringValue) || ''; };
      _genererPDFConsentement({
        reponse:        g('reponse'),
        nom:            g('nom'),
        prenom:         g('prenom'),
        email:          g('email'),
        tel:            g('tel'),
        date_signature: g('date_signature'),
        lieu_signature: g('lieu_signature'),
        signature_img:  g('signature_img'),
        signed_at:      g('signed_at'),
        nom_diag:       g('nom_diag') || g('nomDiag'),
        adresse_bien:   g('adresse_bien') || g('adresseBien')
      });
    })
    .catch(function() {
      alert('❌ Impossible de récupérer le formulaire.');
    });
}

/**
 * Génère le PDF du formulaire de consentement via jsPDF (CDN)
 */
function _genererPDFConsentement(data) {
  // Charger jsPDF si pas encore disponible
  if (typeof window.jspdf === 'undefined' && typeof jsPDF === 'undefined') {
    var script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = function() { _doPDFConsentement(data); };
    document.head.appendChild(script);
  } else {
    _doPDFConsentement(data);
  }
}

function _doPDFConsentement(data) {
  var jsPDF_   = (typeof window.jspdf !== 'undefined') ? window.jspdf.jsPDF : jsPDF;
  var doc      = new jsPDF_({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  var W = 210, ml = 18, mr = 18, y = 20;
  var maxW = W - ml - mr;

  function addText(text, x, yPos, opts) {
    opts = opts || {};
    doc.setFontSize(opts.size || 10);
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setTextColor(opts.color || '#1A1D2E');
    if (opts.align === 'center') doc.text(text, W / 2, yPos, { align: 'center' });
    else doc.text(text, x, yPos, { maxWidth: opts.maxW || maxW });
    return yPos;
  }

  function addLine(yPos) { doc.setDrawColor('#E2E5F0'); doc.line(ml, yPos, W - mr, yPos); return yPos; }

  // Titre
  doc.setFillColor('#1B4332');
  doc.rect(0, 0, W, 32, 'F');
  addText('Formulaire de consentement traitement données personnelles', W/2, 14, { bold: true, size: 13, color: '#FFFFFF', align: 'center' });
  addText('Audit énergétique — ' + (data.nom_diag || ''), W/2, 22, { size: 10, color: '#A7F3D0', align: 'center' });
  y = 42;

  // Texte réglementaire (extrait)
  var texteReg = 'En application de la réglementation (Décret n° 2023-1219 du 20 décembre 2023), le diagnostiqueur réalisant l\'audit énergétique pour votre compte est soumis à des contrôles ayant pour objet de vérifier sa capacité à réaliser un audit dans le respect des exigences réglementaires. Afin de pouvoir organiser les modalités pratiques de ces contrôles, l\'organisme chargé de contrôler votre diagnostiqueur peut être amené à vous contacter. Pour cela, et sous réserve de votre consentement, vos données personnelles sont collectées et traitées par l\'Ademe lors de la transmission du rapport d\'audit et transmises à l\'organisme de contrôle.';
  var lines = doc.splitTextToSize(texteReg, maxW);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor('#374151');
  doc.text(lines, ml, y);
  y += lines.length * 4.5 + 8;

  // Réponse encadrée
  var repColor = data.reponse === 'oui' ? '#059669' : '#C2410C';
  var repBg    = data.reponse === 'oui' ? '#F0FDF4' : '#FFF5F5';
  var repText  = data.reponse === 'oui'
    ? '☑  OUI — Je consens à ce que mes données personnelles soient traitées par l\'Ademe et l\'organisme de certification dans le cadre des missions de contrôle des compétences des diagnostiqueurs.'
    : '☑  NON — Je refuse que mes données soient collectées.';

  doc.setFillColor(repBg);
  doc.setDrawColor(repColor);
  doc.setLineWidth(0.6);
  doc.rect(ml, y, maxW, 18, 'FD');
  var repLines = doc.splitTextToSize(repText, maxW - 6);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(repColor);
  doc.text(repLines, ml + 3, y + 6);
  y += 26;

  // Si OUI : infos client
  if (data.reponse === 'oui' && (data.nom || data.prenom || data.email || data.tel)) {
    addText('[Si oui] A REMPLIR :', ml, y, { bold: true, size: 10 }); y += 6;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor('#1A1D2E');
    doc.text('NOM : ' + (data.nom || '— '),   ml,       y);
    doc.text('PRÉNOM : ' + (data.prenom || ''), ml + 75, y);
    y += 7;
    doc.text('ADRESSE MAIL : ' + (data.email || '—'),  ml,       y);
    doc.text('N° TÉLÉPHONE : ' + (data.tel || '—'),    ml + 90,  y);
    y += 10;
  }

  // Date, lieu
  addLine(y); y += 5;
  var dateLabel = data.date_signature ? new Date(data.date_signature + 'T12:00:00').toLocaleDateString('fr-FR') : (data.signed_at ? new Date(data.signed_at).toLocaleDateString('fr-FR') : '');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor('#1A1D2E');
  doc.text('Fait le ' + dateLabel + ', à ' + (data.lieu_signature || ''), ml, y);
  y += 4;

  // Signature
  if (data.signature_img && data.signature_img.startsWith('data:image')) {
    y += 5;
    addText('Signature :', ml, y, { bold: true, size: 10 }); y += 4;
    try {
      doc.addImage(data.signature_img, 'PNG', ml, y, 70, 28);
    } catch(e) {}
    y += 32;
  }

  // Note RGPD bas de page
  y = Math.max(y, 240);
  addLine(y); y += 4;
  var nota = 'Nota : par ailleurs, pour les propriétaires du bien au moment de la réalisation de l\'audit énergétique, dans le cadre du RGPD, l\'Ademe vous informe que vos données personnelles (Nom-Prénom-Adresse) sont stockées dans la base de données de l\'observatoire DPE-Audit à des fins de contrôles. Ces données sont stockées jusqu\'à la date de fin de validité de l\'audit.';
  var notaLines = doc.splitTextToSize(nota, maxW);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor('#9CA3AF');
  doc.text(notaLines, ml, y);

  doc.save('Consentement_ADEME_' + (data.nom || 'client') + '.pdf');
}

// ─── Deep link fiche mission depuis l'agenda ──────────────────────────────
/**
 * Navigue vers la fiche mission correspondant au savedAt passé en paramètre
 * Appelé depuis un lien ?open_mission=<savedAt_encoded>
 */
function _ouvrirMissionDepuisDeepLink(savedAt) {
  if (!savedAt || typeof missions === 'undefined') return;
  var idx = missions.findIndex(function(m) { return String(m.savedAt) === String(savedAt); });
  if (idx === -1) {
    // Essayer avec décodage URL
    var decoded = decodeURIComponent(savedAt);
    idx = missions.findIndex(function(m) { return String(m.savedAt) === String(decoded); });
  }
  if (idx !== -1) {
    currentMissionIdx = idx;
    missionView = 'form';
    openMission();
  }
}
