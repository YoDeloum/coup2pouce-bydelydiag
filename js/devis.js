// ─────────────────────────────────────────────
// DEVIS.JS — Système de devis complet
// ─────────────────────────────────────────────

var DEVIS_DIAGNOSTICS_LIST = ['DPE','DPE Projeté','DPE Immeuble','Amiante','DAPP','Prélèvement Amiante','Plomb','Prélèvement Plomb','Électricité','Gaz','Termites','ERP','Carrez','Boutin','Avant travaux','Avant démolition','Audit énergétique','Frais déplacement'];

// Diagnostics dont la quantité est saisie manuellement (tarif unitaire × nb de prélèvements)
var PRELEVEMENTS_WITH_QTE = ['Prélèvement Amiante', 'Prélèvement Plomb'];

var DEVIS_DEPS_LIST = ['Garage','Cave','Grenier','Box','Parking','Local annexe','Sous-sol','Dépendance extérieure'];

// ─── STORAGE ───
function getAllDevis() {
  try { return JSON.parse(localStorage.getItem('dd_devis_list') || '[]'); } catch(e) { return []; }
}
function saveAllDevis(list) {
  localStorage.setItem('dd_devis_list', JSON.stringify(list));
}
function genDevisNumero() {
  var year  = new Date().getFullYear();
  var all   = getAllDevis();
  var seq   = all.filter(function(d) { return d.numero && d.numero.startsWith(year + '-'); }).length + 1;
  return year + '-' + String(seq).padStart(3, '0');
}

// ─── TOAST DEVIS ───
function _devisToast(msg, color) {
  var t = document.createElement('div');
  t.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:99999;'
    + 'background:'+(color||'#059669')+';color:#fff;padding:12px 20px;border-radius:12px;'
    + 'font-size:14px;font-weight:700;font-family:inherit;box-shadow:0 4px 16px rgba(0,0,0,.25);'
    + 'text-align:center;max-width:320px;pointer-events:none';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(function() { t.remove(); }, 3500);
}

// ─── VÉRIFICATION DE TOUTES LES SIGNATURES EN ATTENTE ───
// Vérifie TOUS les devis non signés, avec OU sans token local (fallback scan Firestore).
// showFeedback=true → affiche un toast du résultat
function verifierToutesSignaturesDevisAuto(callback, showFeedback) {
  var list      = getAllDevis();
  var FS_KEY    = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  var uid       = localStorage.getItem('fb_uid') || '';
  var unsigned  = list.filter(function(d) { return !(d.signature && d.signature.accepte); });
  var withToken = unsigned.filter(function(d) { return !!d.signature_token; });
  var noToken   = unsigned.filter(function(d) { return !d.signature_token; });

  if (!unsigned.length) {
    if (showFeedback) _devisToast('Aucun devis en attente de signature.', '#6B7280');
    if (callback) callback(false);
    return;
  }

  var updated = 0;
  var tasks   = withToken.length + (noToken.length > 0 && uid ? 1 : 0);
  var done    = 0;

  if (tasks === 0) {
    if (showFeedback) _devisToast('Connexion requise pour vérifier.', '#6B7280');
    if (callback) callback(false);
    return;
  }

  function _applySignature(idx, data) {
    list[idx].signature = {
      accepte:        true,
      signataire:     data.signataire || '',
      date_signature: data.signedAt   || new Date().toISOString(),
      signature_img:  data.signature_img || '',
      type:           'remote'
    };
    if (data.token) list[idx].signature_token = data.token;
    list[idx].statut = 'Accepté';
    // Consentement ADEME — enregistré depuis sign.html
    if (data.consentement_ademe) {
      list[idx].consentement_ademe    = true;
      list[idx].consentement_ademe_at = data.consentement_ademe_at || data.signedAt || new Date().toISOString();
    }
    updated++;
  }

  function _finish() {
    done++;
    if (done === tasks) {
      if (updated > 0) {
        saveAllDevis(list);
        renderDevisScreen('list');
        _devisToast('✅ ' + updated + ' devis signé(s) mis à jour !');
      } else if (showFeedback) {
        _devisToast('Aucune nouvelle signature trouvée.', '#6B7280');
      }
      if (callback) callback(updated > 0);
    }
  }

  // Devis avec token → lookup direct (rapide)
  withToken.forEach(function(devis) {
    var idx   = list.indexOf(devis);
    var fsUrl = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/'
              + devis.signature_token + '?key=' + FS_KEY;
    fetch(fsUrl)
      .then(function(r) { return r.json(); })
      .then(function(doc) {
        if (doc.fields && doc.fields.value) {
          var data;
          try { data = JSON.parse(doc.fields.value.stringValue); } catch(e) { data = null; }
          if (data && data.signed) _applySignature(idx, data);
        }
      })
      .catch(function() {})
      .then(_finish);
  });

  // Devis sans token → structured query Firestore filtrée par uid (B2)
  // Remplace le scan complet (pageSize=200) par une requête ciblée sur le champ uid.
  // Fonctionne uniquement pour les devis dont le document Firestore a uid comme champ
  // top-level (écrits via _envoyerDevisNetlify depuis la correction A6).
  if (noToken.length > 0 && uid) {
    var queryUrl2 = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents:runQuery?key=' + FS_KEY;
    var queryBody2 = {
      structuredQuery: {
        from: [{ collectionId: 'signatures' }],
        where: {
          fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: uid } }
        },
        limit: 50
      }
    };
    fetch(queryUrl2, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(queryBody2)
    })
      .then(function(r) { return r.json(); })
      .then(function(results) {
        (results || []).forEach(function(item) {
          var doc = item.document;
          if (!doc || !doc.fields || !doc.fields.value) return;
          var d;
          try { d = JSON.parse(doc.fields.value.stringValue); } catch(e) { return; }
          if (!d || !d.signed || d.uid !== uid) return;
          noToken.forEach(function(devis) {
            if (devis.signature && devis.signature.accepte) return;
            if (d.devisNumero === devis.numero) _applySignature(list.indexOf(devis), d);
          });
        });
      })
      .catch(function() {})
      .then(_finish);
  }
}
// ─── ÉCRAN DEVIS ───
function openDevis() {
  document.getElementById('devis-screen').classList.add('open');
  renderDevisScreen('list');
}
function closeDevis() {
  document.getElementById('devis-screen').classList.remove('open');
}

var _devisView     = 'list'; // 'list' | 'form'
var _devisEdit     = null;   // index du devis en cours d'édition
var _isSpecialMode = false;  // true quand on crée un nouveau devis spécial
var _isLibreMode   = false;  // true quand on crée un nouveau devis personnalisé

function renderDevisScreen(view) {
  _devisView = view || _devisView;
  var body = document.getElementById('devis-body');
  if (_devisView === 'form') {
    var devis = _devisEdit !== null ? (getAllDevis()[_devisEdit] || {}) : {};
    if (devis.type === 'special' || _isSpecialMode) renderDevisSpecialForm(body);
    else if (devis.type === 'libre' || _isLibreMode) renderDevisLibreForm(body);
    else renderDevisForm(body);
  } else {
    _isSpecialMode = false;
    _isLibreMode   = false;
    renderDevisList(body);
  }
}

var _devisFilter = '';
var _devisShowNew = false;

function renderDevisList(body) {
  var list   = getAllDevis();
  var sorted = list.slice().reverse();
  var nbSignesNouveaux = list.filter(function(d) { return d.signature_new; }).length;
  if (_devisShowNew) { sorted = sorted.filter(function(d) { return d.signature_new; }); }
  updateDevisBadge();

  if (_devisFilter) {
    var _df = _devisFilter.toUpperCase();
    sorted = sorted.filter(function(d) {
      return ((d.client_nom||'') + ' ' + (d.client_prenom||'') + ' ' + (d.client_societe||'')).toUpperCase().includes(_df)
          || (d.bien_adresse||'').toUpperCase().includes(_df)
          || (d.numero||'').toUpperCase().includes(_df);
    });
  }

  body.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:8px">
      <button onclick="_devisEdit=null;_isSpecialMode=false;renderDevisScreen('form')" style="flex:1;padding:14px;border-radius:12px;border:none;background:linear-gradient(135deg,#059669,#10B981);color:#fff;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit">
        ➕ Nouveau devis
      </button>
      <button onclick="verifierToutesSignaturesDevisAuto(null,true)" style="padding:14px 16px;border-radius:12px;border:1.5px solid #059669;background:#F0FDF4;color:#059669;font-size:18px;cursor:pointer" title="Vérifier si des clients ont signé">🔄</button>
      <button onclick="ouvrirParamRelances()" style="padding:14px 16px;border-radius:12px;border:1.5px solid #E2E5F0;background:#fff;color:#6B7280;font-size:18px;cursor:pointer" title="Relances automatiques">⚙️</button>
    </div>
    <button onclick="_devisEdit=null;_isSpecialMode=true;renderDevisScreen('form')" style="width:100%;padding:12px;border-radius:12px;border:2px dashed #F59E0B;background:#FFFBEB;color:#92400E;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">
      ⭐ Devis spécial — multi-biens (plusieurs appartements, même propriétaire...)
    </button>
    <button onclick="_devisEdit=null;_isLibreMode=true;renderDevisScreen('form')" style="width:100%;padding:12px;border-radius:12px;border:2px dashed #7C3AED;background:#F5F3FF;color:#5B21B6;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:16px">
      ✏️ Devis personnalisé — Amiante avant travaux, prélèvements, prestations libres...
    </button>
    ${nbSignesNouveaux > 0 ? `<div onclick="_devisShowNew=!_devisShowNew;renderDevisScreen('list')" style="background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:10px;padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer"><div style="display:flex;align-items:center;gap:10px"><span style="font-size:20px">✅</span><div><div style="font-weight:700;color:#065F46;font-size:13px">${nbSignesNouveaux} devis signé${nbSignesNouveaux>1?'s':''} !</div><div style="font-size:11px;color:#6B7280">${_devisShowNew ? '← Voir tous les devis' : 'Cliquer pour voir lesquels →'}</div></div></div><span style="font-size:18px">${_devisShowNew ? '✖' : '👁'}</span></div>` : ''}
    ${nbSignesNouveaux > 0 ? '<div style="text-align:right;margin-top:-8px;margin-bottom:12px"><button onclick="_marquerTousDevisLus()" style="background:none;border:none;font-size:12px;color:#6B7280;cursor:pointer;font-family:inherit;text-decoration:underline;padding:4px 0">✓ Tout marquer comme lu</button></div>' : ''}
    <input type="text" data-search="1" placeholder="🔍 Rechercher un client, un N° de devis..." value="${_devisFilter.replace(/"/g,'&quot;')}" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:10px"/>
    <div style="font-size:12px;color:#6B7280;margin-bottom:12px;font-weight:600">${sorted.length} devis${sorted.length !== list.length ? ' trouvé' + (sorted.length>1?'s':'') + ' sur ' + list.length : (list.length>1?' enregistrés':' enregistré')}</div>
    ${sorted.length === 0 ? '<div style="text-align:center;padding:40px;color:#6B7280">Aucun devis créé</div>' : ''}
    ${sorted.map(function(d, i) {
      var realIdx = list.indexOf(d);
      var statutClass = 'statut-' + (d.statut||'devis').toLowerCase()
        .replace(/é/g,'e').replace(/è/g,'e').replace(/ê/g,'e')
        .replace(/\s+/g,'_');
      return '<div class="devis-card" style="'+(d.signature && d.signature.accepte ? 'background:#F0FDF4;border:1.5px solid #6EE7B7;' : '')+'" onclick="_devisEdit='+realIdx+';renderDevisScreen(\'form\')">'
        + '<div class="devis-card-accent" style="background:#059669"></div>'
        + '<div style="padding-left:12px">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">'
        + '<div style="display:flex;align-items:center;gap:6px"><div class="devis-card-title">Devis N° '+(d.numero||'')+'</div>'+(d.signature_new ? '<span style="font-size:10px;font-weight:800;background:#059669;color:#fff;border-radius:20px;padding:2px 8px;letter-spacing:.5px;white-space:nowrap">🆕 NOUVEAU</span>' : '')+'</div>'
        + '<span class="statut-badge '+statutClass+'">'+(d.statut||'Devis')+'</span>'
        + '</div>'
        + '<div class="devis-card-sub">👤 '+(d.client_societe ? d.client_societe+' — ' : '')+(d.client_prenom||'')+' '+(d.client_nom||'')+''+(d.client_tel ? ' — <a href="tel:'+d.client_tel+'" onclick="event.stopPropagation()" style="color:#059669;font-weight:600;text-decoration:none">📞 '+d.client_tel+'</a>' : '')+'</div>'
        + '<div class="devis-card-sub">📍 '+(d.bien_adresse||'')+'</div>'
        + (d.mission_creee ? '<div class="devis-card-sub" style="color:#2D6A4F;font-weight:600">🏠 Mission créée</div>' : '')
        + (d.signature && d.signature.accepte ? '<div style="display:inline-block;margin-top:5px;background:#059669;color:#fff;font-size:11px;font-weight:700;border-radius:20px;padding:3px 10px;letter-spacing:.3px">✅ SIGNÉ — ' + d.signature.signataire + '</div>' : '')
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">'
        + '<div style="font-size:11px;color:#9ca3af">'+(d.date ? new Date(d.date).toLocaleDateString('fr-FR') : '')+'</div>'
        + '<div class="devis-card-amount">'+(function(){ var m = (d.prix_final && parseFloat(d.prix_final) > 0) ? parseFloat(d.prix_final) : (d.total_ht ? parseFloat(d.total_ht) : 0); return m > 0 ? m.toFixed(2)+' € HT' : ''; })()+'</div>'
        + '</div></div></div>';
    }).join('')}`;

  var _si = body.querySelector('input[data-search]');
  if (_si) {
    _si.addEventListener('input', function() { _devisFilter = this.value; renderDevisList(body); });
    if (_devisFilter) { _si.focus(); var _l = _devisFilter.length; _si.setSelectionRange(_l, _l); }
  }
}

function renderDevisForm(body) {
  var devis  = _devisEdit !== null ? (getAllDevis()[_devisEdit] || {}) : {};
  // Marquer comme lu si c'est un devis nouvellement signé
  if (devis.signature_new && _devisEdit !== null) {
    var _list = getAllDevis();
    _list[_devisEdit].signature_new = false;
    saveAllDevis(_list);
    devis = _list[_devisEdit];
    setTimeout(updateDevisBadge, 0);
  }
  var p      = getCompanyProfile();
  var tarifs = Object.assign({}, TARIFS_DEFAULT, JSON.parse(localStorage.getItem('dd_tarifs') || '{}'));
  // Pour un nouveau devis (diagnostics non encore définis), pré-cocher "Frais déplacement"
  var sel    = devis.diagnostics != null ? devis.diagnostics : ['Frais déplacement'];
  var selDeps = devis.dependances || [];
  var today  = new Date().toISOString().split('T')[0];
  var statuts = ['Devis','Accepté','Refusé','Intervention réalisée','Facturé','Payé','Annulé'];

  body.innerHTML = `
    <button onclick="typeof _devisBackCallback==='function'?_devisBackCallback():renderDevisScreen('list')" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#059669;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>

    ${devis.signature && devis.signature.accepte ? '<div style="background:#D1FAE5;border:1px solid #6EE7B7;border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:13px;color:#065F46">✍️ <strong>Accepté</strong> par ' + devis.signature.signataire + ' le ' + new Date(devis.signature.date_signature).toLocaleString('fr-FR') + '</div>' : ''}

    ${devis.mission_creee ? '<div style="background:#EDE9FE;border:1px solid #C4B5FD;border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:13px;color:#5B21B6">🏠 Ce devis a déjà été transformé en mission.</div>' : ''}

    <!-- ── Informations devis ── -->
    <div class="devis-section">
      <div class="devis-section-title">📄 Informations devis</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field">
          <label class="devis-label">Numéro</label>
          <input class="devis-input" id="dv-numero" type="text" value="${devis.numero || genDevisNumero()}" readonly style="background:#F5F6FA;color:#6B7280"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Date du devis</label>
          <input class="devis-input" id="dv-date" type="date" value="${devis.date || today}"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Statut</label>
          <select class="devis-select" id="dv-statut">
            ${statuts.map(function(s) { return '<option ' + ((devis.statut||'Devis')===s?'selected':'') + '>' + s + '</option>'; }).join('')}
          </select>
        </div>
        <div class="devis-field">
          <label class="devis-label">Date intervention prévue</label>
          <input class="devis-input" id="dv-date_mission" type="date" value="${devis.date_mission || today}"/>
        </div>
      </div>
    </div>

    <!-- ── Client ── -->
    <div class="devis-section">
      <div class="devis-section-title">👤 Client</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Société (optionnel)</label>
          <input class="devis-input" id="dv-client_societe" type="text" value="${devis.client_societe||''}" placeholder="Agence, notaire, propriétaire, SCI..."/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Nom</label>
          <input class="devis-input" id="dv-client_nom" type="text" value="${devis.client_nom||''}" placeholder="Dupont"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Prénom</label>
          <input class="devis-input" id="dv-client_prenom" type="text" value="${devis.client_prenom||''}" placeholder="Jean"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Téléphone</label>
          <input class="devis-input" id="dv-client_tel" type="tel" value="${devis.client_tel||''}"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Email</label>
          <input class="devis-input" id="dv-client_email" type="email" value="${devis.client_email||''}"/>
        </div>
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Adresse du bien</label>
          <input class="devis-input" id="dv-bien_adresse" type="text" value="${devis.bien_adresse||''}" placeholder="12 rue des Acacias, 75001 Paris"/>
          <a href="https://termite.com.fr/rechercher/" target="_blank" style="display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:11px;color:#059669;font-weight:600;text-decoration:none">🐜 Vérifier zone termites</a>
        </div>
        <div class="devis-field">
          <label class="devis-label">Type de bien</label>
          <select class="devis-select" id="dv-bien_type" onchange="_dvUpdateDAPP()">
            ${['Maison','Appartement','Local commercial','Immeuble','Partie commune','Cave / Box','Dépendance'].map(function(t) { return '<option ' + ((devis.bien_type||'Maison')===t?'selected':'') + '>' + t + '</option>'; }).join('')}
          </select>
        </div>
        <div class="devis-field">
          <label class="devis-label">Statut fiscal</label>
          <select class="devis-select" id="dv-statut_fiscal">
            <option ${(devis.statut_fiscal||p.statut_fiscal||'HT')==='HT'?'selected':''} value="HT">HT</option>
            <option ${(devis.statut_fiscal||p.statut_fiscal||'HT')==='TTC'?'selected':''} value="TTC">TTC</option>
          </select>
        </div>
      </div>
    </div>

    <!-- ── Coordonnées de facturation ── -->
    <div class="devis-section">
      <div class="devis-section-title">🧾 Coordonnées de facturation</div>
      <p style="font-size:12px;color:#6B7280;margin-bottom:10px">Si différentes du client — société, adresse de facturation... Laisse vide pour utiliser les infos client.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Société (optionnel)</label>
          <input class="devis-input" id="dv-fact_societe" type="text" value="${devis.fact_societe||''}" placeholder="Nom de la société si facturation société"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Nom facturation</label>
          <input class="devis-input" id="dv-fact_nom" type="text" value="${devis.fact_nom||''}" placeholder="Idem client si vide"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Prénom facturation</label>
          <input class="devis-input" id="dv-fact_prenom" type="text" value="${devis.fact_prenom||''}" placeholder="Idem client si vide"/>
        </div>
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Adresse de facturation</label>
          <input class="devis-input" id="dv-fact_adresse" type="text" value="${devis.fact_adresse||''}" placeholder="Idem adresse du bien si vide"/>
        </div>
      </div>
    </div>

    <!-- ── Le Bien ── -->
    <div class="devis-section">
      <div class="devis-section-title">🏠 Le Bien</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field">
          <label class="devis-label">Période de construction</label>
          <select class="devis-select" id="dv-periode_construction">
            <option value="" ${!devis.periode_construction?'selected':''}>— Non renseignée —</option>
            <option value="Avant 1949"  ${devis.periode_construction==='Avant 1949' ?'selected':''}>Avant 1949</option>
            <option value="1949-1997"   ${devis.periode_construction==='1949-1997'  ?'selected':''}>1949 — 1997</option>
            <option value="1997-2011"   ${devis.periode_construction==='1997-2011'  ?'selected':''}>1997 — 2011</option>
            <option value="Après 2011"  ${devis.periode_construction==='Après 2011' ?'selected':''}>À partir de 2012</option>
          </select>
        </div>
        <div class="devis-field">
          <label class="devis-label">Nombre de pièces</label>
          <input class="devis-input" id="dv-nb_pieces" type="number" min="1" max="99" value="${devis.nb_pieces||''}" placeholder="Ex : 4"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Surface (m²)</label>
          <input class="devis-input" id="dv-surface" type="number" min="1" max="9999" value="${devis.surface||''}" placeholder="Ex : 85"/>
        </div>
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Type de transaction</label>
          <select class="devis-select" id="dv-type_transaction" onchange="_dvUpdateDAPP()">
            <option value="" ${!devis.type_transaction?'selected':''}>— Non renseigné —</option>
            <option value="Vente" ${devis.type_transaction==='Vente'?'selected':''}>Vente</option>
            <option value="Location" ${devis.type_transaction==='Location'?'selected':''}>Location</option>
          </select>
        </div>
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Installation gaz</label>
          <select class="devis-select" id="dv-gaz">
            <option value="" ${!devis.gaz?'selected':''}>— Non renseigné —</option>
            <option value="oui" ${devis.gaz==='oui'?'selected':''}>Oui</option>
            <option value="non" ${devis.gaz==='non'?'selected':''}>Non</option>
          </select>
        </div>
      </div>
    </div>

    <!-- ── Dépendances ── -->
    <div class="devis-section">
      <div class="devis-section-title">🏗️ Dépendances</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px" id="dv-deps-grid">
        ${DEVIS_DEPS_LIST.map(function(d) {
          var isSel = selDeps.includes(d);
          return '<div class="deps-item ' + (isSel?'selected':'') + '" onclick="toggleDevisDep(this)" data-dep="' + d + '" style="' + (isSel?'border-color:#059669;background:#05966912':'') + '">'
            + '<input type="checkbox" ' + (isSel?'checked':'') + ' readonly style="accent-color:#059669;pointer-events:none"/>'
            + '<span style="font-size:13px">' + d + '</span>'
            + '</div>';
        }).join('')}
      </div>
      <div class="devis-field">
        <label class="devis-label">Dépendance personnalisée</label>
        <input class="devis-input" id="dv-dep-custom" type="text" value="${devis.dep_custom||''}" placeholder="Ex : Grange, Piscine..."/>
      </div>
    </div>

    <!-- ── Prestations ── -->
    <div class="devis-section">
      <div class="devis-section-title">🔬 Prestations</div>
      <p style="font-size:12px;color:#6B7280;margin-bottom:12px">Sélectionne les diagnostics — tarifs depuis ton profil</p>
      <button onclick="calculerDiagsAuto()" style="width:100%;padding:10px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366F1,#818CF8);color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">⚡ Calculer automatiquement les diagnostics obligatoires</button>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px" id="dv-diags-grid">
        ${DEVIS_DIAGNOSTICS_LIST.map(function(d) {
          var isSel = sel.includes(d);
          var tarif_manuel = devis.tarifs_manuels && devis.tarifs_manuels[d] !== undefined ? devis.tarifs_manuels[d] : (tarifs[d]||0);
          var isDAPP   = (d === 'DAPP');
          var isPrelev = PRELEVEMENTS_WITH_QTE.indexOf(d) >= 0;
          var qte_prel = isPrelev ? (devis.qte_manuels && devis.qte_manuels[d] ? devis.qte_manuels[d] : 1) : 1;
          return '<div class="diag-item ' + (isSel?'selected':'') + '" style="overflow:hidden;min-width:0;'
            + (isSel?'border-color:#059669;background:#05966912':'') + '"'
            + (isDAPP ? ' data-dapp-item="1"' : '')
            + ' onclick="toggleDevisDiag(this,\'' + d + '\')">'
            + '<input type="checkbox" ' + (isSel?'checked':'') + ' readonly style="accent-color:#059669;pointer-events:none;flex-shrink:0"/>'
            + '<span style="font-size:12px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + d + '</span>'
            + (isDAPP ? '<span style="font-size:8px;color:#F59E0B;font-weight:700;flex-shrink:0;margin-right:2px">A</span>' : '')
            + (isPrelev ? '<input type="number" class="dv-qte-input" data-diag="' + d + '" value="' + qte_prel + '" min="1" step="1" onclick="event.stopPropagation()" onchange="updateDevisTotal()" title="Nombre de prélèvements" style="width:24px;font-size:11px;color:#6366F1;font-weight:700;text-align:center;border:none;border-bottom:1px dashed #A5B4FC;background:transparent;outline:none;padding:0;flex-shrink:0"/><span style="font-size:10px;color:#6366F1;flex-shrink:0">×</span>' : '')
            + '<input type="number" class="dv-tarif-input" data-diag="' + d + '" value="' + tarif_manuel + '" min="0" step="5" onclick="event.stopPropagation()" onchange="updateDevisTotal()" style="width:44px;font-size:11px;color:#059669;font-weight:700;text-align:right;border:none;border-bottom:1px dashed #A7F3D0;background:transparent;outline:none;padding:0 1px;flex-shrink:0"/>'
            + '<span style="font-size:11px;color:#9ca3af;flex-shrink:0">€</span>'
            + '</div>';
        }).join('')}
      </div>
      <div style="margin-top:6px;font-size:11px;color:#9ca3af;text-align:right">✏️ Prix modifiable par diagnostic pour ce devis uniquement</div>
      <div id="dpe-immeuble-detail-wrap" style="display:${sel.includes('DPE Immeuble')?'block':'none'};margin-top:10px;padding:12px;background:#FFF7ED;border:1.5px solid #FED7AA;border-radius:10px">
        <label style="font-size:12px;font-weight:700;color:#C2410C;display:block;margin-bottom:6px">🏢 Détail des logements — DPE Immeuble</label>
        <textarea id="dv-dpe-immeuble-detail" rows="3" placeholder="Ex : 10 logements — 4 T1 (35m²), 4 T2 (55m²), 2 T3 (72m²)" style="width:100%;padding:8px 10px;border-radius:8px;border:1.5px solid #FED7AA;font-size:12px;font-family:inherit;resize:vertical;outline:none;box-sizing:border-box;background:#fff">${devis.dpe_immeuble_detail||''}</textarea>
        <div style="font-size:10px;color:#9CA3AF;margin-top:4px">Cette liste apparaîtra sur le devis et la facture PDF</div>
      </div>
      <div style="margin-top:10px;padding:14px;background:#F0FDF4;border-radius:10px;border:1px solid #BBF7D0">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <span style="font-size:13px;font-weight:700;color:#065F46">Sous-total HT</span>
          <span id="dv-subtotal-display" style="font-size:15px;font-weight:800;color:#059669">${parseFloat(devis.total_ht_brut||devis.total_ht||0).toFixed(2)} €</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
          <span style="font-size:12px;color:#6B7280;white-space:nowrap">🏷️ Remise</span>
          <input id="dv-remise-pct" type="number" min="0" max="100" step="1" value="${devis.remise_pct||0}" onchange="updateDevisRemisePct()" style="width:54px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>
          <span style="font-size:12px;color:#6B7280">%</span>
          <span style="font-size:12px;color:#9ca3af">ou</span>
          <input id="dv-remise-eur" type="number" min="0" step="1" value="${parseFloat(devis.remise_eur||0).toFixed(2)}" onchange="updateDevisRemiseEur()" style="width:64px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>
          <span style="font-size:12px;color:#6B7280">€</span>
        </div>
        <div id="dv-remise-line" style="${(devis.remise_eur||0)>0?'':'display:none'};font-size:12px;color:#EF4444;text-align:right;margin-bottom:4px">
          - <span id="dv-remise-display">${parseFloat(devis.remise_eur||0).toFixed(2)}</span> € de remise
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid #BBF7D0">
          <span style="font-size:14px;font-weight:700;color:#065F46">Total HT</span>
          <span id="dv-total-display" style="font-size:18px;font-weight:800;color:#059669">${parseFloat(devis.total_ht||0).toFixed(2)} €</span>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #BBF7D0">
          <button type="button" onclick="appliquerGrilleTarifaire()" style="width:100%;padding:9px;border-radius:9px;border:2px solid #2D6A4F;background:#F0FDF4;color:#2D6A4F;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">📊 Appliquer la grille tarifaire</button>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:12px;color:#6B7280;white-space:nowrap;font-weight:600">Prix forfaitaire</span>
            <input id="dv-prix_final" type="number" min="0" step="1"
              value="${devis.prix_final && devis.prix_final > 0 ? parseFloat(devis.prix_final) : ''}"
              placeholder="Vide = calcul auto"
              style="flex:1;padding:5px 7px;border-radius:6px;border:1.5px solid #BBF7D0;font-size:13px;font-family:inherit;outline:none;color:#059669;font-weight:700"/>
            <span style="font-size:12px;color:#6B7280">€ HT</span>
          </div>
          <div style="font-size:10px;color:#9ca3af;margin-top:3px">Si renseigné, remplace le total dans le PDF et l'e-mail</div>
        </div>
      </div>
    </div>

    <!-- ── Actions ── -->
    <button class="devis-btn-primary" onclick="saveDevisForm()">💾 Enregistrer le devis</button>
    ${(devis.invariant_data || (devis.upload_docs && devis.upload_docs.length)) ? '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding:10px 14px;background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:10px;font-size:12px;color:#065F46;font-weight:600">' + (devis.invariant_data ? '<span>✅ Invariant fiscal reçu</span>' : '') + (devis.upload_docs && devis.upload_docs.length ? '<span>📂 ' + devis.upload_docs.length + ' doc(s) reçu(s)</span>' : '') + '</div>' : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
      <button onclick="if(_devisEdit!==null && getAllDevis()[_devisEdit]) genererPDFDevis(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>📄 Générer PDF</button>
      <button onclick="if(_devisEdit!==null && getAllDevis()[_devisEdit]) _envoyerDevisNetlify(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>✉️ Envoyer mail</button>
    </div>
    ${!(devis.signature && devis.signature.accepte) ? '<button id="btn-verif-sig" onclick="verifierSignatureDistante()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #059669;background:#F0FDF4;color:#059669;font-size:14px;font-weight:700;font-family:inherit;margin-bottom:10px;cursor:pointer">🔄 Vérifier si le client a signé</button>' : ''}
    ${devis.signature && devis.signature.accepte && (devis.signature.signature_img || devis.signature.image) ? '<button onclick="genererPDFSigne(getAllDevis()[_devisEdit])" style="width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">📄 Télécharger le devis signé</button>' : ''}
    ${devis.consentement_ademe ? '<div style="margin-bottom:10px;padding:10px 14px;background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:10px;font-size:13px;color:#065F46;font-weight:600">✅ Consentement ADEME accepté' + (devis.consentement_ademe_at ? ' le ' + new Date(devis.consentement_ademe_at).toLocaleDateString('fr-FR') : '') + '</div>' : (devis.signature && devis.signature.accepte ? '<div style="margin-bottom:10px;padding:10px 14px;background:#FEF3C7;border:1.5px solid #FCD34D;border-radius:10px;font-size:12px;color:#92400E;font-weight:600">⚠️ Consentement ADEME non enregistré</div>' : '')}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
      <button onclick="convertirEnFacture()" style="padding:12px;border-radius:10px;border:2px solid #5B21B6;background:#fff;color:#5B21B6;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>📋 Convertir facture</button>
      <button onclick="convertirEnMission()" style="padding:12px;border-radius:10px;border:2px solid #E8650A;background:#fff;color:#E8650A;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>🏠 Créer mission</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
      <button onclick="ouvrirRelance()" style="padding:12px;border-radius:10px;border:2px solid #6366F1;background:#fff;color:#6366F1;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>📨 Relancer client</button>
      <button onclick="ouvrirEnvoiDocuments()" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:${_devisEdit===null?'not-allowed':'pointer'};opacity:${_devisEdit===null?.4:1}" ${_devisEdit===null?'disabled':''}>📄 Docs réglementaires</button>
    </div>
    <button onclick="ouvrirOCR()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #D97706;background:#fff;color:#D97706;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">📷 Préremplir depuis une photo</button>
    ${p.lien_paiement ? '<button onclick="window.open(\'' + p.lien_paiement + '\',\'_blank\')" style="width:100%;padding:12px;border-radius:10px;border:2px solid #0891B2;background:linear-gradient(135deg,#0891B2,#0E7490);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">💳 Lien de paiement en ligne</button>' : ''}
    ${_devisEdit !== null ? '<button onclick="supprimerDevis()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #EF4444;background:#fff;color:#EF4444;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer ce devis</button>' : ''}`;

  updateDevisTotal();

  // ─── Autocomplétion clients ───
  setTimeout(function() {
    if (typeof clientsAutocomplete === 'function') {
      var nomEl    = document.getElementById('dv-client_nom');
      var prenomEl = document.getElementById('dv-client_prenom');
      var telEl    = document.getElementById('dv-client_tel');
      var emailEl  = document.getElementById('dv-client_email');
      if (nomEl) {
        nomEl.addEventListener('input', function() {
          clientsAutocomplete(nomEl, telEl, prenomEl, emailEl);
        });
      }
      if (prenomEl) {
        prenomEl.addEventListener('input', function() {
          clientsAutocomplete(nomEl, telEl, prenomEl, emailEl);
        });
      }
    }
  }, 50);
}

// ─── DAPP — auto-cochage selon type de transaction + bien ──────────────
// DAPP toujours visible dans la grille ; auto-coché pour Location + Appartement
function _dvUpdateDAPP() {
  var txn  = (document.getElementById('dv-type_transaction') || {}).value || '';
  var type = (document.getElementById('dv-bien_type') || {}).value || '';
  var shouldCheck = (txn === 'Location' && type === 'Appartement');
  var item = document.querySelector('#dv-diags-grid [data-dapp-item]');
  if (!item) return;
  // DAPP reste toujours visible — on ne le cache jamais
  item.style.display = '';
  var cb = item.querySelector('input[type="checkbox"]');
  if (shouldCheck) {
    if (cb && !cb.checked) {
      cb.checked = true;
      item.classList.add('selected');
      item.style.borderColor = '#059669';
      item.style.background  = '#05966912';
    }
  }
  // Si les conditions ne sont pas remplies on ne décoche PAS automatiquement
  // (l'utilisateur peut avoir coché DAPP manuellement)
  updateDevisTotal();
}

// Mise à jour DAPP pour un lot du devis spécial standard
function _dsUpdateLotDAPP(idx) {
  var txn  = (document.getElementById('dv-type_transaction') || {}).value || '';
  var type = (document.getElementById('ds-lot-'+idx+'-type') || {}).value || '';
  var shouldCheck = (txn === 'Location' && type === 'Appartement');
  var item = document.querySelector('[data-dapp-lot-item="'+idx+'"]');
  if (!item) return;
  // DAPP toujours visible — on ne le cache jamais
  item.style.display = '';
  var cb = item.querySelector('input[type="checkbox"]');
  if (shouldCheck) {
    if (cb && !cb.checked) {
      cb.checked = true;
      item.classList.add('selected');
      item.style.borderColor = '#059669';
      item.style.background  = '#05966912';
    }
  }
  // On ne décoche pas automatiquement si l'utilisateur l'a coché manuellement
  updateSpecialTotal();
}

// ─── TOGGLE ───
function toggleDevisDiag(el, diag) {
  el.classList.toggle('selected');
  var isSel = el.classList.contains('selected');
  el.querySelector('input').checked = isSel;
  el.style.borderColor = isSel ? '#059669' : '';
  el.style.background  = isSel ? '#05966912' : '';
  // Champ détail logements — visible uniquement si DPE Immeuble est coché
  if (diag === 'DPE Immeuble') {
    var wrap = document.getElementById('dpe-immeuble-detail-wrap');
    if (wrap) wrap.style.display = isSel ? 'block' : 'none';
  }
  updateDevisTotal();
}

function toggleDevisDep(el) {
  el.classList.toggle('selected');
  var isSel = el.classList.contains('selected');
  el.querySelector('input').checked = isSel;
  el.style.borderColor = isSel ? '#059669' : '';
  el.style.background  = isSel ? '#05966912' : '';
}

// ─── GRILLE TARIFAIRE — Application dans le devis ───
function appliquerGrilleTarifaire() {
  if (typeof getGrilleTarifaire !== 'function') { _devisToast('Module grille non chargé.','#EF4444'); return; }
  var g = getGrilleTarifaire();
  if (!g.active) { _devisToast('Grille tarifaire non activée.\nActive-la dans tes Tarifs.','#F59E0B'); return; }

  var surface = parseFloat((document.getElementById('dv-surface')||{}).value) || 0;
  if (surface <= 0) { _devisToast('Renseigne la surface du bien d\'abord.','#EF4444'); return; }

  // Diagnostics exclus du comptage (add-ons à tarif fixe ou neutres)
  var fixedMap = {
    'ERP':                  g.tarifs_fixes.erp_seul,
    'Prélèvement Amiante':  g.tarifs_fixes.prelevement_amiante,
    'Prélèvement Plomb':    g.tarifs_fixes.prelevement_plomb
  };
  var excluded = ['Frais déplacement','ERP','Prélèvement Amiante','Prélèvement Plomb'];

  var nbDiags    = 0;
  var addOnTotal = 0;

  document.querySelectorAll('#dv-diags-grid .diag-item.selected').forEach(function(el) {
    var spans = el.querySelectorAll('span');
    var name  = '';
    for (var i = 0; i < spans.length; i++) {
      var t = spans[i].textContent.trim();
      if (t && isNaN(t) && t.indexOf('€') === -1) { name = t; break; }
    }
    if (!name) return;
    if (fixedMap[name] !== undefined) {
      addOnTotal += fixedMap[name];
    } else if (name !== 'Frais déplacement') {
      nbDiags++;
    }
  });

  if (nbDiags === 0) { _devisToast('Sélectionne au moins un diagnostic principal.','#EF4444'); return; }

  // Ligne dans la grille (plafonné à 6)
  var row = Math.min(nbDiags, 6) - 1;

  // Prix de la grille selon la surface
  var grillePrice = 0;
  if      (surface <= 60)  grillePrice = g.grille[row][0];
  else if (surface <= 90)  grillePrice = g.grille[row][1];
  else if (surface <= 120) grillePrice = g.grille[row][2];
  else if (surface <= 150) grillePrice = g.grille[row][3];
  else {
    var base     = g.grille[row][3];
    var tranches = Math.ceil((surface - 150) / 50);
    grillePrice  = base + tranches * (g.majoration_150_pct / 100) * base;
  }

  var total = Math.round(grillePrice + addOnTotal);

  var pf = document.getElementById('dv-prix_final');
  if (pf) {
    pf.value = total;
    updateDevisTotal();
    _devisToast('✅ Grille appliquée : ' + total + ' € HT'
      + (addOnTotal > 0 ? ' (dont ' + addOnTotal + ' € add-ons)' : ''));
  }
}

// ─── CALCUL TOTAL ───
function updateDevisTotal() {
  // Calcule le sous-total en lisant les prix manuels des inputs
  var subtotal = 0;
  document.querySelectorAll('#dv-diags-grid .diag-item.selected').forEach(function(el) {
    var inp    = el.querySelector('.dv-tarif-input');
    var qteInp = el.querySelector('.dv-qte-input');
    var price  = inp ? (parseFloat(inp.value) || 0) : 0;
    var qty    = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
    subtotal  += price * qty;
  });
  var remisePct  = parseFloat(document.getElementById('dv-remise-pct')?.value) || 0;
  var remiseEur  = subtotal * remisePct / 100;
  // Si l'utilisateur a saisi une remise en € manuellement, l'utiliser
  var remiseEurInput = parseFloat(document.getElementById('dv-remise-eur')?.value) || 0;
  if (document.activeElement && document.activeElement.id === 'dv-remise-eur') {
    remiseEur = remiseEurInput;
  }
  var total = Math.max(0, subtotal - remiseEur);
  var sub   = document.getElementById('dv-subtotal-display');
  var disp  = document.getElementById('dv-total-display');
  var rDisp = document.getElementById('dv-remise-display');
  var rLine = document.getElementById('dv-remise-line');
  if (sub)   sub.textContent  = subtotal.toFixed(2) + ' €';
  if (disp)  disp.textContent = total.toFixed(2) + ' €';
  if (rDisp) rDisp.textContent = remiseEur.toFixed(2);
  if (rLine) rLine.style.display = remiseEur > 0 ? '' : 'none';
}

function updateDevisRemisePct() {
  var subtotal  = 0;
  document.querySelectorAll('#dv-diags-grid .diag-item.selected').forEach(function(el) {
    var inp    = el.querySelector('.dv-tarif-input');
    var qteInp = el.querySelector('.dv-qte-input');
    var price  = inp ? (parseFloat(inp.value) || 0) : 0;
    var qty    = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
    subtotal  += price * qty;
  });
  var pct = parseFloat(document.getElementById('dv-remise-pct')?.value) || 0;
  var eur = subtotal * pct / 100;
  var eurInp = document.getElementById('dv-remise-eur');
  if (eurInp) eurInp.value = eur.toFixed(2);
  updateDevisTotal();
}

function updateDevisRemiseEur() {
  var subtotal = 0;
  document.querySelectorAll('#dv-diags-grid .diag-item.selected').forEach(function(el) {
    var inp    = el.querySelector('.dv-tarif-input');
    var qteInp = el.querySelector('.dv-qte-input');
    var price  = inp ? (parseFloat(inp.value) || 0) : 0;
    var qty    = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
    subtotal  += price * qty;
  });
  var eur = parseFloat(document.getElementById('dv-remise-eur')?.value) || 0;
  var pct = subtotal > 0 ? (eur / subtotal * 100) : 0;
  var pctInp = document.getElementById('dv-remise-pct');
  if (pctInp) pctInp.value = pct.toFixed(1);
  updateDevisTotal();
}

// ─── LECTURE FORMULAIRE ───
function getDevisFormData() {
  var p       = getCompanyProfile();
  var selDiags = Array.from(document.querySelectorAll('#dv-diags-grid .diag-item.selected')).map(function(el) {
    return el.querySelector('span.diag-name, span').textContent;
  });
  var selDeps = Array.from(document.querySelectorAll('#dv-deps-grid .deps-item.selected')).map(function(el) {
    return el.getAttribute('data-dep');
  });
  // Tarifs manuels par diagnostic
  var tarifs_manuels = {};
  document.querySelectorAll('#dv-diags-grid .dv-tarif-input').forEach(function(inp) {
    tarifs_manuels[inp.dataset.diag] = parseFloat(inp.value) || 0;
  });
  // Quantités prélèvements
  var qte_manuels = {};
  document.querySelectorAll('#dv-diags-grid .dv-qte-input').forEach(function(inp) {
    qte_manuels[inp.dataset.diag] = Math.max(1, parseInt(inp.value) || 1);
  });
  // Calculs avec tarifs manuels (et quantités pour les prélèvements)
  var totalBrut = selDiags.reduce(function(s, d) {
    var price = tarifs_manuels[d] !== undefined ? tarifs_manuels[d] : 0;
    var qty   = (PRELEVEMENTS_WITH_QTE.indexOf(d) >= 0 && qte_manuels[d]) ? qte_manuels[d] : 1;
    return s + price * qty;
  }, 0);
  var remise_pct = parseFloat(document.getElementById('dv-remise-pct')?.value) || 0;
  var remise_eur = parseFloat(document.getElementById('dv-remise-eur')?.value) || 0;
  var totalHt   = Math.max(0, totalBrut - remise_eur);
  return {
    numero:               document.getElementById('dv-numero')?.value              || '',
    date:                 document.getElementById('dv-date')?.value                || '',
    date_mission:         document.getElementById('dv-date_mission')?.value        || '',
    statut:               document.getElementById('dv-statut')?.value              || 'Devis',
    client_societe:       document.getElementById('dv-client_societe')?.value      || '',
    client_nom:           document.getElementById('dv-client_nom')?.value          || '',
    client_prenom:        document.getElementById('dv-client_prenom')?.value       || '',
    client_tel:           document.getElementById('dv-client_tel')?.value          || '',
    client_email:         document.getElementById('dv-client_email')?.value        || '',
    fact_societe:         document.getElementById('dv-fact_societe')?.value        || '',
    fact_nom:             document.getElementById('dv-fact_nom')?.value            || '',
    fact_prenom:          document.getElementById('dv-fact_prenom')?.value         || '',
    fact_adresse:         document.getElementById('dv-fact_adresse')?.value        || '',
    bien_adresse:         document.getElementById('dv-bien_adresse')?.value        || '',
    bien_type:            document.getElementById('dv-bien_type')?.value           || '',
    statut_fiscal:        document.getElementById('dv-statut_fiscal')?.value       || p.statut_fiscal || 'HT',
    periode_construction: document.getElementById('dv-periode_construction')?.value || '',
    nb_pieces:            document.getElementById('dv-nb_pieces')?.value            || '',
    surface:              document.getElementById('dv-surface')?.value              || '',
    type_transaction:     document.getElementById('dv-type_transaction')?.value     || '',
    gaz:                  document.getElementById('dv-gaz')?.value                  || '',
    dependances:          selDeps,
    dep_custom:           (document.getElementById('dv-dep-custom')?.value || '').trim(),
    taux_tva:             p.taux_tva || 20,
    diagnostics:          selDiags,
    tarifs_manuels:       tarifs_manuels,
    qte_manuels:          qte_manuels,
    total_ht_brut:        totalBrut,
    remise_pct:           remise_pct,
    remise_eur:           remise_eur,
    total_ht:             totalHt,
    total_ttc:            totalHt * (1 + (p.taux_tva || 20) / 100),
    prix_final:           parseFloat(document.getElementById('dv-prix_final')?.value) || 0,
    dpe_immeuble_detail:  (document.getElementById('dv-dpe-immeuble-detail')?.value || '').trim(),
    savedAt:              new Date().toISOString(),
    signature:            (_devisEdit !== null ? (getAllDevis()[_devisEdit]?.signature || null) : null),
    mission_creee:        (_devisEdit !== null ? (getAllDevis()[_devisEdit]?.mission_creee || false) : false),
  };
}

// ─── SAUVEGARDE ───
function saveDevisForm() {
  var data = getDevisFormData();
  if (!data.client_nom && !data.client_societe) {
    alert('Renseigne au moins le nom ou la société du client avant d\'enregistrer.');
    return;
  }
  var list = getAllDevis();
  if (_devisEdit !== null) {
    // Préserver l'id existant (lire depuis localStorage qui est toujours à jour après sync)
    var existing = list[_devisEdit] || {};
    data.id        = existing.id        || _genId();
    data.updatedAt = Date.now();
    list[_devisEdit] = data;
  } else {
    // Regénérer le numéro sur la liste fraîche pour éviter les doublons multi-appareil
    data.numero    = genDevisNumero();
    data.id        = _genId();
    data.updatedAt = Date.now();
    list.push(data);
    _devisEdit = list.length - 1;
  }
  saveAllDevis(list);
  var btn = document.querySelector('.devis-btn-primary');
  if (btn) { btn.textContent = '✅ Enregistré !'; btn.style.background = '#22C55E'; }
  setTimeout(function() { renderDevisScreen('form'); }, 1200);
}

// ─── SUPPRESSION ───
function supprimerDevis() {
  if (!confirm('Supprimer ce devis définitivement ?')) return;
  var list = getAllDevis();
  list.splice(_devisEdit, 1);
  saveAllDevis(list);
  _devisEdit = null;
  renderDevisScreen('list');
}

// ─── CONVERTIR EN FACTURE ───
function convertirEnFacture() {
  var devis = getAllDevis()[_devisEdit];
  if (!devis) return;
  _factureFromDevis = devis;
  _factureEdit = null;
  closeDevis();
  openFacture();
}

// ─── CONVERTIR EN MISSION ───
function convertirEnMission() {
  var devis = getAllDevis()[_devisEdit];
  if (!devis) { alert('Enregistre d\'abord le devis avant de créer une mission.'); return; }
  if (devis.mission_creee) {
    if (!confirm('Une mission a déjà été créée depuis ce devis.\nEn créer une nouvelle quand même ?')) return;
  }
  var list = getAllDevis();
  if (list[_devisEdit].statut === 'Devis') list[_devisEdit].statut = 'Accepté';
  list[_devisEdit].mission_creee = true;
  saveAllDevis(list);
  window._devisToMission = devis;
  closeDevis();
  openMission();
}

// ─── ENVOI MAIL DEVIS + DOCUMENTS ───
// ─── HELPERS ───
function _generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function _buildEmailHtml(devis, p, signUrl, invariantUrl, uploadUrl) {
  var montant = (devis.prix_final && parseFloat(devis.prix_final) > 0)
    ? parseFloat(devis.prix_final)
    : parseFloat(devis.total_ht || 0);
  // A2 : adapter la liste de prestations selon le type de devis
  var diagsHtml = '';
  if (devis.type === 'special') {
    // Devis multi-lots : agréger les diagnostics de tous les lots (sans doublons)
    var _allDiags = [];
    (devis.lots || []).forEach(function(lot) {
      (lot.diagnostics || []).forEach(function(d) {
        if (_allDiags.indexOf(d) === -1) _allDiags.push(d);
      });
    });
    diagsHtml = _allDiags.map(function(d) { return '<li style="padding:3px 0">' + d + '</li>'; }).join('');
    if (!diagsHtml) diagsHtml = '<li style="padding:3px 0">Diagnostics multi-biens — ' + (devis.lots||[]).length + ' lot(s)</li>';
  } else if (devis.type === 'libre') {
    // Devis libre : afficher les lignes de prestations
    diagsHtml = (devis.lignes || []).map(function(l) {
      return '<li style="padding:3px 0">' + (l.libelle || '') + '</li>';
    }).join('');
    if (!diagsHtml) diagsHtml = '<li style="padding:3px 0">' + (devis.intitule_mission || 'Prestations personnalisées') + '</li>';
  } else {
    // Devis standard
    diagsHtml = (devis.diagnostics || []).map(function(d) {
      return '<li style="padding:3px 0">' + d + '</li>';
    }).join('');
  }
  var dateStr = devis.date ? new Date(devis.date).toLocaleDateString('fr-FR') : '';
  var dateMissionStr = devis.date_mission ? new Date(devis.date_mission).toLocaleDateString('fr-FR') : 'À définir';
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"></head>'
    + '<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:0;color:#1f2937">'
    + '<div style="background:linear-gradient(135deg,#2D6A4F,#059669);padding:24px;text-align:center">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">' + (p.nom_societe || 'DELY DIAG') + '</h1>'
    + '<p style="color:rgba(255,255,255,.8);margin:5px 0 0;font-size:12px">' + (p.adresse || '') + (p.telephone ? ' &bull; ' + p.telephone : '') + '</p>'
    + '</div>'
    + '<div style="padding:28px 24px;background:#fff;border:1px solid #e5e7eb;border-top:none">'
    + '<p>Bonjour <strong>' + (devis.client_prenom || '') + ' ' + (devis.client_nom || '') + '</strong>,</p>'
    + '<p style="margin-top:12px">Veuillez trouver ci-joint votre devis <strong>N&deg;&nbsp;' + (devis.numero || '') + '</strong> du ' + dateStr + '.</p>'
    + '<div style="background:#f9fafb;border-radius:8px;padding:14px;margin:16px 0">'
    + '<div style="font-size:12px;color:#6b7280;margin-bottom:2px">Adresse du bien</div>'
    + '<div style="font-weight:600">' + (devis.bien_adresse || '') + '</div>'
    + (devis.type === 'libre'
      ? (devis.intitule_mission ? '<div style="font-size:12px;color:#6b7280;margin-top:6px">' + devis.intitule_mission + '</div>' : '')
      : (devis.bien_type ? '<div style="font-size:12px;color:#6b7280;margin-top:6px">' + devis.bien_type + (devis.type_transaction ? ' &mdash; ' + devis.type_transaction : '') + '</div>' : ''))
    + '<div style="font-size:12px;color:#6b7280;margin-top:6px">Intervention prévue le ' + dateMissionStr + '</div>'
    + '</div>'
    + '<h3 style="color:#2D6A4F;font-size:14px;margin-bottom:8px">Prestations incluses :</h3>'
    + '<ul style="margin:0;padding-left:20px;font-size:13px">' + diagsHtml + '</ul>'
    + '<div style="background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:10px;padding:18px;margin:20px 0;text-align:center">'
    + '<div style="color:#6b7280;font-size:12px;margin-bottom:4px">Montant total</div>'
    + '<div style="color:#059669;font-size:26px;font-weight:800">' + montant.toFixed(2) + ' &euro; ' + (devis.statut_fiscal || 'HT') + '</div>'
    + '</div>'
    + '<div style="text-align:center;margin:24px 0">'
    + '<a href="' + signUrl + '" style="display:inline-block;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;text-decoration:none;padding:16px 36px;border-radius:10px;font-weight:700;font-size:15px">'
    + '✍️ Signer le devis en ligne</a>'
    + '<p style="font-size:11px;color:#9ca3af;margin-top:8px">Ou copiez ce lien : ' + signUrl + '</p>'
    + '</div>'
    + (invariantUrl ? '<div style="text-align:center;margin:16px 0;padding:14px;background:#fffbeb;border:1.5px solid #fcd34d;border-radius:10px">'
      + '<p style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:10px">📋 Invariant fiscal — obligatoire</p>'
      + '<a href="' + invariantUrl + '" style="display:inline-block;background:#fef3c7;border:2px solid #f59e0b;color:#78350f;text-decoration:none;padding:11px 24px;border-radius:9px;font-weight:700;font-size:14px">📋 Remplir mon invariant fiscal</a>'
      + '<p style="font-size:11px;color:#9ca3af;margin-top:7px">Ou copiez ce lien : ' + invariantUrl + '</p>'
      + '</div>' : '')
    + (uploadUrl ? '<div style="text-align:center;margin:16px 0;padding:14px;background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:10px">'
      + '<p style="font-size:12px;font-weight:700;color:#1D4ED8;margin-bottom:10px">📂 Envoyez vos documents</p>'
      + '<a href="' + uploadUrl + '" style="display:inline-block;background:#dbeafe;border:2px solid #93c5fd;color:#1e40af;text-decoration:none;padding:11px 24px;border-radius:9px;font-weight:700;font-size:14px">📂 Envoyer mes documents</a>'
      + '<p style="font-size:11px;color:#9ca3af;margin-top:7px">Ou copiez ce lien : ' + uploadUrl + '</p>'
      + '</div>' : '')
    + '<p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:14px;margin-top:14px">Les documents réglementaires (CGV, CGI, Consentement) sont joints à cet email. Ce devis est valable 30 jours.</p>'
    + '<p style="margin-top:14px">Cordialement,<br><strong>' + (p.nom_societe || '') + '</strong>'
    + (p.telephone ? '<br>' + p.telephone : '')
    + (p.email ? ' &bull; ' + p.email : '')
    + '</p>'
    + '</div>'
    + '<div style="background:#f9fafb;padding:12px 24px;text-align:center;font-size:10px;color:#9ca3af;border:1px solid #e5e7eb;border-top:none">'
    + (p.nom_societe || 'Coup 2 Pouce')
    + (p.siret ? ' &bull; SIRET ' + p.siret : '')
    + '</div>'
    + '</body></html>';
}

// ─── ENVOI MAIL DEVIS via Netlify Function + Resend ───
function _envoyerDevisNetlify(devis) {
  if (!devis) { alert('Devis introuvable.'); return; }
  if (!devis.client_email) {
    alert('Renseigne d\'abord l\'email du client dans le devis avant d\'envoyer.');
    return;
  }

  var btn = document.querySelector('[onclick*="_envoyerDevisNetlify"]');
  if (btn) { btn.textContent = '⏳ Préparation...'; btn.disabled = true; }

  var p = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};

  // 1. Générer token de signature
  var token   = _generateUUID();
  var signUrl = window.location.origin + '/sign.html?token=' + token;
  // Urls invariant fiscal + upload — définies après succès PDF dans FileReader
  var _invUrl = '';
  var _uplUrl = '';

  // 2. Données pour Firestore (page de signature client)
  // A2 — Calcul diagnostics selon le type de devis (spécial, libre ou standard)
  var _fsDiags = [];
  if (devis.type === 'special') {
    (devis.lots || []).forEach(function(lot) {
      (lot.diagnostics || []).forEach(function(diagItem) {
        if (_fsDiags.indexOf(diagItem) === -1) _fsDiags.push(diagItem);
      });
    });
  } else if (devis.type === 'libre') {
    _fsDiags = (devis.lignes || []).map(function(l) { return l.libelle || ''; }).filter(Boolean);
  } else {
    _fsDiags = devis.diagnostics || [];
  }
  // A4 — Résumé lisible du type de bien (affiché sur la page de signature client)
  var _fsTypeResume = '';
  if (devis.type === 'special') {
    _fsTypeResume = 'Multi-biens — ' + (devis.lots || []).length + ' lot(s)';
  } else if (devis.type === 'libre') {
    _fsTypeResume = devis.intitule_mission || 'Devis personnalisé';
  } else {
    _fsTypeResume = [devis.bien_type, devis.type_transaction].filter(Boolean).join(' — ');
  }
  var fsData = {
    devisNumero:      devis.numero || '',
    clientPrenom:     devis.client_prenom || '',
    clientNom:        devis.client_nom || '',
    clientEmail:      devis.client_email || '',
    bienAdresse:      devis.bien_adresse || '',
    bienType:         devis.bien_type || '',
    typeTransaction:  devis.type_transaction || '',
    typeResume:       _fsTypeResume,
    intituleMission:  devis.intitule_mission || '',
    dateMission:      devis.date_mission || '',
    diagnostics:      _fsDiags,
    totalHt:          devis.total_ht || 0,
    prixFinal:        devis.prix_final || 0,
    statut_fiscal:    devis.statut_fiscal || 'HT',
    nomSociete:       p.nom_societe || '',
    telephoneSociete: p.telephone || '',
    emailSociete:     p.email || '',
    uid:              localStorage.getItem('fb_uid') || '',
    token:            token,
    signed:           false,
    createdAt:        new Date().toISOString()
  };

  var subject = 'Votre devis N\u00b0 ' + (devis.numero || '') + ' — ' + (devis.bien_adresse || '');

  // 4. Écrire dans Firestore (collection publique /signatures)
  var fsUrl = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/'
    + token + '?key=' + ('AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4');

  fetch(fsUrl, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { value: { stringValue: JSON.stringify(fsData) }, uid: { stringValue: fsData.uid }, devisNumero: { stringValue: fsData.devisNumero } } })
  })
  .catch(function() {}) // Silencieux si Firestore échoue — le mail sera quand même envoyé
  .then(function() {
    // 5. Compresser logo et générer PDF devis (logo inclus dans l'email)
    return new Promise(function(resolve) {
      _compressLogoForEmail(getCompanyProfile().logo, function(compressedLogo) {
        var _pdfFnDevis = devis.type === 'special' ? genererPDFDevisSpecial
                        : devis.type === 'libre'   ? genererPDFDevisLibre
                        : genererPDFDevis;
        var pdfResult = _pdfFnDevis(devis, true, compressedLogo ? { compressedLogo: compressedLogo } : { skipLogo: true });
        if (!pdfResult) {
          if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
          alert('Erreur lors de la génération du PDF devis.');
          resolve(null); return;
        }
        var reader = new FileReader();
        reader.onload = function(e) {
          // PDF généré avec succès — sauvegarder maintenant le token (évite le token orphelin)
          var _dvList = getAllDevis();
          if (_devisEdit !== null && _dvList[_devisEdit]) {
            _dvList[_devisEdit].signature_token = token;
            _dvList[_devisEdit].signature_url   = signUrl;
            // Générer tokens invariant fiscal + upload documents (non bloquants)
            var _invToken = _generateUUID();
            var _uplToken = _generateUUID();
            _invUrl = window.location.origin + '/invariant.html?token=' + _invToken;
            _uplUrl = window.location.origin + '/upload.html?token='    + _uplToken;
            _dvList[_devisEdit].invariant_token = _invToken;
            _dvList[_devisEdit].invariant_url   = _invUrl;
            _dvList[_devisEdit].upload_token    = _uplToken;
            _dvList[_devisEdit].upload_url      = _uplUrl;
            saveAllDevis(_dvList);
            // Créer les documents Firestore pour invariant + upload (asynchrone — non bloquant)
            var _fsBase2 = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/';
            var _fsKey2  = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
            var _uid2    = localStorage.getItem('fb_uid') || '';
            fetch(_fsBase2 + _invToken + '?key=' + _fsKey2, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fields: {
                type:         { stringValue: 'invariant' },
                uid:          { stringValue: _uid2 },
                devisNumero:  { stringValue: devis.numero         || '' },
                bienAdresse:  { stringValue: devis.bien_adresse   || '' },
                bienType:     { stringValue: devis.bien_type      || '' },
                clientPrenom: { stringValue: devis.client_prenom  || '' },
                clientNom:    { stringValue: devis.client_nom     || '' },
                filled:       { booleanValue: false },
                createdAt:    { stringValue: new Date().toISOString() }
              }})
            }).catch(function() {});
            fetch(_fsBase2 + _uplToken + '?key=' + _fsKey2, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fields: {
                type:         { stringValue: 'upload' },
                uid:          { stringValue: _uid2 },
                devisNumero:  { stringValue: devis.numero         || '' },
                bienAdresse:  { stringValue: devis.bien_adresse   || '' },
                clientPrenom: { stringValue: devis.client_prenom  || '' },
                clientNom:    { stringValue: devis.client_nom     || '' },
                documents:    { stringValue: '[]' },
                createdAt:    { stringValue: new Date().toISOString() }
              }})
            }).catch(function() {});
          }
          var attachments = [];
          attachments.push({
            filename: pdfResult.filename,
            content:  e.target.result.split(',')[1]
          });
          // Docs réglementaires (CGV, CGI, Consentement)
          var docs = {};
          try { docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}'); } catch(ex) {}
          ['consentement', 'cgv', 'cgi'].forEach(function(id) {
            if (docs[id] && docs[id].data) {
              var b64 = docs[id].data.split(',')[1];
              if (b64) attachments.push({ filename: docs[id].name || (id.toUpperCase() + '.pdf'), content: b64 });
            }
          });
          resolve(attachments);
        };
        reader.readAsDataURL(pdfResult.blob);
      });
    });
  })
  .then(function(attachments) {
    if (!attachments) return;
    if (btn) btn.textContent = '⏳ Envoi en cours...';
    // 6. HTML email
    var html = _buildEmailHtml(devis, p, signUrl, _invUrl, _uplUrl);
    // Vérifier taille payload (limite Netlify ~6 Mo)
    var totalB64 = attachments.reduce(function(s, a) { return s + (a.content ? a.content.length : 0); }, 0);
    console.log('[devis] Taille totale PJ base64:', Math.round(totalB64 / 1024), 'Ko — nb PJ:', attachments.length);
    if (totalB64 > 4 * 1024 * 1024) {
      attachments = attachments.slice(0, 1);
      console.warn('[devis] PJ réduites au seul PDF devis:', Math.round(attachments[0].content.length / 1024), 'Ko');
    }
    // 7. Appel Netlify Function
    return fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to:          devis.client_email,
        subject:     subject,
        html:        html,
        attachments: attachments,
        fromName:    p.nom_societe  || 'Coup 2 Pouce',
        fromEmail:   'noreply@coup2pouce-pro.fr',
        replyTo:     p.email        || '',
        cc:          p.email || localStorage.getItem('fb_email') || ''
      })
    });
  })
  .then(function(res) {
    if (!res) return null;
    var status = res.status;
    return res.text().then(function(text) {
      if (!text || !text.trim()) throw new Error('Réponse vide du serveur (HTTP ' + status + ') — consultez Netlify → Functions → Logs');
      try { return JSON.parse(text); } catch(e) { throw new Error('HTTP ' + status + ' — ' + text.substring(0, 300)); }
    });
  })
  .then(function(data) {
    if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
    if (!data) return;
    if (data.success) {
      alert('\u2705 Mail envoy\u00e9 \u00e0 ' + devis.client_email + ' !\n\nLe client peut signer via le lien inclus dans l\'email.\nTu peux v\u00e9rifier la signature depuis ce devis.');
      renderDevisScreen('form');
    } else {
      alert('\u274c Erreur d\'envoi : ' + (data.error || JSON.stringify(data)));
    }
  })
  .catch(function(err) {
    if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
    alert('❌ Erreur : ' + err.message);
  });
}

// ─── VÉRIFIER SI LE CLIENT A SIGNÉ À DISTANCE ───
// Fonctionne avec OU sans signature_token local (scan Firestore en fallback cross-appareil).
function verifierSignatureDistante() {
  var list  = getAllDevis();
  var devis = _devisEdit !== null ? list[_devisEdit] : null;
  if (!devis) { alert('Devis introuvable.'); return; }

  var btn    = document.getElementById('btn-verif-sig');
  var FS_KEY = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';

  function _reset() {
    if (btn) { btn.textContent = '🔄 Vérifier si le client a signé'; btn.disabled = false; }
  }
  function _appliquer(data) {
    var signedDate = data.signedAt ? new Date(data.signedAt).toLocaleString('fr-FR') : '';
    list[_devisEdit].signature = {
      accepte:        true,
      signataire:     data.signataire || '',
      date_signature: data.signedAt   || new Date().toISOString(),
      signature_img:  data.signature_img || '',
      type:           'remote'
    };
    if (data.token) list[_devisEdit].signature_token = data.token;
    list[_devisEdit].statut = 'Accepté';
    // Consentement ADEME — enregistré depuis sign.html
    if (data.consentement_ademe) {
      list[_devisEdit].consentement_ademe    = true;
      list[_devisEdit].consentement_ademe_at = data.consentement_ademe_at || data.signedAt || new Date().toISOString();
    }
    saveAllDevis(list);
    _reset();
    alert('✅ Signé par ' + (data.signataire || 'le client') + (signedDate ? ' le ' + signedDate : '') + ' !');
    renderDevisScreen('form');
  }

  if (btn) { btn.textContent = '⏳ Vérification...'; btn.disabled = true; }

  // ── Chemin 1 : token connu → lookup direct (rapide) ──
  if (devis.signature_token) {
    var fsUrl = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/'
              + devis.signature_token + '?key=' + FS_KEY;
    fetch(fsUrl)
      .then(function(r) { return r.json(); })
      .then(function(doc) {
        if (!doc.fields || !doc.fields.value) { _reset(); alert('Lien introuvable dans Firestore.'); return; }
        var data;
        try { data = JSON.parse(doc.fields.value.stringValue); } catch(e) { _reset(); alert('Erreur de lecture.'); return; }
        if (data.signed) { _appliquer(data); }
        else { _reset(); alert('⏳ Le client n\'a pas encore signé ce devis.'); }
      })
      .catch(function() { _reset(); alert('Erreur réseau. Vérifiez votre connexion.'); });
    return;
  }

  // ── Chemin 2 : pas de token local → scan Firestore par uid + numéro de devis ──
  // (email envoyé depuis un autre appareil — token non synchronisé)
  var uid = localStorage.getItem('fb_uid') || '';
  if (!uid || !devis.numero) { _reset(); alert('Impossible de vérifier : uid ou numéro de devis manquant.'); return; }

  // ── Chemin 2 : structured query Firestore (filtrage par uid + devisNumero) ──
  // Remplace le scan complet de la collection (pageSize=200) par une requête ciblée.
  // Nécessite que uid et devisNumero soient des champs top-level dans le document
  // (écrits en même temps que le champ value lors de _envoyerDevisNetlify — A6).
  var queryUrl = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents:runQuery?key=' + FS_KEY;
  var queryBody = {
    structuredQuery: {
      from: [{ collectionId: 'signatures' }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: 'uid' },         op: 'EQUAL', value: { stringValue: uid } } },
            { fieldFilter: { field: { fieldPath: 'devisNumero' }, op: 'EQUAL', value: { stringValue: devis.numero } } }
          ]
        }
      },
      limit: 5
    }
  };
  fetch(queryUrl, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(queryBody)
  })
    .then(function(r) { return r.json(); })
    .then(function(results) {
      var found = null;
      (results || []).forEach(function(item) {
        if (found) return;
        var doc = item.document;
        if (!doc || !doc.fields || !doc.fields.value) return;
        var d;
        try { d = JSON.parse(doc.fields.value.stringValue); } catch(e) { return; }
        if (d && d.signed) { found = d; }
      });
      if (found) { _appliquer(found); }
      else { _reset(); alert('⏳ Le client n\'a pas encore signé ce devis (N°' + devis.numero + ').'); }
    })
    .catch(function() { _reset(); alert('Erreur réseau. Vérifiez votre connexion.'); });
}


// ─── CALCUL AUTO DIAGNOSTICS ───
function calculerDiagsAuto() {
  var periode     = document.getElementById('dv-periode_construction')?.value || '';
  var transaction = document.getElementById('dv-type_transaction')?.value || '';
  var typeBien    = document.getElementById('dv-bien_type')?.value || '';
  var gaz         = document.getElementById('dv-gaz')?.value === 'oui';

  if (!transaction) {
    alert('Selectionne d\'abord le type de transaction (Vente ou Location).');
    return;
  }
  if (!periode) {
    alert('Selectionne d\'abord la periode de construction du bien.');
    return;
  }
  if (typeof calculerDiagnosticsObligatoires !== 'function') {
    alert('Erreur : moteur de regles non charge.');
    return;
  }

  var obligatoires = calculerDiagnosticsObligatoires({
    periode: periode,
    transaction: transaction,
    typeBien: typeBien,
    gaz: gaz
  });

  document.querySelectorAll('#dv-diags-grid .diag-item').forEach(function(el) {
    var span = el.querySelector('span');
    var diag = span ? span.textContent.trim() : '';
    // "Frais déplacement" toujours maintenu coché, même après calcul auto
    var toujours = (diag === 'Frais déplacement');
    var doit = obligatoires.indexOf(diag) !== -1 || toujours;
    if (doit) {
      el.classList.add('selected');
      var cb = el.querySelector('input[type="checkbox"]');
      if (cb) cb.checked = true;
      el.style.borderColor = toujours ? '#B45309' : '#059669';
      el.style.background  = toujours ? '#FEF3C712' : '#05966912';
    } else {
      el.classList.remove('selected');
      var cb = el.querySelector('input[type="checkbox"]');
      if (cb) cb.checked = false;
      el.style.borderColor = '';
      el.style.background  = '';
    }
  });

  updateDevisTotal();
  // Mettre \u00e0 jour la visibilit\u00e9 du DAPP apr\u00e8s l'auto-calcul
  if (typeof _dvUpdateDAPP === 'function') _dvUpdateDAPP();

  var nb = obligatoires.length;
  alert('\u2705 ' + nb + ' diagnostic' + (nb > 1 ? 's' : '') + ' selectionne' + (nb > 1 ? 's' : '') + ' :\n' + obligatoires.join(', ') + '\n\nTu peux modifier la selection manuellement.');
}

// ─── VÉRIFICATION AUTOMATIQUE DE TOUTES LES SIGNATURES ───
function checkAllSignatures() {
  var list     = getAllDevis();
  var FS_KEY   = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  var uid      = localStorage.getItem('fb_uid') || '';
  var unsigned = list.filter(function(d) { return !(d.signature && d.signature.accepte); });
  var withTok  = unsigned.filter(function(d) { return !!d.signature_token; });
  var noTok    = unsigned.filter(function(d) { return !d.signature_token; });

  if (!unsigned.length) return;

  function _applyToList(list2, sigData, tokenOrNull) {
    var applied = 0;
    list2.forEach(function(d) {
      var match = tokenOrNull
        ? d.signature_token === tokenOrNull
        : (d.uid !== undefined && sigData.devisNumero === d.numero) || sigData.devisNumero === d.numero;
      if (match && !(d.signature && d.signature.accepte)) {
        d.signature = {
          accepte:        true,
          signataire:     sigData.signataire || '',
          date_signature: sigData.signedAt   || new Date().toISOString(),
          signature_img:  sigData.signature_img || '',
          type:           'remote'
        };
        if (sigData.token && !d.signature_token) d.signature_token = sigData.token;
        d.statut        = 'Accepté';
        // Consentement ADEME — enregistré depuis sign.html
        if (sigData.consentement_ademe) {
          d.consentement_ademe    = true;
          d.consentement_ademe_at = sigData.consentement_ademe_at || sigData.signedAt || new Date().toISOString();
        }
        d.signature_new = true;
        applied++;
      }
    });
    return applied;
  }

  var promises = withTok.map(function(d) {
    var url = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents/signatures/'
      + d.signature_token + '?key=' + FS_KEY;
    return fetch(url)
      .then(function(r) { return r.json(); })
      .then(function(doc) {
        if (!doc.fields || !doc.fields.value) return null;
        var data;
        try { data = JSON.parse(doc.fields.value.stringValue); } catch(e) { return null; }
        return (data && data.signed) ? { token: d.signature_token, sigData: data } : null;
      })
      .catch(function() { return null; });
  });

  // Devis sans token → structured query Firestore filtrée par uid (même logique que B2)
  // Remplace le scan complet (pageSize=200) par une requête ciblée — plus fiable et plus efficace.
  if (noTok.length > 0 && uid) {
    var queryUrl = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents:runQuery?key=' + FS_KEY;
    var queryBody = {
      structuredQuery: {
        from: [{ collectionId: 'signatures' }],
        where: {
          fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: uid } }
        },
        limit: 50
      }
    };
    promises.push(
      fetch(queryUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(queryBody)
      })
        .then(function(r) { return r.json(); })
        .then(function(results) {
          var hits = [];
          (results || []).forEach(function(item) {
            var doc = item.document;
            if (!doc || !doc.fields || !doc.fields.value) return;
            var d; try { d = JSON.parse(doc.fields.value.stringValue); } catch(e) { return; }
            if (!d || !d.signed || d.uid !== uid) return;
            noTok.forEach(function(devis) {
              if (!(devis.signature && devis.signature.accepte) && d.devisNumero === devis.numero) {
                hits.push({ token: null, sigData: d });
              }
            });
          });
          return hits;
        })
        .catch(function() { return []; })
    );
  }

  Promise.all(promises).then(function(results) {
    var list2   = getAllDevis();
    var updated = 0;
    results.forEach(function(result) {
      if (!result) return;
      var items = Array.isArray(result) ? result : [result];
      items.forEach(function(item) {
        if (!item || !item.sigData) return;
        updated += _applyToList(list2, item.sigData, item.token);
      });
    });
    if (updated > 0) {
      saveAllDevis(list2);
      updateDevisBadge();
      var scr = document.getElementById('devis-screen');
      if (scr && scr.classList.contains('open') && _devisView === 'list') renderDevisScreen('list');
    }
  });
}
// \u2500\u2500\u2500 MARQUER TOUS LES DEVIS SIGN\u00c9S COMME LUS \u2500\u2500\u2500
function _marquerTousDevisLus() {
  var list    = getAllDevis();
  var changed = false;
  list.forEach(function(d) {
    if (d.signature_new) { d.signature_new = false; changed = true; }
  });
  if (changed) {
    saveAllDevis(list);
    _devisShowNew = false;
    renderDevisScreen('list');
  }
}

// \u2500\u2500\u2500 MISE \u00c0 JOUR DE LA PASTILLE DEVIS \u2500\u2500\u2500
function updateDevisBadge() {
  var list  = getAllDevis();
  var count = list.filter(function(d) { return d.signature_new; }).length;

  // Pastille native sur l'ic\u00f4ne de l'app (PWA install\u00e9e)
  if ('setAppBadge' in navigator) {
    if (count > 0) navigator.setAppBadge(count).catch(function() {});
    else           navigator.clearAppBadge().catch(function() {});
  }

  // Pastille in-app sur la carte Devis de l'accueil
  var badge = document.getElementById('devis-badge');
  if (badge) {
    badge.textContent = count > 0 ? String(count) : '';
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
}


// ═══════════════════════════════════════════════
// DEVIS SPÉCIAUX — Multi-biens / même propriétaire
// ═══════════════════════════════════════════════

var _dsLots = [];

function _dsNewLot() {
  return { label: '', meme_adresse: true, adresse: '', type_bien: 'Appartement', quantite: 1, diagnostics: ['Frais déplacement'], tarifs_manuels: {}, qte_manuels: {}, sous_total: 0 };
}

function _initDsLots(lots) {
  _dsLots = (lots && lots.length) ? lots.map(function(l) { return Object.assign({}, l, { tarifs_manuels: Object.assign({}, l.tarifs_manuels||{}), qte_manuels: Object.assign({}, l.qte_manuels||{}), diagnostics: (l.diagnostics||[]).slice() }); }) : [_dsNewLot()];
}

function addSpecialLot() {
  _syncLotsFromDOM();
  _dsLots.push(_dsNewLot());
  _renderLotsSection();
  updateSpecialTotal();
}

function removeSpecialLot(idx) {
  if (_dsLots.length <= 1) { alert('Il faut au moins un bien.'); return; }
  _syncLotsFromDOM();
  _dsLots.splice(idx, 1);
  _renderLotsSection();
  updateSpecialTotal();
}

function _syncLotsFromDOM() {
  _dsLots.forEach(function(lot, idx) {
    var labelEl   = document.getElementById('ds-lot-'+idx+'-label');
    var adresseEl = document.getElementById('ds-lot-'+idx+'-adresse');
    var typeEl    = document.getElementById('ds-lot-'+idx+'-type');
    var memeEl    = document.getElementById('ds-lot-'+idx+'-meme');
    var qteEl     = document.getElementById('ds-lot-'+idx+'-qte');
    if (labelEl)   lot.label        = labelEl.value;
    if (adresseEl) lot.adresse      = adresseEl.value;
    if (typeEl)    lot.type_bien    = typeEl.value;
    if (memeEl)    lot.meme_adresse = memeEl.checked;
    if (qteEl)     lot.quantite     = Math.max(1, parseInt(qteEl.value)||1);
    var diagEls = document.querySelectorAll('#ds-lot-'+idx+'-diags .diag-item.selected');
    lot.diagnostics = []; lot.tarifs_manuels = {}; lot.qte_manuels = {}; var sub = 0;
    diagEls.forEach(function(el) {
      var inp    = el.querySelector('.dv-tarif-input');
      var qteInp = el.querySelector('.dv-qte-input');
      var d = inp ? inp.dataset.diag : '';
      var v = parseFloat(inp ? inp.value : 0) || 0;
      if (d) {
        lot.diagnostics.push(d);
        lot.tarifs_manuels[d] = v;
        if (PRELEVEMENTS_WITH_QTE.indexOf(d) >= 0) {
          var qty = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
          lot.qte_manuels[d] = qty;
          sub += v * qty;
        } else {
          sub += v;
        }
      }
    });
    lot.sous_total = sub; // sous-total unitaire (avant multiplication par quantité lot)
  });
}

function _renderLotsSection() {
  var tarifs = Object.assign({}, TARIFS_DEFAULT, JSON.parse(localStorage.getItem('dd_tarifs') || '{}'));
  var container = document.getElementById('ds-lots-container');
  if (!container) return;
  container.innerHTML = _dsLots.map(function(lot, idx) { return _renderLotCard(lot, idx, tarifs); }).join('');
  var countEl = document.getElementById('ds-bien-count');
  if (countEl) countEl.textContent = _dsLots.length + ' bien' + (_dsLots.length > 1 ? 's' : '');
}

function _renderLotCard(lot, idx, tarifs) {
  var typeOpts = ['Maison','Appartement','Local commercial','Immeuble','Partie commune','Cave / Box','Dépendance']
    .map(function(t) { return '<option '+(lot.type_bien===t?'selected':'')+'>'+t+'</option>'; }).join('');
  var _txn = (document.getElementById('dv-type_transaction') || {}).value || '';
  var diagsHtml = DEVIS_DIAGNOSTICS_LIST.map(function(d) {
    var isSel    = (lot.diagnostics||[]).includes(d);
    var tv       = (lot.tarifs_manuels && lot.tarifs_manuels[d] !== undefined) ? lot.tarifs_manuels[d] : (tarifs[d]||0);
    var isDAPP   = (d === 'DAPP');
    var isPrelev = PRELEVEMENTS_WITH_QTE.indexOf(d) >= 0;
    var qte_lot  = isPrelev ? (lot.qte_manuels && lot.qte_manuels[d] ? lot.qte_manuels[d] : 1) : 1;
    // DAPP toujours visible dans chaque lot — pas de display:none
    return '<div class="diag-item '+(isSel?'selected':'')+'"'
      +(isDAPP?' data-dapp-lot-item="'+idx+'"':'')
      +' onclick="_toggleLotDiag('+idx+',\''+d+'\',this)" style="'+(isSel?'border-color:#059669;background:#05966912':'')+'">'
      +'<input type="checkbox" '+(isSel?'checked':'')+' readonly style="accent-color:#059669;pointer-events:none"/>'
      +'<span style="font-size:13px;flex:1">'+d+'</span>'
      +(isDAPP?'<span style="font-size:9px;color:#F59E0B;font-weight:700;white-space:nowrap;margin-right:2px">Liste A</span>':'')
      +(isPrelev?'<input type="number" class="dv-qte-input" data-lot="'+idx+'" data-diag="'+d+'" value="'+qte_lot+'" min="1" step="1" onclick="event.stopPropagation()" onchange="updateSpecialTotal()" title="Nb de prélèvements" style="width:28px;font-size:11px;color:#6366F1;font-weight:700;text-align:center;border:none;border-bottom:1px dashed #A5B4FC;background:transparent;outline:none;padding:0 1px"/><span style="font-size:10px;color:#6366F1;margin:0 1px">×</span>':'')
      +'<input type="number" class="dv-tarif-input" data-lot="'+idx+'" data-diag="'+d+'" value="'+tv+'" min="0" step="5" onclick="event.stopPropagation()" onchange="updateSpecialTotal()" style="width:52px;font-size:11px;color:#059669;font-weight:700;text-align:right;border:none;border-bottom:1px dashed #A7F3D0;background:transparent;outline:none;padding:0 2px"/>'
      +'<span style="font-size:11px;color:#9ca3af;margin-left:1px">€</span></div>';
  }).join('');
  return '<div class="devis-section" style="border-left:4px solid #059669;margin-bottom:12px" id="ds-lot-card-'+idx+'">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">'
    +'<div style="font-weight:800;color:#059669;font-size:14px">🏠 Bien N°'+(idx+1)+'</div>'
    +'<button onclick="removeSpecialLot('+idx+')" style="background:#FEE2E2;border:none;color:#EF4444;padding:5px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer</button>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Libellé du bien</label>'
    +'<input class="devis-input" id="ds-lot-'+idx+'-label" type="text" value="'+(lot.label||'')+'" placeholder="Ex : Appartement T2 — 3ème étage"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label" style="display:flex;align-items:center;gap:8px;cursor:pointer">'
    +'<input type="checkbox" id="ds-lot-'+idx+'-meme" '+(lot.meme_adresse?'checked':'')+' onchange="_toggleLotAdresse('+idx+')" style="accent-color:#059669;width:16px;height:16px"/>'
    +'Même adresse que ci-dessus</label>'
    +'<input class="devis-input" id="ds-lot-'+idx+'-adresse" type="text" value="'+(lot.adresse||'')+'" placeholder="Adresse spécifique..." style="margin-top:6px;'+(lot.meme_adresse?'display:none':'')+'" /></div>'
    +'<div class="devis-field"><label class="devis-label">Type de bien</label>'
    +'<select class="devis-select" id="ds-lot-'+idx+'-type" onchange="_dsUpdateLotDAPP('+idx+')">'+typeOpts+'</select></div>'
    +'<div class="devis-field"><label class="devis-label">Quantité</label>'
    +'<input class="devis-input" id="ds-lot-'+idx+'-qte" type="number" min="1" step="1" value="'+(lot.quantite||1)+'" onchange="updateSpecialTotal()" style="text-align:center"/></div>'
    +'</div>'
    +'<div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:8px;letter-spacing:1px;text-transform:uppercase;font-family:monospace">🔬 Diagnostics</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" id="ds-lot-'+idx+'-diags">'+diagsHtml+'</div>'
    +'<div style="margin-top:10px;text-align:right;font-size:14px;font-weight:800;color:#059669">Sous-total : <span id="ds-lot-'+idx+'-subtotal">'+(lot.sous_total||0).toFixed(2)+'</span> €</div>'
    +'</div>';
}

function _toggleLotAdresse(idx) {
  var cb = document.getElementById('ds-lot-'+idx+'-meme');
  var inp = document.getElementById('ds-lot-'+idx+'-adresse');
  if (!cb || !inp) return;
  inp.style.display = cb.checked ? 'none' : '';
  if (_dsLots[idx]) _dsLots[idx].meme_adresse = cb.checked;
}

function _toggleLotDiag(idx, diag, el) {
  el.classList.toggle('selected');
  var isSel = el.classList.contains('selected');
  el.querySelector('input[type="checkbox"]').checked = isSel;
  el.style.borderColor = isSel ? '#059669' : '';
  el.style.background  = isSel ? '#05966912' : '';
  if (_dsLots[idx]) {
    if (!_dsLots[idx].diagnostics) _dsLots[idx].diagnostics = [];
    if (isSel) { if (!_dsLots[idx].diagnostics.includes(diag)) _dsLots[idx].diagnostics.push(diag); }
    else _dsLots[idx].diagnostics = _dsLots[idx].diagnostics.filter(function(d) { return d !== diag; });
  }
  updateSpecialTotal();
}

function updateSpecialTotal() {
  var grandTotal = 0;
  _dsLots.forEach(function(lot, idx) {
    var subParBien = 0; // Diags classiques × qte_lot
    var subPrelev  = 0; // Prélèvements × leur propre quantité (PAS × qte_lot)
    document.querySelectorAll('#ds-lot-'+idx+'-diags .diag-item.selected').forEach(function(el) {
      var inp    = el.querySelector('.dv-tarif-input');
      var qteInp = el.querySelector('.dv-qte-input');
      var price  = parseFloat(inp ? inp.value : 0) || 0;
      var diag   = inp ? inp.dataset.diag : '';
      if (PRELEVEMENTS_WITH_QTE.indexOf(diag) >= 0) {
        var qty = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
        subPrelev += price * qty;
      } else {
        subParBien += price;
      }
    });
    var qteEl = document.getElementById('ds-lot-'+idx+'-qte');
    var qte = Math.max(1, parseInt(qteEl ? qteEl.value : 1)||1);
    lot.sous_total = subParBien * qte + subPrelev;
    var subEl = document.getElementById('ds-lot-'+idx+'-subtotal');
    if (subEl) subEl.textContent = lot.sous_total.toFixed(2);
    grandTotal += lot.sous_total;
  });
  var stEl = document.getElementById('ds-grand-subtotal');
  if (stEl) stEl.textContent = grandTotal.toFixed(2) + ' €';
  var remisePct   = parseFloat(document.getElementById('ds-remise-pct')?.value) || 0;
  var remiseEur   = parseFloat(document.getElementById('ds-remise-eur')?.value) || 0;
  var manuelInp   = document.getElementById('ds-total-manuel');
  var totalManuel = parseFloat(manuelInp ? manuelInp.value : 0) || 0;
  var calcTotal   = Math.max(0, grandTotal - remiseEur);
  var total       = totalManuel > 0 ? totalManuel : calcTotal;
  var tEl  = document.getElementById('ds-grand-total');
  var rEl  = document.getElementById('ds-remise-display');
  var rlEl = document.getElementById('ds-remise-line');
  if (tEl)  { tEl.textContent = total.toFixed(2) + ' €'; tEl.style.color = totalManuel > 0 ? '#2563EB' : '#059669'; }
  if (rEl)  rEl.textContent  = remiseEur.toFixed(2);
  if (rlEl) rlEl.style.display = remiseEur > 0 ? '' : 'none';
}

function updateSpecialRemisePct() {
  var grandTotal = _dsLots.reduce(function(s, l) { return s + (l.sous_total||0); }, 0);
  var pct = parseFloat(document.getElementById('ds-remise-pct')?.value) || 0;
  var eurInp = document.getElementById('ds-remise-eur');
  if (eurInp) eurInp.value = (grandTotal * pct / 100).toFixed(2);
  updateSpecialTotal();
}

function updateSpecialRemiseEur() {
  var grandTotal = _dsLots.reduce(function(s, l) { return s + (l.sous_total||0); }, 0);
  var eur = parseFloat(document.getElementById('ds-remise-eur')?.value) || 0;
  var pctInp = document.getElementById('ds-remise-pct');
  if (pctInp) pctInp.value = grandTotal > 0 ? (eur / grandTotal * 100).toFixed(1) : '0';
  updateSpecialTotal();
}

function renderDevisSpecialForm(body) {
  var devis  = _devisEdit !== null ? (getAllDevis()[_devisEdit] || {}) : {};
  // Marquer comme lu si c'est un devis nouvellement signé
  if (devis.signature_new && _devisEdit !== null) {
    var _list = getAllDevis();
    _list[_devisEdit].signature_new = false;
    saveAllDevis(_list);
    devis = _list[_devisEdit];
    setTimeout(updateDevisBadge, 0);
  }
  var p      = getCompanyProfile();
  var statuts = ['Devis','Accepté','Refusé','Intervention réalisée','Facturé','Payé','Annulé'];
  var today  = new Date().toISOString().split('T')[0];
  _initDsLots(devis.lots);
  var nbLots = _dsLots.length;
  var gtInit = _dsLots.reduce(function(s,l){return s+(l.sous_total||0);},0);

  body.innerHTML =
    '<button onclick="typeof _devisBackCallback===\'function\'?_devisBackCallback():renderDevisScreen(\'list\')" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#059669;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>'
    +'<div style="background:linear-gradient(135deg,#92400E,#D97706);border-radius:12px;padding:14px 16px;margin-bottom:16px;color:#fff">'
    +'<div style="font-size:15px;font-weight:800">⭐ Devis spécial multi-biens</div>'
    +'<div style="font-size:11px;opacity:0.85;margin-top:3px">Plusieurs biens pour le même propriétaire — un seul devis</div>'
    +'</div>'
    +'<div class="devis-section"><div class="devis-section-title">📄 Informations devis</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field"><label class="devis-label">Numéro</label><input class="devis-input" id="ds-numero" type="text" value="'+(devis.numero||genDevisNumero())+'" readonly style="background:#F5F6FA;color:#6B7280"/></div>'
    +'<div class="devis-field"><label class="devis-label">Date</label><input class="devis-input" id="ds-date" type="date" value="'+(devis.date||today)+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Statut</label><select class="devis-select" id="ds-statut">'+statuts.map(function(s){return '<option '+((devis.statut||'Devis')===s?'selected':'')+'>'+s+'</option>';}).join('')+'</select></div>'
    +'<div class="devis-field"><label class="devis-label">Date intervention</label><input class="devis-input" id="ds-date_mission" type="date" value="'+(devis.date_mission||today)+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Statut fiscal</label><select class="devis-select" id="ds-statut_fiscal"><option '+((devis.statut_fiscal||p.statut_fiscal||'HT')==='HT'?'selected':'')+' value="HT">HT</option><option '+((devis.statut_fiscal||p.statut_fiscal||'HT')==='TTC'?'selected':'')+' value="TTC">TTC</option></select></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title">👤 Client</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Société / SCI (optionnel)</label><input class="devis-input" id="ds-client_societe" type="text" value="'+(devis.client_societe||'')+'" placeholder="SCI, Agence, Propriétaire..."/></div>'
    +'<div class="devis-field"><label class="devis-label">Nom</label><input class="devis-input" id="ds-client_nom" type="text" value="'+(devis.client_nom||'')+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Prénom</label><input class="devis-input" id="ds-client_prenom" type="text" value="'+(devis.client_prenom||'')+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Téléphone</label><input class="devis-input" id="ds-client_tel" type="tel" value="'+(devis.client_tel||'')+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Email</label><input class="devis-input" id="ds-client_email" type="email" value="'+(devis.client_email||'')+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">📍 Adresse de référence</label>'
    +'<input class="devis-input" id="ds-adresse_commune" type="text" value="'+(devis.adresse_commune||'')+'" placeholder="Ex : Résidence Les Pins, 12 rue X, 75001 Paris"/>'
    +'<div style="font-size:11px;color:#6B7280;margin-top:3px">Utilisée pour les biens cochés «Même adresse»</div></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title">🧭 Coordonnées de facturation</div>'
    +'<p style="font-size:12px;color:#6B7280;margin-bottom:10px">Laisse vide pour utiliser les infos client.</p>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Société</label><input class="devis-input" id="ds-fact_societe" type="text" value="'+(devis.fact_societe||'')+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Nom</label><input class="devis-input" id="ds-fact_nom" type="text" value="'+(devis.fact_nom||'')+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Prénom</label><input class="devis-input" id="ds-fact_prenom" type="text" value="'+(devis.fact_prenom||'')+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Adresse de facturation</label><input class="devis-input" id="ds-fact_adresse" type="text" value="'+(devis.fact_adresse||'')+'"/></div>'
    +'</div></div>'
    +'<div style="font-size:15px;font-weight:800;color:#1B4332;margin-bottom:12px">🏘️ Biens à diagnostiquer</div>'
    +'<div id="ds-lots-container"></div>'
    +'<button onclick="addSpecialLot()" style="width:100%;padding:14px;border-radius:12px;border:2px dashed #059669;background:#F0FDF4;color:#059669;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:20px">➕ Ajouter un bien</button>'
    +'<div class="devis-section" style="background:#F0FDF4;border:1.5px solid #6EE7B7">'
    +'<div class="devis-section-title" style="color:#065F46">💰 Récapitulatif</div>'
    +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
    +'<span style="font-size:13px;font-weight:700;color:#065F46">Sous-total (<span id="ds-bien-count">'+nbLots+' bien'+(nbLots>1?'s':'')+'</span>)</span>'
    +'<span id="ds-grand-subtotal" style="font-size:15px;font-weight:800;color:#059669">'+gtInit.toFixed(2)+' €</span></div>'
    +'<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">'
    +'<span style="font-size:12px;color:#6B7280;white-space:nowrap">🏷️ Remise</span>'
    +'<input id="ds-remise-pct" type="number" min="0" max="100" step="1" value="'+(devis.remise_pct||0)+'" onchange="updateSpecialRemisePct()" style="width:54px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>'
    +'<span style="font-size:12px;color:#6B7280">%</span><span style="font-size:12px;color:#9ca3af">ou</span>'
    +'<input id="ds-remise-eur" type="number" min="0" step="0.01" value="'+parseFloat(devis.remise_eur||0).toFixed(2)+'" onchange="updateSpecialRemiseEur()" style="width:70px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>'
    +'<span style="font-size:12px;color:#6B7280">€</span></div>'
    +'<div id="ds-remise-line" style="'+((devis.remise_eur||0)>0?'':'display:none')+';font-size:12px;color:#EF4444;text-align:right;margin-bottom:4px">- <span id="ds-remise-display">'+parseFloat(devis.remise_eur||0).toFixed(2)+'</span> € de remise</div>'
    +'<div style="margin:10px 0;padding:10px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px">'
    +'<div style="font-size:12px;font-weight:700;color:#1E40AF;margin-bottom:4px">💰 Total HT manuel (optionnel)</div>'
    +'<div style="font-size:11px;color:#4B5563;margin-bottom:8px">Si renseigné, ce montant remplace le total calculé (dans les factures, missions et CA).</div>'
    +'<div style="display:flex;align-items:center;gap:8px">'
    +'<input id="ds-total-manuel" type="number" min="0" step="0.01" value="'+parseFloat(devis.total_manuel_ht||0).toFixed(2)+'" onchange="updateSpecialTotal()" placeholder="0.00" style="flex:1;padding:9px 12px;border-radius:8px;border:1.5px solid #BFDBFE;font-size:15px;font-weight:700;font-family:inherit;text-align:center;outline:none"/>'
    +'<span style="font-size:14px;font-weight:700;color:#1E40AF">€ HT</span>'
    +'</div></div>'
    +'<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid #6EE7B7">'
    +'<span style="font-size:15px;font-weight:700;color:#065F46">Total HT</span>'
    +'<span id="ds-grand-total" style="font-size:22px;font-weight:800;color:#059669">'+parseFloat(devis.total_ht||0).toFixed(2)+' €</span>'
    +'</div></div>'
    +'<button class="devis-btn-primary" onclick="saveDevisSpecialForm()">💾 Enregistrer le devis</button>'
    +(function(){ var _dv=_devisEdit!==null?getAllDevis()[_devisEdit]:null; return (_dv && (_dv.invariant_data || (_dv.upload_docs && _dv.upload_docs.length))) ? '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding:10px 14px;background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:10px;font-size:12px;color:#065F46;font-weight:600">' + (_dv.invariant_data ? '<span>✅ Invariant fiscal reçu</span>' : '') + (_dv.upload_docs && _dv.upload_docs.length ? '<span>📂 ' + _dv.upload_docs.length + ' doc(s) reçu(s)</span>' : '') + '</div>' : ''; })()
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<button onclick="if(_devisEdit!==null&&getAllDevis()[_devisEdit])genererPDFDevisSpecial(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>📄 Générer PDF</button>'
    +'<button onclick="if(_devisEdit!==null&&getAllDevis()[_devisEdit])_envoyerDevisNetlify(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>✉️ Envoyer mail</button>'
    +'</div>'
    +(_devisEdit !== null && getAllDevis()[_devisEdit] && !(getAllDevis()[_devisEdit].signature && getAllDevis()[_devisEdit].signature.accepte) ? '<button id="btn-verif-sig" onclick="verifierSignatureDistante()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #059669;background:#F0FDF4;color:#059669;font-size:14px;font-weight:700;font-family:inherit;margin-bottom:10px;cursor:pointer">🔄 Vérifier si le client a signé</button>' : '')
    +(_devisEdit !== null && getAllDevis()[_devisEdit] && getAllDevis()[_devisEdit].signature && getAllDevis()[_devisEdit].signature.accepte && (getAllDevis()[_devisEdit].signature.signature_img || getAllDevis()[_devisEdit].signature.image) ? '<button onclick="genererPDFSigne(getAllDevis()[_devisEdit])" style="width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#059669,#2D6A4F);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">📄 Télécharger le devis signé</button>' : '')
    +(function(){ var _dv=_devisEdit!==null?getAllDevis()[_devisEdit]:null; return _dv && _dv.consentement_ademe ? '<div style="margin-bottom:10px;padding:10px 14px;background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:10px;font-size:13px;color:#065F46;font-weight:600">✅ Consentement ADEME accepté' + (_dv.consentement_ademe_at ? ' le ' + new Date(_dv.consentement_ademe_at).toLocaleDateString('fr-FR') : '') + '</div>' : (_dv && _dv.signature && _dv.signature.accepte ? '<div style="margin-bottom:10px;padding:10px 14px;background:#FEF3C7;border:1.5px solid #FCD34D;border-radius:10px;font-size:12px;color:#92400E;font-weight:600">⚠️ Consentement ADEME non enregistré</div>' : ''); })()
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<button onclick="convertirEnFacture()" style="padding:12px;border-radius:10px;border:2px solid #5B21B6;background:#fff;color:#5B21B6;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>📋 Convertir facture</button>'
    +'<button onclick="convertirEnMission()" style="padding:12px;border-radius:10px;border:2px solid #E8650A;background:#fff;color:#E8650A;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>🏠 Créer mission</button>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<button onclick="ouvrirRelance()" style="padding:12px;border-radius:10px;border:2px solid #6366F1;background:#fff;color:#6366F1;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>📨 Relancer client</button>'
    +'<button onclick="ouvrirEnvoiDocuments()" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>📄 Docs réglementaires</button>'
    +'</div>'
    +(_devisEdit !== null ? '<button onclick="supprimerDevis()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #EF4444;background:#fff;color:#EF4444;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer ce devis</button>' : '');

  _renderLotsSection();
  updateSpecialTotal();
}

function getSpecialFormData() {
  _syncLotsFromDOM();
  var p = getCompanyProfile();
  var grandTotal      = _dsLots.reduce(function(s,l){return s+(l.sous_total||0);},0);
  var remise_pct      = parseFloat(document.getElementById('ds-remise-pct')?.value)||0;
  var remise_eur      = parseFloat(document.getElementById('ds-remise-eur')?.value)||0;
  var total_manuel_ht = parseFloat(document.getElementById('ds-total-manuel')?.value)||0;
  var calcHt          = Math.max(0, grandTotal - remise_eur);
  var totalHt         = total_manuel_ht > 0 ? total_manuel_ht : calcHt;
  return {
    type:           'special',
    numero:         document.getElementById('ds-numero')?.value        ||'',
    date:           document.getElementById('ds-date')?.value          ||'',
    date_mission:   document.getElementById('ds-date_mission')?.value  ||'',
    statut:         document.getElementById('ds-statut')?.value        ||'Devis',
    statut_fiscal:  document.getElementById('ds-statut_fiscal')?.value ||p.statut_fiscal||'HT',
    taux_tva:       p.taux_tva||20,
    client_societe: document.getElementById('ds-client_societe')?.value||'',
    client_nom:     document.getElementById('ds-client_nom')?.value    ||'',
    client_prenom:  document.getElementById('ds-client_prenom')?.value ||'',
    client_tel:     document.getElementById('ds-client_tel')?.value    ||'',
    client_email:   document.getElementById('ds-client_email')?.value  ||'',
    adresse_commune:document.getElementById('ds-adresse_commune')?.value||'',
    bien_adresse:   document.getElementById('ds-adresse_commune')?.value||'',
    fact_societe:   document.getElementById('ds-fact_societe')?.value  ||'',
    fact_nom:       document.getElementById('ds-fact_nom')?.value      ||'',
    fact_prenom:    document.getElementById('ds-fact_prenom')?.value   ||'',
    fact_adresse:   document.getElementById('ds-fact_adresse')?.value  ||'',
    lots:           _dsLots.map(function(l){return Object.assign({},l);}),
    remise_pct:     remise_pct,
    remise_eur:     remise_eur,
    total_ht_brut:  grandTotal,
    total_manuel_ht:total_manuel_ht,
    prix_final:     total_manuel_ht > 0 ? total_manuel_ht.toFixed(2) : '',
    total_ht:       totalHt,
    total_ttc:      totalHt*(1+(p.taux_tva||20)/100),
    savedAt:        new Date().toISOString(),
    signature:      (_devisEdit!==null?(getAllDevis()[_devisEdit]?.signature||null):null),
    mission_creee:  (_devisEdit!==null?(getAllDevis()[_devisEdit]?.mission_creee||false):false),
  };
}

function saveDevisSpecialForm() {
  var data = getSpecialFormData();
  if (!data.client_nom && !data.client_societe) {
    alert('Renseigne au moins le nom ou la société du client avant d\'enregistrer.');
    return;
  }
  var list = getAllDevis();
  if (_devisEdit !== null) {
    var existing = list[_devisEdit] || {};
    data.id        = existing.id        || _genId();
    data.updatedAt = Date.now();
    list[_devisEdit] = data;
  } else {
    // Regénérer le numéro sur la liste fraîche pour éviter les doublons multi-appareil
    data.numero    = genDevisNumero();
    data.id        = _genId();
    data.updatedAt = Date.now();
    list.push(data);
    _devisEdit = list.length - 1;
  }
  saveAllDevis(list);
  var btn = document.querySelector('.devis-btn-primary');
  if (btn) { btn.textContent = '✅ Enregistré !'; btn.style.background = '#22C55E'; }
  setTimeout(function() { renderDevisSpecialForm(document.getElementById('devis-body')); }, 1200);
}

// ═══════════════════════════════════════════════════════════════════════════
// DEVIS PERSONNALISÉ / LIBRE — Amiante avant travaux, prélèvements, etc.
// ═══════════════════════════════════════════════════════════════════════════

var _dlLignes = []; // lignes de prix en cours d'édition

function _dlInitLignes(lignes) {
  _dlLignes = Array.isArray(lignes) && lignes.length > 0
    ? lignes.map(function(l) { return Object.assign({ libelle: '', quantite: 1, prix_unitaire: 0 }, l); })
    : [{ libelle: '', quantite: 1, prix_unitaire: 0 }];
}

function renderDevisLibreForm(body) {
  var devis  = _devisEdit !== null ? (getAllDevis()[_devisEdit] || {}) : {};
  // Marquer comme lu si c'est un devis nouvellement signé
  if (devis.signature_new && _devisEdit !== null) {
    var _list = getAllDevis();
    _list[_devisEdit].signature_new = false;
    saveAllDevis(_list);
    devis = _list[_devisEdit];
    setTimeout(updateDevisBadge, 0);
  }
  var p      = getCompanyProfile();
  var today  = new Date().toISOString().split('T')[0];
  var statuts = ['Devis','Accepté','Refusé','Intervention réalisée','Facturé','Payé','Annulé'];
  _dlInitLignes(devis.lignes);

  var totalBrut = _dlLignes.reduce(function(s, l) { return s + (parseFloat(l.prix_unitaire)||0) * (parseFloat(l.quantite)||1); }, 0);
  var remisePct = parseFloat(devis.remise_pct || 0);
  var remiseEur = parseFloat(devis.remise_eur || 0);
  var totalHt   = Math.max(0, totalBrut - remiseEur);

  var lignesHtml = _dlLignes.map(function(l, i) {
    return '<div id="dl-ligne-'+i+'" style="display:grid;grid-template-columns:1fr 48px 64px 28px;gap:6px;align-items:center;margin-bottom:6px">'
      + '<input id="dl-lib-'+i+'" type="text" value="'+((l.libelle||'').replace(/"/g,'&quot;'))+'" placeholder="Désignation de la prestation" oninput="updateLibreTotal()" style="padding:8px 10px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:12px;font-family:inherit;outline:none"/>'
      + '<input id="dl-qty-'+i+'" type="number" value="'+(l.quantite||1)+'" min="0.01" step="0.01" oninput="updateLibreTotal()" title="Quantité" style="padding:8px 6px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:12px;font-family:inherit;text-align:center;outline:none"/>'
      + '<input id="dl-pu-'+i+'" type="number" value="'+(l.prix_unitaire||0)+'" min="0" step="1" oninput="updateLibreTotal()" title="Prix unitaire HT (€)" style="padding:8px 6px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:12px;font-family:inherit;text-align:right;outline:none"/>'
      + '<button onclick="removeLibreLigne('+i+')" style="padding:6px;border-radius:8px;border:1.5px solid #FCA5A5;background:#FFF5F5;color:#EF4444;font-size:14px;cursor:pointer;font-family:inherit;line-height:1">✕</button>'
      + '</div>';
  }).join('');

  body.innerHTML =
    '<button onclick="typeof _devisBackCallback===\'function\'?_devisBackCallback():renderDevisScreen(\'list\')" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#059669;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>'
    +'<div style="background:linear-gradient(135deg,#5B21B6,#7C3AED);border-radius:12px;padding:14px 16px;margin-bottom:16px;color:#fff">'
    +'<div style="font-size:15px;font-weight:800">✏️ Devis personnalisé / libre</div>'
    +'<div style="font-size:11px;opacity:0.85;margin-top:3px">Amiante avant travaux, prélèvements, prestations spécifiques...</div>'
    +'</div>'
    +'<div class="devis-section"><div class="devis-section-title">📄 Informations devis</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field"><label class="devis-label">Numéro</label><input class="devis-input" id="dl-numero" type="text" value="'+(devis.numero||genDevisNumero())+'" readonly style="background:#F5F6FA;color:#6B7280"/></div>'
    +'<div class="devis-field"><label class="devis-label">Date</label><input class="devis-input" id="dl-date" type="date" value="'+(devis.date||today)+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Statut</label><select class="devis-select" id="dl-statut">'+statuts.map(function(s){return '<option '+((devis.statut||'Devis')===s?'selected':'')+'>'+s+'</option>';}).join('')+'</select></div>'
    +'<div class="devis-field"><label class="devis-label">Date intervention</label><input class="devis-input" id="dl-date_mission" type="date" value="'+(devis.date_mission||today)+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Statut fiscal</label><select class="devis-select" id="dl-statut_fiscal"><option '+((devis.statut_fiscal||p.statut_fiscal||'HT')==='HT'?'selected':'')+' value="HT">HT</option><option '+((devis.statut_fiscal||p.statut_fiscal||'HT')==='TTC'?'selected':'')+' value="TTC">TTC</option></select></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title">📝 Intitulé de la mission</div>'
    +'<input class="devis-input" id="dl-intitule" type="text" value="'+((devis.intitule_mission||'').replace(/"/g,'&quot;'))+'" placeholder="Ex : Amiante avant travaux — 12 rue des Fleurs, Bâtiment A"/>'
    +'<div style="margin-top:10px"><label class="devis-label">Description / Conditions (optionnel)</label>'
    +'<textarea id="dl-description" rows="3" style="width:100%;padding:9px 12px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;outline:none;resize:vertical;box-sizing:border-box">'+((devis.description||'').replace(/<\/textarea>/g,''))+'</textarea></div>'
    +'<div style="margin-top:10px;display:flex;align-items:center;gap:10px">'
    +'<label class="devis-label" style="margin-bottom:0;white-space:nowrap">🔬 Nombre de prélèvements</label>'
    +'<input id="dl-nb_prelevements" type="number" min="0" step="1" value="'+(devis.nb_prelevements||0)+'" style="width:70px;padding:8px 10px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:14px;font-weight:700;font-family:inherit;text-align:center;outline:none"/>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title">👤 Client</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Société / SCI (optionnel)</label><input class="devis-input" id="dl-client_societe" type="text" value="'+((devis.client_societe||'').replace(/"/g,'&quot;'))+'" placeholder="SCI, Agence, propriétaire..."/></div>'
    +'<div class="devis-field"><label class="devis-label">Nom *</label><input class="devis-input" id="dl-client_nom" type="text" value="'+((devis.client_nom||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Prénom</label><input class="devis-input" id="dl-client_prenom" type="text" value="'+((devis.client_prenom||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Téléphone</label><input class="devis-input" id="dl-client_tel" type="tel" value="'+((devis.client_tel||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Email</label><input class="devis-input" id="dl-client_email" type="email" value="'+((devis.client_email||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">📍 Adresse du bien</label><input class="devis-input" id="dl-bien_adresse" type="text" value="'+((devis.bien_adresse||'').replace(/"/g,'&quot;'))+'" placeholder="12 rue des Acacias, 75001 Paris"/></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title">💰 Lignes de prix</div>'
    +'<div style="display:grid;grid-template-columns:1fr 48px 64px 28px;gap:6px;margin-bottom:4px;padding:0 2px">'
    +'<div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase">Désignation</div>'
    +'<div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase;text-align:center">Qté</div>'
    +'<div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase;text-align:right">P.U. €</div>'
    +'<div></div>'
    +'</div>'
    +'<div id="dl-lignes-container">'+lignesHtml+'</div>'
    +'<button onclick="addLibreLigne()" style="width:100%;padding:10px;border-radius:10px;border:2px dashed #7C3AED;background:#F5F3FF;color:#5B21B6;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;margin-top:4px">➕ Ajouter une ligne</button>'
    +'<div style="margin-top:16px;background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:10px;padding:12px 14px">'
    +'<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">'
    +'<span style="font-size:12px;color:#6B7280;white-space:nowrap">🏷️ Remise</span>'
    +'<input id="dl-remise-pct" type="number" min="0" max="100" step="1" value="'+remisePct+'" onchange="updateLibreRemisePct()" style="width:54px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>'
    +'<span style="font-size:12px;color:#6B7280">%</span><span style="font-size:12px;color:#9ca3af">ou</span>'
    +'<input id="dl-remise-eur" type="number" min="0" step="0.01" value="'+remiseEur.toFixed(2)+'" onchange="updateLibreRemiseEur()" style="width:70px;padding:5px 7px;border-radius:6px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;text-align:center;outline:none"/>'
    +'<span style="font-size:12px;color:#6B7280">€</span></div>'
    +'<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid #6EE7B7">'
    +'<span style="font-size:15px;font-weight:700;color:#065F46">Total HT</span>'
    +'<span id="dl-grand-total" style="font-size:22px;font-weight:800;color:#059669">'+totalHt.toFixed(2)+' €</span>'
    +'</div></div></div>'
    +'<button class="devis-btn-primary" onclick="saveDevisLibreForm()">💾 Enregistrer le devis</button>'
    +(function(){ var _dv=_devisEdit!==null?getAllDevis()[_devisEdit]:null; return (_dv && (_dv.invariant_data || (_dv.upload_docs && _dv.upload_docs.length))) ? '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding:10px 14px;background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:10px;font-size:12px;color:#065F46;font-weight:600">' + (_dv.invariant_data ? '<span>✅ Invariant fiscal reçu</span>' : '') + (_dv.upload_docs && _dv.upload_docs.length ? '<span>📂 ' + _dv.upload_docs.length + ' doc(s) reçu(s)</span>' : '') + '</div>' : ''; })()
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<button onclick="if(_devisEdit!==null&&getAllDevis()[_devisEdit])genererPDFDevisLibre(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>📄 Générer PDF</button>'
    +'<button onclick="if(_devisEdit!==null&&getAllDevis()[_devisEdit])_envoyerDevisNetlify(getAllDevis()[_devisEdit])" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_devisEdit===null?'not-allowed':'pointer')+';opacity:'+(_devisEdit===null?.4:1)+'" '+(_devisEdit===null?'disabled':'')+'>✉️ Envoyer mail</button>'
    +'</div>'
    +(_devisEdit !== null ? '<button onclick="convertirEnFacture()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #5B21B6;background:#fff;color:#5B21B6;font-size:13px;font-weight:700;font-family:inherit;margin-bottom:8px;cursor:pointer">📋 Convertir en facture</button>' : '')
    +(function(){ var _dv=_devisEdit!==null?getAllDevis()[_devisEdit]:null; return _dv && _dv.consentement_ademe ? '<div style="margin-bottom:10px;padding:10px 14px;background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:10px;font-size:13px;color:#065F46;font-weight:600">✅ Consentement ADEME accepté' + (_dv.consentement_ademe_at ? ' le ' + new Date(_dv.consentement_ademe_at).toLocaleDateString('fr-FR') : '') + '</div>' : (_dv && _dv.signature && _dv.signature.accepte ? '<div style="margin-bottom:10px;padding:10px 14px;background:#FEF3C7;border:1.5px solid #FCD34D;border-radius:10px;font-size:12px;color:#92400E;font-weight:600">⚠️ Consentement ADEME non enregistré</div>' : ''); })()
    +(_devisEdit !== null ? '<button onclick="supprimerDevisLibre()" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #FCA5A5;background:#fff;color:#EF4444;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:4px">🗑️ Supprimer ce devis</button>' : '');
}

function addLibreLigne() {
  _dlLignes.push({ libelle: '', quantite: 1, prix_unitaire: 0 });
  renderDevisLibreForm(document.getElementById('devis-body'));
}

function removeLibreLigne(idx) {
  if (_dlLignes.length <= 1) return;
  _dlLignes.splice(idx, 1);
  renderDevisLibreForm(document.getElementById('devis-body'));
}

function updateLibreTotal() {
  var total = 0;
  _dlLignes.forEach(function(_, i) {
    var lib = document.getElementById('dl-lib-'+i);
    var qty = document.getElementById('dl-qty-'+i);
    var pu  = document.getElementById('dl-pu-'+i);
    if (lib) _dlLignes[i].libelle       = lib.value;
    if (qty) _dlLignes[i].quantite      = parseFloat(qty.value) || 1;
    if (pu)  _dlLignes[i].prix_unitaire = parseFloat(pu.value)  || 0;
    total += (_dlLignes[i].prix_unitaire * _dlLignes[i].quantite);
  });
  var remiseEur = parseFloat((document.getElementById('dl-remise-eur') || {}).value) || 0;
  var totalHt = Math.max(0, total - remiseEur);
  var el = document.getElementById('dl-grand-total');
  if (el) el.textContent = totalHt.toFixed(2) + ' €';
}

function updateLibreRemisePct() {
  var total = _dlLignes.reduce(function(s, l) { return s + (parseFloat(l.prix_unitaire)||0) * (parseFloat(l.quantite)||1); }, 0);
  var pct = parseFloat((document.getElementById('dl-remise-pct') || {}).value) || 0;
  var eurInp = document.getElementById('dl-remise-eur');
  if (eurInp) eurInp.value = (total * pct / 100).toFixed(2);
  updateLibreTotal();
}

function updateLibreRemiseEur() {
  var total = _dlLignes.reduce(function(s, l) { return s + (parseFloat(l.prix_unitaire)||0) * (parseFloat(l.quantite)||1); }, 0);
  var eur = parseFloat((document.getElementById('dl-remise-eur') || {}).value) || 0;
  var pctInp = document.getElementById('dl-remise-pct');
  if (pctInp) pctInp.value = total > 0 ? (eur / total * 100).toFixed(1) : '0';
  updateLibreTotal();
}

function getLibreFormData() {
  var p = getCompanyProfile();
  var total = 0;
  _dlLignes.forEach(function(l) { total += (parseFloat(l.prix_unitaire)||0) * (parseFloat(l.quantite)||1); });
  var remisePct = parseFloat(document.getElementById('dl-remise-pct')?.value) || 0;
  var remiseEur = parseFloat(document.getElementById('dl-remise-eur')?.value) || 0;
  var totalHt = Math.max(0, total - remiseEur);
  // Lire les lignes depuis le DOM pour être sûr d'avoir les dernières valeurs
  var lignes = _dlLignes.map(function(l, i) {
    return {
      libelle:       (document.getElementById('dl-lib-'+i)?.value || l.libelle || '').trim(),
      quantite:      parseFloat(document.getElementById('dl-qty-'+i)?.value) || l.quantite || 1,
      prix_unitaire: parseFloat(document.getElementById('dl-pu-'+i)?.value)  || l.prix_unitaire || 0
    };
  });
  return {
    type:            'libre',
    numero:          document.getElementById('dl-numero')?.value       || '',
    date:            document.getElementById('dl-date')?.value         || '',
    date_mission:    document.getElementById('dl-date_mission')?.value || '',
    statut:          document.getElementById('dl-statut')?.value       || 'Devis',
    statut_fiscal:   document.getElementById('dl-statut_fiscal')?.value || p.statut_fiscal || 'HT',
    intitule_mission:document.getElementById('dl-intitule')?.value     || '',
    description:     document.getElementById('dl-description')?.value  || '',
    nb_prelevements: parseInt(document.getElementById('dl-nb_prelevements')?.value) || 0,
    client_societe:  document.getElementById('dl-client_societe')?.value || '',
    client_nom:      document.getElementById('dl-client_nom')?.value    || '',
    client_prenom:   document.getElementById('dl-client_prenom')?.value || '',
    client_tel:      document.getElementById('dl-client_tel')?.value    || '',
    client_email:    document.getElementById('dl-client_email')?.value  || '',
    bien_adresse:    document.getElementById('dl-bien_adresse')?.value  || '',
    lignes:          lignes,
    remise_pct:      remisePct,
    remise_eur:      remiseEur,
    total_ht_brut:   total,
    total_ht:        totalHt,
    total_ttc:       totalHt * (1 + (p.taux_tva || 20) / 100),
    taux_tva:        p.taux_tva || 20,
    prix_final:      0,
    savedAt:         new Date().toISOString(),
    signature:       (_devisEdit !== null ? (getAllDevis()[_devisEdit]?.signature || null) : null),
    mission_creee:   (_devisEdit !== null ? (getAllDevis()[_devisEdit]?.mission_creee || false) : false)
  };
}

function saveDevisLibreForm() {
  var data = getLibreFormData();
  if (!data.client_nom && !data.client_societe) {
    alert('Renseigne au moins le nom du client avant d\'enregistrer.');
    return;
  }
  var list = getAllDevis();
  if (_devisEdit !== null) {
    var existing = list[_devisEdit] || {};
    data.id        = existing.id        || _genId();
    data.updatedAt = Date.now();
    list[_devisEdit] = data;
  } else {
    // Regénérer le numéro sur la liste fraîche pour éviter les doublons multi-appareil
    data.numero    = genDevisNumero();
    data.id        = _genId();
    data.updatedAt = Date.now();
    list.push(data);
    _devisEdit = list.length - 1;
  }
  saveAllDevis(list);
  var btn = document.querySelector('.devis-btn-primary');
  if (btn) { btn.textContent = '✅ Enregistré !'; btn.style.background = '#22C55E'; }
  setTimeout(function() { renderDevisLibreForm(document.getElementById('devis-body')); }, 1200);
}

function supprimerDevisLibre() {
  if (!confirm('Supprimer ce devis définitivement ?')) return;
  var list = getAllDevis();
  list.splice(_devisEdit, 1);
  saveAllDevis(list);
  _devisEdit = null;
  renderDevisScreen('list');
}
