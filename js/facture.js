// ─────────────────────────────────────────────
// FACTURE.JS — Conversion devis → facture + CRUD
// ─────────────────────────────────────────────

var _factureFromDevis = null; // devis source quand on convertit
var _factureEdit      = null; // index facture en édition
var _factureView      = 'list';
var _isAcompteMode    = false; // true quand on crée une facture d'acompte

// ─── STORAGE ───
function getAllFactures() {
  try { return JSON.parse(localStorage.getItem('dd_factures_list') || '[]'); } catch(e) { return []; }
}
function saveAllFactures(list) {
  localStorage.setItem('dd_factures_list', JSON.stringify(list));
}
function genFactureNumero() {
  var year = new Date().getFullYear();
  var all  = getAllFactures();
  var seq  = all.filter(function(f) { return f.numero_facture && f.numero_facture.startsWith('F' + year + '-'); }).length + 1;
  return 'F' + year + '-' + String(seq).padStart(3, '0');
}
function genFactureAcompteNumero() {
  var year = new Date().getFullYear();
  var all  = getAllFactures();
  var seq  = all.filter(function(f) { return f.numero_facture && f.numero_facture.startsWith('FA' + year + '-'); }).length + 1;
  return 'FA' + year + '-' + String(seq).padStart(3, '0');
}

// ─── ÉCRAN FACTURE ───
function openFacture() {
  document.getElementById('facture-screen').classList.add('open');
  renderFactureScreen(_factureFromDevis ? 'form' : 'list');
}
function closeFacture() {
  document.getElementById('facture-screen').classList.remove('open');
  _factureFromDevis = null;
}

function renderFactureScreen(view) {
  _factureView = view || _factureView;
  var body = document.getElementById('facture-body');
  if (_factureView === 'form') {
    var src = _factureEdit !== null ? getAllFactures()[_factureEdit] : null;
    if (_isAcompteMode || (src && src.type_facture === 'acompte')) renderFactureAcompteForm(body);
    else renderFactureForm(body);
  } else {
    _isAcompteMode = false;
    renderFactureList(body);
  }
}

var _factureFilter = '';

function renderFactureList(body) {
  var list   = getAllFactures();
  var sorted = list.slice().reverse();
  var statuts = {
    'Devis': 'statut-devis', 'Accepté': 'statut-accepte',
    'Intervention réalisée': 'statut-realise',
    'Facturé': 'statut-facture', 'Payé': 'statut-paye', 'Annulé': 'statut-annule'
  };

  if (_factureFilter) {
    var _ff = _factureFilter.toUpperCase();
    sorted = sorted.filter(function(f) {
      return ((f.client_nom||'') + ' ' + (f.client_prenom||'') + ' ' + (f.client_societe||'')).toUpperCase().includes(_ff)
          || (f.bien_adresse||'').toUpperCase().includes(_ff)
          || (f.numero_facture||'').toUpperCase().includes(_ff);
    });
  }

  body.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:12px">
      <button onclick="_factureEdit=null;_factureFromDevis=null;_isAcompteMode=false;renderFactureScreen('form')" style="flex:1;padding:14px;border-radius:12px;border:none;background:linear-gradient(135deg,#1B4332,#2D6A4F);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">
        ➕ Nouvelle facture
      </button>
      <button onclick="_factureEdit=null;_factureFromDevis=null;_isAcompteMode=true;renderFactureScreen('form')" style="flex:1;padding:14px;border-radius:12px;border:2px dashed #0891B2;background:#F0F9FF;color:#0C4A6E;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">
        💳 Acompte
      </button>
    </div>
    <input type="text" data-search="1" placeholder="🔍 Rechercher un client, un N° de facture..." value="${_factureFilter.replace(/"/g,'&quot;')}" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:10px"/>
    <div style="font-size:12px;color:#6B7280;margin-bottom:12px;font-weight:600">${sorted.length} facture${sorted.length>1?'s':''} ${sorted.length !== list.length ? 'trouvée' + (sorted.length>1?'s':'') + ' sur ' + list.length : 'enregistrée' + (list.length>1?'s':'')}</div>
    ${sorted.length === 0 ? '<div style="text-align:center;padding:40px;color:#6B7280">Aucune facture créée</div>' : ''}
    ${sorted.map((f, i) => {
      var realIdx = list.indexOf(f);
      var cls = statuts[f.statut] || 'statut-devis';
      return `
        <div class="devis-card" onclick="_factureEdit=${realIdx};_factureFromDevis=null;renderFactureScreen('form')">
          <div class="devis-card-accent" style="background:#1B4332"></div>
          <div style="padding-left:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
              <div style="display:flex;align-items:center;gap:6px"><div class="devis-card-title">${f.numero_facture}</div>${f.type_facture==='acompte'?'<span style="font-size:10px;font-weight:800;background:#0891B2;color:#fff;border-radius:20px;padding:2px 8px;letter-spacing:.5px;white-space:nowrap">ACOMPTE</span>':''}</div>
              <span class="statut-badge ${cls}">${f.statut||'Facturé'}</span>
            </div>
            <div class="devis-card-sub">👤 ${f.client_societe ? f.client_societe+' — ' : ''}${f.client_prenom||''} ${f.client_nom||''}</div>
            <div class="devis-card-sub">📍 ${f.bien_adresse||''}</div>
            ${f.numero ? '<div class="devis-card-sub" style="color:#9ca3af">Réf. devis : ' + f.numero + '</div>' : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
              <div style="font-size:11px;color:#9ca3af">${f.date_facture ? new Date(f.date_facture).toLocaleDateString('fr-FR') : ''}</div>
              <div style="font-size:16px;font-weight:800;color:#1B4332">${(f.prix_final && f.prix_final > 0 ? f.prix_final : f.total_ht) ? parseFloat(f.prix_final && f.prix_final > 0 ? f.prix_final : f.total_ht).toFixed(2) + ' € HT' : ''}</div>
            </div>
          </div>
        </div>`;
    }).join('')}`;

  var _si = body.querySelector('input[data-search]');
  if (_si) {
    _si.addEventListener('input', function() { _factureFilter = this.value; renderFactureList(body); });
    if (_factureFilter) { _si.focus(); var _l = _factureFilter.length; _si.setSelectionRange(_l, _l); }
  }
}

function renderFactureForm(body) {
  var src    = _factureFromDevis || (_factureEdit !== null ? getAllFactures()[_factureEdit] : {});
  var p      = getCompanyProfile();
  var today  = new Date().toISOString().split('T')[0];
  var statuts = ['Facturé','Payé','Annulé'];
  var diags   = src.diagnostics || [];
  var isSpecial = src.type === 'special';
  var lots      = src.lots || [];
  var totalLotsHT = lots.reduce(function(s, l) { return s + parseFloat(l.sous_total||0); }, 0);

  body.innerHTML = `
    <button onclick="typeof _factureBackCallback==='function'?_factureBackCallback():(renderFactureScreen('list'),_factureFromDevis=null)" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#1B4332;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>

    ${_factureFromDevis ? '<div style="background:#D1FAE5;border:1px solid #6EE7B7;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#065F46;font-weight:600">✅ Conversion depuis le devis N° ' + (_factureFromDevis.numero||'') + '</div>' : ''}

    <div class="devis-section">
      <div class="devis-section-title" style="color:#1B4332">📋 Informations facture</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field">
          <label class="devis-label">N° Facture</label>
          <input class="devis-input" id="fc-numero_facture" type="text" value="${src.numero_facture || genFactureNumero()}" readonly style="background:#F5F6FA;color:#6B7280"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Date facture</label>
          <input class="devis-input" id="fc-date_facture" type="date" value="${src.date_facture || today}"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Statut</label>
          <select class="devis-select" id="fc-statut" onchange="togglePaiementSection()">
            ${statuts.map(s => `<option ${(src.statut||'Facturé')===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="devis-field">
          <label class="devis-label">Date intervention</label>
          <input class="devis-input" id="fc-date_mission" type="date" value="${src.date_mission || src.date || today}"/>
        </div>
        ${src.numero ? '<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Réf. devis</label><input class="devis-input" value="'+src.numero+'" readonly style="background:#F5F6FA;color:#6B7280"/></div>' : ''}
      </div>

      <!-- Section paiement — visible uniquement si statut = Payé -->
      <div id="fc-paiement-section" style="display:${(src.statut||'Facturé')==='Payé'?'block':'none'};margin-top:12px;padding:14px;background:#F0FDF4;border-radius:10px;border:1px solid #6EE7B7">
        <div style="font-weight:700;color:#065F46;font-size:12px;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">💳 Informations de paiement</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="devis-field">
            <label class="devis-label">Date de paiement</label>
            <input class="devis-input" id="fc-date_paiement" type="date" value="${src.date_paiement || today}"/>
          </div>
          <div class="devis-field">
            <label class="devis-label">Mode de paiement</label>
            <select class="devis-select" id="fc-mode_paiement">
              ${['Virement bancaire','Chèque','Carte bancaire','Espèces','Paiement en ligne'].map(function(m){ return '<option '+(( src.mode_paiement||'Virement bancaire')===m?'selected':'')+'>'+m+'</option>'; }).join('')}
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="devis-section">
      <div class="devis-section-title" style="color:#1B4332">👤 Client</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Société (optionnel)</label><input class="devis-input" id="fc-client_societe" type="text" value="${src.client_societe||''}" placeholder="Laissez vide si particulier"/></div>
        <div class="devis-field"><label class="devis-label">Nom</label><input class="devis-input" id="fc-client_nom" type="text" value="${src.client_nom||''}"/></div>
        <div class="devis-field"><label class="devis-label">Prénom</label><input class="devis-input" id="fc-client_prenom" type="text" value="${src.client_prenom||''}"/></div>
        <div class="devis-field"><label class="devis-label">Téléphone</label><input class="devis-input" id="fc-client_tel" type="tel" value="${src.client_tel||''}"/></div>
        <div class="devis-field"><label class="devis-label">Email</label><input class="devis-input" id="fc-client_email" type="email" value="${src.client_email||''}"/></div>
        <div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Adresse du bien</label><input class="devis-input" id="fc-bien_adresse" type="text" value="${src.bien_adresse||''}"/></div>
        <div class="devis-field"><label class="devis-label">Type de bien</label>
          <select class="devis-select" id="fc-bien_type">
            ${['Maison','Appartement','Local commercial','Immeuble'].map(t => `<option ${(src.bien_type||'Maison')===t?'selected':''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="devis-field"><label class="devis-label">Statut fiscal</label>
          <select class="devis-select" id="fc-statut_fiscal">
            <option ${(src.statut_fiscal||p.statut_fiscal||'HT')==='HT'?'selected':''} value="HT">HT</option>
            <option ${(src.statut_fiscal||p.statut_fiscal||'HT')==='TTC'?'selected':''} value="TTC">TTC</option>
          </select>
        </div>
      </div>
    </div>

    <div class="devis-section">
      <div class="devis-section-title" style="color:#1B4332">🧾 Coordonnées de facturation</div>
      <p style="font-size:12px;color:#6B7280;margin-bottom:10px">Renseigne uniquement si différentes du client (société, adresse de facturation...)</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Société (optionnel)</label>
          <input class="devis-input" id="fc-fact_societe" type="text" value="${src.fact_societe||''}" placeholder="Laissez vide si particulier"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Nom facturation</label>
          <input class="devis-input" id="fc-fact_nom" type="text" value="${src.fact_nom||''}" placeholder="Idem client si vide"/>
        </div>
        <div class="devis-field">
          <label class="devis-label">Prénom facturation</label>
          <input class="devis-input" id="fc-fact_prenom" type="text" value="${src.fact_prenom||''}" placeholder="Idem client si vide"/>
        </div>
        <div class="devis-field" style="grid-column:1/-1">
          <label class="devis-label">Adresse de facturation</label>
          <input class="devis-input" id="fc-fact_adresse" type="text" value="${src.fact_adresse||''}" placeholder="Idem adresse du bien si vide"/>
        </div>
      </div>
    </div>

    <div class="devis-section">
      <div class="devis-section-title" style="color:#1B4332">${isSpecial ? '🏘️ Biens facturés (devis spécial)' : '🔬 Prestations réalisées'}</div>

      ${isSpecial ? `
        <!-- Devis spécial : récapitulatif par lot -->
        <div id="fc-lots-recap">
          ${lots.map(function(lot, i) {
            var adresse = lot.meme_adresse ? (src.adresse_commune||'') : (lot.adresse||'');
            return '<div style="border:1.5px solid #E2E5F0;border-radius:10px;padding:12px;margin-bottom:10px">'
              +'<div style="font-weight:800;color:#059669;font-size:13px;margin-bottom:6px">🏠 Bien N°'+(i+1)+(lot.label?' — '+lot.label:'')+'</div>'
              +(adresse?'<div style="font-size:11px;color:#6B7280;margin-bottom:2px">📍 '+adresse+'</div>':'')
              +'<div style="font-size:11px;color:#6B7280;margin-bottom:6px">Type : <strong>'+( lot.type_bien||'')+'</strong></div>'
              +'<div style="font-size:11px;color:#374151;margin-bottom:8px;line-height:1.6">'+( lot.diagnostics||[]).map(function(d){return '· '+d;}).join('  ')+'</div>'
              +'<div style="text-align:right;font-weight:800;color:#059669;font-size:14px">Sous-total : '+parseFloat(lot.sous_total||0).toFixed(2)+' €</div>'
              +'</div>';
          }).join('')}
        </div>
        <div style="margin-top:4px;padding:14px;background:#F0FDF4;border-radius:10px;border:1px solid #BBF7D0;display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:14px;font-weight:700;color:#065F46">Total HT (${lots.length} bien${lots.length>1?'s':''})</span>
          <span style="font-size:18px;font-weight:800;color:#1B4332">${totalLotsHT.toFixed(2)} €</span>
        </div>
      ` : `
        <!-- Devis standard : grille de diagnostics -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" id="fc-diags-grid">
          ${(function(){
            var _PREV = typeof PRELEVEMENTS_WITH_QTE !== 'undefined' ? PRELEVEMENTS_WITH_QTE : ['Prélèvement Amiante','Prélèvement Plomb'];
            var tarifs = Object.assign({}, TARIFS_DEFAULT, JSON.parse(localStorage.getItem('dd_tarifs') || '{}'));
            return DEVIS_DIAGNOSTICS_LIST.map(function(d) {
              var isSel    = diags.includes(d);
              var isPrelev = _PREV.indexOf(d) >= 0;
              var qte_prel = isPrelev ? Math.max(1, parseInt((src.qte_manuels && src.qte_manuels[d]) || 1)) : 1;
              return '<div class="diag-item '+(isSel?'selected':'')+'" onclick="toggleFactureDiag(this,\''+d+'\')" style="'+(isSel?'border-color:#1B4332;background:#1B433212':'')+'">'
                +'<input type="checkbox" '+(isSel?'checked':'')+' readonly style="accent-color:#1B4332"/>'
                +'<span style="font-size:12px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+d+'</span>'
                +(isPrelev ? '<input type="number" class="fc-qte-prelev" data-diag="'+d+'" value="'+qte_prel+'" min="1" step="1" onclick="event.stopPropagation()" onchange="updateFactureTotal()" title="Quantité" style="width:28px;font-size:11px;color:#1B4332;font-weight:700;text-align:center;border:none;border-bottom:1px dashed #6EE7B7;background:transparent;outline:none;padding:0 1px;flex-shrink:0"/><span style="font-size:10px;color:#1B4332;margin:0 2px;flex-shrink:0">×</span>' : '')
                +'<span style="font-size:11px;color:#1B4332;font-weight:700;margin-left:auto;flex-shrink:0">'+(tarifs[d]||0)+'€</span>'
                +'</div>';
            }).join('');
          })()}
        </div>
        <div style="margin-top:14px;padding:14px;background:#F0FDF4;border-radius:10px;border:1px solid #BBF7D0;display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:14px;font-weight:700;color:#065F46">Total HT</span>
          <span id="fc-total-display" style="font-size:18px;font-weight:800;color:#1B4332">${parseFloat(src.prix_final && parseFloat(src.prix_final) > 0 ? src.prix_final : (src.total_ht||0)).toFixed(2)} €</span>
        </div>
      `}

      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #BBF7D0">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:12px;color:#6B7280;white-space:nowrap;font-weight:600">Prix forfaitaire</span>
          <input id="fc-prix_final" type="number" min="0" step="1"
            value="${src.prix_final && src.prix_final > 0 ? parseFloat(src.prix_final) : ''}"
            placeholder="Vide = calcul auto"
            style="flex:1;padding:5px 7px;border-radius:6px;border:1.5px solid #BBF7D0;font-size:13px;font-family:inherit;outline:none;color:#1B4332;font-weight:700"/>
          <span style="font-size:12px;color:#6B7280">€ HT</span>
        </div>
        <div style="font-size:10px;color:#9ca3af;margin-top:3px">Si renseigné, remplace le total dans le PDF et l'e-mail</div>
      </div>
    </div>

    <button class="facture-btn-primary" onclick="saveFactureForm()">💾 Enregistrer la facture</button>
    <button onclick="var f=(_factureEdit!==null?getAllFactures()[_factureEdit]:null);if(f)genererPDFFacture(f)" style="width:100%;padding:12px;border-radius:10px;border:2px solid #1B4332;background:#fff;color:#1B4332;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px" ${_factureEdit===null?'disabled style="opacity:.4"':''}>📄 Générer PDF facture</button>
    <button onclick="var f=(_factureEdit!==null?getAllFactures()[_factureEdit]:null);if(f)envoyerMailFacture(f)" style="width:100%;padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px" ${_factureEdit===null?'disabled style="opacity:.4"':''}>✉️ Envoyer par mail</button>
    ${_factureEdit !== null && (getAllFactures()[_factureEdit]?.statut === 'Facturé') ? '<button onclick="var f=getAllFactures()[_factureEdit];if(f)envoyerRelanceFacture(f)" style="width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#F59E0B,#D97706);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">🔔 Relancer le client</button>' : ''}
    ${(function(){ var pp=getCompanyProfile(); return pp.lien_paiement ? '<button onclick="window.open(\''+pp.lien_paiement+'\',\'_blank\')" style="width:100%;padding:12px;border-radius:10px;border:2px solid #0891B2;background:linear-gradient(135deg,#0891B2,#0E7490);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:10px">💳 Lien de paiement en ligne</button>' : ''; })()}
    ${_factureEdit !== null ? '<button onclick="supprimerFacture()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #EF4444;background:#fff;color:#EF4444;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer cette facture</button>' : ''}`;

  updateFactureTotal();
}

function togglePaiementSection() {
  var statut = document.getElementById('fc-statut')?.value;
  var section = document.getElementById('fc-paiement-section');
  if (section) section.style.display = (statut === 'Payé') ? 'block' : 'none';
}

function toggleFactureDiag(el, diag) {
  el.classList.toggle('selected');
  var isSel = el.classList.contains('selected');
  el.querySelector('input').checked = isSel;
  el.style.borderColor = isSel ? '#1B4332' : '';
  el.style.background  = isSel ? '#1B433212' : '';
  updateFactureTotal();
}

function updateFactureTotal() {
  var tarifs = Object.assign({}, TARIFS_DEFAULT, JSON.parse(localStorage.getItem('dd_tarifs') || '{}'));
  var _PREV  = typeof PRELEVEMENTS_WITH_QTE !== 'undefined' ? PRELEVEMENTS_WITH_QTE : ['Prélèvement Amiante','Prélèvement Plomb'];
  var total  = 0;
  Array.from(document.querySelectorAll('#fc-diags-grid .diag-item.selected')).forEach(function(el) {
    var d     = el.querySelector('span').textContent;
    var price = parseFloat(tarifs[d]) || 0;
    if (_PREV.indexOf(d) >= 0) {
      var qteInp = el.querySelector('.fc-qte-prelev[data-diag="'+d+'"]');
      var qty    = qteInp ? Math.max(1, parseInt(qteInp.value) || 1) : 1;
      total += price * qty;
    } else {
      total += price;
    }
  });
  var disp = document.getElementById('fc-total-display');
  if (disp) disp.textContent = total.toFixed(2) + ' €';
}

function getFactureFormData() {
  var tarifs    = Object.assign({}, TARIFS_DEFAULT, JSON.parse(localStorage.getItem('dd_tarifs') || '{}'));
  var p         = getCompanyProfile();
  var src       = _factureFromDevis || (_factureEdit !== null ? getAllFactures()[_factureEdit] : {});
  var isSpecial = src.type === 'special';
  var lots      = src.lots || [];
  var sel, totalHt, _qm = {};
  if (isSpecial) {
    // Facture spéciale : total calculé depuis les lots, diagnostics = liste globale pour référence
    sel     = lots.reduce(function(acc, l) { return acc.concat(l.diagnostics||[]); }, []);
    sel     = sel.filter(function(d, i) { return sel.indexOf(d) === i; }); // dédupliqué
    totalHt = lots.reduce(function(s, l) { return s + parseFloat(l.sous_total||0); }, 0);
  } else {
    sel = Array.from(document.querySelectorAll('#fc-diags-grid .diag-item.selected')).map(function(el) {
      return el.querySelector('span').textContent;
    });
    // Collect quantités prélèvements depuis la grille
    _qm = {};
    document.querySelectorAll('#fc-diags-grid .fc-qte-prelev').forEach(function(inp) {
      _qm[inp.dataset.diag] = Math.max(1, parseInt(inp.value) || 1);
    });
    var _PREV2 = typeof PRELEVEMENTS_WITH_QTE !== 'undefined' ? PRELEVEMENTS_WITH_QTE : ['Prélèvement Amiante','Prélèvement Plomb'];
    totalHt = sel.reduce(function(s, d) {
      var price = parseFloat(tarifs[d]) || 0;
      if (_PREV2.indexOf(d) >= 0) {
        return s + price * Math.max(1, parseInt((_qm && _qm[d]) || 1));
      }
      return s + price;
    }, 0);
  }
  var qte_manuels = isSpecial ? (src.qte_manuels || {}) : (_qm || {});
  return {
    numero_facture: document.getElementById('fc-numero_facture')?.value || '',
    numero:         src.numero || '',
    date_facture:   document.getElementById('fc-date_facture')?.value   || '',
    date_mission:   document.getElementById('fc-date_mission')?.value   || '',
    statut:         document.getElementById('fc-statut')?.value         || 'Facturé',
    date_paiement:  document.getElementById('fc-date_paiement')?.value  || '',
    mode_paiement:  document.getElementById('fc-mode_paiement')?.value  || '',
    client_societe: document.getElementById('fc-client_societe')?.value || '',
    client_nom:     document.getElementById('fc-client_nom')?.value     || '',
    client_prenom:  document.getElementById('fc-client_prenom')?.value  || '',
    client_tel:     document.getElementById('fc-client_tel')?.value     || '',
    client_email:   document.getElementById('fc-client_email')?.value   || '',
    bien_adresse:   document.getElementById('fc-bien_adresse')?.value   || '',
    bien_type:      document.getElementById('fc-bien_type')?.value      || '',
    fact_societe:   document.getElementById('fc-fact_societe')?.value   || '',
    fact_nom:       document.getElementById('fc-fact_nom')?.value       || '',
    fact_prenom:    document.getElementById('fc-fact_prenom')?.value    || '',
    fact_adresse:   document.getElementById('fc-fact_adresse')?.value   || '',
    statut_fiscal:        document.getElementById('fc-statut_fiscal')?.value || p.statut_fiscal || 'HT',
    // Champs propagés depuis le devis source
    type:                 src.type || '',
    lots:                 isSpecial ? lots : [],
    adresse_commune:      src.adresse_commune || '',
    periode_construction: src.periode_construction || '',
    nb_pieces:            src.nb_pieces            || '',
    dependances:          src.dependances           || [],
    dep_custom:           src.dep_custom            || '',
    taux_tva:             p.taux_tva || 20,
    diagnostics:          sel,
    qte_manuels:          qte_manuels,
    total_ht:             totalHt,
    total_ttc:            totalHt * (1 + (p.taux_tva || 20) / 100),
    prix_final:           parseFloat(document.getElementById('fc-prix_final')?.value) || 0,
    savedAt:              new Date().toISOString(),
  };
}

function saveFactureForm() {
  var data = getFactureFormData();
  var list = getAllFactures();
  if (_factureEdit !== null) {
    // Préserver l'id existant (lire depuis localStorage qui est toujours à jour après sync)
    var existing = list[_factureEdit] || {};
    data.id        = existing.id        || _genId();
    data.updatedAt = Date.now();
    list[_factureEdit] = data;
  } else {
    data.id        = _genId();
    data.updatedAt = Date.now();
    list.push(data);
    _factureEdit = list.length - 1;
  }
  saveAllFactures(list);
  _factureFromDevis = null;
  var btn = document.querySelector('.facture-btn-primary');
  if (btn) { btn.textContent = '✅ Enregistrée !'; btn.style.background = '#22C55E'; }
  setTimeout(function() { renderFactureScreen('form'); }, 1200);
}

function supprimerFacture() {
  if (!confirm('Supprimer cette facture ?')) return;
  var list = getAllFactures();
  list.splice(_factureEdit, 1);
  saveAllFactures(list);
  _factureEdit = null;
  renderFactureScreen('list');
}

// ═══════════════════════════════════════════════════════════════════════════
// FACTURES D'ACOMPTE — FA2026-xxx
// ═══════════════════════════════════════════════════════════════════════════

function renderFactureAcompteForm(body) {
  var src   = _factureEdit !== null ? getAllFactures()[_factureEdit] : {};
  var p     = getCompanyProfile();
  var today = new Date().toISOString().split('T')[0];
  var statuts = ['Facturé','Payé','Annulé'];

  var pctAcompte    = src.pct_acompte    || 0;
  var montantDevis  = parseFloat(src.montant_devis_ht  || 0);
  var montantAcompte= parseFloat(src.montant_acompte_ht|| 0);

  body.innerHTML =
    '<button onclick="typeof _factureBackCallback===\'function\'?_factureBackCallback():(renderFactureScreen(\'list\'),_factureFromDevis=null)" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:#1B4332;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:16px;font-family:inherit">← Retour</button>'
    +'<div style="background:linear-gradient(135deg,#0891B2,#0E7490);border-radius:12px;padding:14px 16px;margin-bottom:16px;color:#fff">'
    +'<div style="font-size:15px;font-weight:800">💳 Facture d\'acompte</div>'
    +'<div style="font-size:11px;opacity:0.85;margin-top:3px">Numérotée FA' + new Date().getFullYear() + '-xxx — distincte des factures finales</div>'
    +'</div>'
    +'<div class="devis-section"><div class="devis-section-title" style="color:#1B4332">📋 Informations</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field"><label class="devis-label">N° Facture acompte</label><input class="devis-input" id="fa-numero" type="text" value="'+(src.numero_facture||genFactureAcompteNumero())+'" readonly style="background:#F5F6FA;color:#6B7280"/></div>'
    +'<div class="devis-field"><label class="devis-label">Date</label><input class="devis-input" id="fa-date" type="date" value="'+(src.date_facture||today)+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Statut</label><select class="devis-select" id="fa-statut">'+statuts.map(function(s){return '<option '+((src.statut||'Facturé')===s?'selected':'')+'>'+s+'</option>';}).join('')+'</select></div>'
    +'<div class="devis-field"><label class="devis-label">Réf. devis (optionnel)</label><input class="devis-input" id="fa-devis-ref" type="text" value="'+((src.numero||'').replace(/"/g,'&quot;'))+'" placeholder="D2026-xxx"/></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title" style="color:#1B4332">📝 Objet de la mission</div>'
    +'<input class="devis-input" id="fa-intitule" type="text" value="'+((src.intitule_mission||'').replace(/"/g,'&quot;'))+'" placeholder="Ex : Diagnostics immobiliers — 12 rue des Fleurs"/>'
    +'</div>'
    +'<div class="devis-section"><div class="devis-section-title" style="color:#1B4332">👤 Client</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">Société (optionnel)</label><input class="devis-input" id="fa-societe" type="text" value="'+((src.client_societe||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Nom *</label><input class="devis-input" id="fa-nom" type="text" value="'+((src.client_nom||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Prénom</label><input class="devis-input" id="fa-prenom" type="text" value="'+((src.client_prenom||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Téléphone</label><input class="devis-input" id="fa-tel" type="tel" value="'+((src.client_tel||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field"><label class="devis-label">Email</label><input class="devis-input" id="fa-email" type="email" value="'+((src.client_email||'').replace(/"/g,'&quot;'))+'"/></div>'
    +'<div class="devis-field" style="grid-column:1/-1"><label class="devis-label">📍 Adresse du bien</label><input class="devis-input" id="fa-adresse" type="text" value="'+((src.bien_adresse||'').replace(/"/g,'&quot;'))+'" placeholder="12 rue des Acacias, 75001 Paris"/></div>'
    +'</div></div>'
    +'<div class="devis-section"><div class="devis-section-title" style="color:#1B4332">💰 Montant de l\'acompte</div>'
    +'<div class="devis-field" style="margin-bottom:12px"><label class="devis-label">Montant total HT du devis (€)</label>'
    +'<input class="devis-input" id="fa-montant-devis" type="number" min="0" step="0.01" value="'+montantDevis.toFixed(2)+'" oninput="updateAcompteTotal()" placeholder="Ex : 450.00"/></div>'
    +'<div style="margin-bottom:12px"><div class="devis-label" style="margin-bottom:8px">Pourcentage d\'acompte</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
    +'<button id="fa-pct-30" onclick="setAcomptePct(30)" style="flex:1;padding:12px 8px;border-radius:10px;border:2px solid '+(pctAcompte===30?'#0891B2':'#E2E5F0')+';background:'+(pctAcompte===30?'#E0F2FE':'#fff')+';color:'+(pctAcompte===30?'#0E7490':'#374151')+';font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">30%</button>'
    +'<button id="fa-pct-50" onclick="setAcomptePct(50)" style="flex:1;padding:12px 8px;border-radius:10px;border:2px solid '+(pctAcompte===50?'#0891B2':'#E2E5F0')+';background:'+(pctAcompte===50?'#E0F2FE':'#fff')+';color:'+(pctAcompte===50?'#0E7490':'#374151')+';font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">50%</button>'
    +'<button id="fa-pct-0" onclick="setAcomptePct(0)" style="flex:1;padding:12px 8px;border-radius:10px;border:2px solid '+(pctAcompte===0?'#0891B2':'#E2E5F0')+';background:'+(pctAcompte===0?'#E0F2FE':'#fff')+';color:'+(pctAcompte===0?'#0E7490':'#374151')+';font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">Libre</button>'
    +'</div>'
    +'<input type="hidden" id="fa-pct-value" value="'+pctAcompte+'"/>'
    +'</div>'
    +'<div class="devis-field" style="margin-bottom:12px"><label class="devis-label">Montant de l\'acompte HT (€)</label>'
    +'<input class="devis-input" id="fa-montant-acompte" type="number" min="0" step="0.01" value="'+montantAcompte.toFixed(2)+'" oninput="_faLockLibre()" placeholder="Calculé automatiquement ou saisi librement"/></div>'
    +'<div style="background:#F0F9FF;border:1.5px solid #BAE6FD;border-radius:10px;padding:12px 14px">'
    +'<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="font-size:12px;color:#6B7280">Montant acompte HT</span><span id="fa-display-acompte" style="font-size:13px;font-weight:700;color:#0891B2">'+montantAcompte.toFixed(2)+' €</span></div>'
    +'<div style="display:flex;justify-content:space-between"><span style="font-size:12px;color:#6B7280">Solde restant HT</span><span id="fa-display-solde" style="font-size:13px;font-weight:700;color:#059669">'+Math.max(0, montantDevis - montantAcompte).toFixed(2)+' €</span></div>'
    +'</div></div>'
    +'<button class="facture-btn-primary" onclick="saveFactureAcompteForm()">💾 Enregistrer la facture d\'acompte</button>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<button onclick="if(_factureEdit!==null&&getAllFactures()[_factureEdit])genererPDFFactureAcompte(getAllFactures()[_factureEdit])" style="padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_factureEdit===null?'not-allowed':'pointer')+';opacity:'+(_factureEdit===null?.4:1)+'" '+(_factureEdit===null?'disabled':'')+'>📄 Générer PDF</button>'
    +'<button onclick="if(_factureEdit!==null&&getAllFactures()[_factureEdit])envoyerMailFactureAcompte(getAllFactures()[_factureEdit])" style="padding:12px;border-radius:10px;border:2px solid #0891B2;background:#fff;color:#0891B2;font-size:13px;font-weight:700;font-family:inherit;cursor:'+(_factureEdit===null?'not-allowed':'pointer')+';opacity:'+(_factureEdit===null?.4:1)+'" '+(_factureEdit===null?'disabled':'')+'>✉️ Envoyer mail</button>'
    +'</div>'
    +(_factureEdit !== null ? '<button onclick="supprimerFactureAcompte()" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #FCA5A5;background:#fff;color:#EF4444;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:4px">🗑️ Supprimer</button>' : '');
}

function setAcomptePct(pct) {
  document.getElementById('fa-pct-value').value = pct;
  ['30','50','0'].forEach(function(v) {
    var btn = document.getElementById('fa-pct-'+v);
    if (!btn) return;
    var active = (parseInt(v) === pct);
    btn.style.borderColor = active ? '#0891B2' : '#E2E5F0';
    btn.style.background  = active ? '#E0F2FE' : '#fff';
    btn.style.color       = active ? '#0E7490' : '#374151';
  });
  if (pct > 0) {
    var montant = parseFloat(document.getElementById('fa-montant-devis')?.value) || 0;
    var acompte = +(montant * pct / 100).toFixed(2);
    var el = document.getElementById('fa-montant-acompte');
    if (el) el.value = acompte.toFixed(2);
    _faUpdateDisplays(montant, acompte);
  }
}

function _faLockLibre() {
  // Quand l'utilisateur saisit manuellement, passer en mode "Libre"
  document.getElementById('fa-pct-value').value = 0;
  setAcomptePct(0); // highlight Libre
  var montantDevis  = parseFloat(document.getElementById('fa-montant-devis')?.value)  || 0;
  var montantAcomp  = parseFloat(document.getElementById('fa-montant-acompte')?.value)|| 0;
  _faUpdateDisplays(montantDevis, montantAcomp);
}

function updateAcompteTotal() {
  var pct    = parseInt(document.getElementById('fa-pct-value')?.value) || 0;
  var montant= parseFloat(document.getElementById('fa-montant-devis')?.value) || 0;
  var acompte= pct > 0 ? +(montant * pct / 100).toFixed(2) : (parseFloat(document.getElementById('fa-montant-acompte')?.value)||0);
  if (pct > 0) {
    var el = document.getElementById('fa-montant-acompte');
    if (el) el.value = acompte.toFixed(2);
  }
  _faUpdateDisplays(montant, acompte);
}

function _faUpdateDisplays(montantDevis, montantAcompte) {
  var da = document.getElementById('fa-display-acompte');
  var ds = document.getElementById('fa-display-solde');
  if (da) da.textContent = montantAcompte.toFixed(2)+' €';
  if (ds) ds.textContent = Math.max(0, montantDevis - montantAcompte).toFixed(2)+' €';
}

function saveFactureAcompteForm() {
  var nom = (document.getElementById('fa-nom')?.value||'').trim();
  var soc = (document.getElementById('fa-societe')?.value||'').trim();
  if (!nom && !soc) { alert('Renseigne au moins le nom du client.'); return; }
  var montantDevis  = parseFloat(document.getElementById('fa-montant-devis')?.value)  || 0;
  var montantAcompte= parseFloat(document.getElementById('fa-montant-acompte')?.value)|| 0;
  var pctAcompte    = parseInt(document.getElementById('fa-pct-value')?.value)         || 0;
  var p = getCompanyProfile();
  var data = {
    type_facture:      'acompte',
    numero_facture:    document.getElementById('fa-numero')?.value     || '',
    date_facture:      document.getElementById('fa-date')?.value       || '',
    statut:            document.getElementById('fa-statut')?.value     || 'Facturé',
    numero:            document.getElementById('fa-devis-ref')?.value  || '',
    intitule_mission:  document.getElementById('fa-intitule')?.value   || '',
    client_societe:    document.getElementById('fa-societe')?.value    || '',
    client_nom:        document.getElementById('fa-nom')?.value        || '',
    client_prenom:     document.getElementById('fa-prenom')?.value     || '',
    client_tel:        document.getElementById('fa-tel')?.value        || '',
    client_email:      document.getElementById('fa-email')?.value      || '',
    bien_adresse:      document.getElementById('fa-adresse')?.value    || '',
    pct_acompte:       pctAcompte,
    montant_devis_ht:  montantDevis,
    montant_acompte_ht:montantAcompte,
    solde_restant_ht:  Math.max(0, montantDevis - montantAcompte),
    total_ht:          montantAcompte,
    total_ttc:         montantAcompte * (1 + (p.taux_tva || 20) / 100),
    taux_tva:          p.taux_tva || 20,
    savedAt:           new Date().toISOString()
  };
  var list = getAllFactures();
  if (_factureEdit !== null) {
    var existing = list[_factureEdit] || {};
    data.id        = existing.id        || _genId();
    data.updatedAt = Date.now();
    list[_factureEdit] = data;
  } else {
    data.id        = _genId();
    data.updatedAt = Date.now();
    list.push(data);
    _factureEdit = list.length - 1;
  }
  saveAllFactures(list);
  _isAcompteMode = false;
  var btn = document.querySelector('.facture-btn-primary');
  if (btn) { btn.textContent = '✅ Enregistrée !'; btn.style.background = '#22C55E'; }
  setTimeout(function() { renderFactureScreen('form'); }, 1200);
}

function supprimerFactureAcompte() {
  if (!confirm('Supprimer cette facture d\'acompte ?')) return;
  var list = getAllFactures();
  list.splice(_factureEdit, 1);
  saveAllFactures(list);
  _factureEdit = null;
  renderFactureScreen('list');
}

// ─── Envoi mail facture d'acompte ───
function envoyerMailFactureAcompte(facture) {
  if (!facture) { alert('Facture introuvable.'); return; }
  if (!facture.client_email) { alert('Renseigne l\'email du client avant d\'envoyer.'); return; }
  var btn = document.querySelector('[onclick*="envoyerMailFactureAcompte"]');
  if (btn) { btn.textContent = '⏳ Envoi...'; btn.disabled = true; }
  var pdfResult = genererPDFFactureAcompte(facture, true);
  if (!pdfResult || !pdfResult.blob) {
    if (btn) { btn.textContent = '✉️ Envoyer mail'; btn.disabled = false; }
    alert('Erreur génération PDF.'); return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    var p = getCompanyProfile();
    var societe = p.nom_societe || 'Coup 2 Pouce';
    var pctLabel = facture.pct_acompte > 0 ? 'Acompte ' + facture.pct_acompte + '%' : 'Acompte';
    fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to:          facture.client_email,
        subject:     pctLabel + ' — Facture N° ' + facture.numero_facture + ' — ' + (facture.bien_adresse||''),
        html:        '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">'
                   + '<div style="background:linear-gradient(135deg,#0891B2,#0E7490);padding:24px;border-radius:12px 12px 0 0"><h1 style="color:#fff;margin:0;font-size:20px">'+societe+'</h1></div>'
                   + '<div style="padding:24px;border:1px solid #E5E7EB;border-top:none;background:#fff">'
                   + '<p>Bonjour <strong>'+(facture.client_prenom||'')+' '+(facture.client_nom||facture.client_societe||'')+'</strong>,</p>'
                   + '<p>Veuillez trouver ci-joint votre facture d\'acompte <strong>N° '+facture.numero_facture+'</strong>.</p>'
                   + '<div style="background:#F0F9FF;border-radius:8px;padding:14px;margin:16px 0">'
                   + '<div style="font-size:13px;color:#0E7490;font-weight:700">'+pctLabel+'</div>'
                   + '<div style="font-size:22px;font-weight:800;color:#0891B2;margin-top:4px">'+parseFloat(facture.montant_acompte_ht||0).toFixed(2)+' € HT</div>'
                   + (facture.solde_restant_ht > 0 ? '<div style="font-size:12px;color:#6B7280;margin-top:8px">Solde restant : '+parseFloat(facture.solde_restant_ht).toFixed(2)+' € HT</div>' : '')
                   + '</div>'
                   + '<p>Cordialement,<br><strong>'+(p.nom_responsable||societe)+'</strong></p>'
                   + '</div></div>',
        attachments: [{ filename: pdfResult.filename, content: e.target.result.split(',')[1] }],
        fromName:    societe,
        fromEmail:   'noreply@coup2pouce-pro.fr',
        replyTo:     p.email || '',
        cc:          p.email || localStorage.getItem('fb_email') || ''
      })
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (btn) { btn.textContent = '✉️ Envoyer mail'; btn.disabled = false; }
      if (data.success || data.id) alert('✅ Facture d\'acompte envoyée à '+facture.client_email+' !');
      else alert('⚠️ Erreur : '+(data.error||JSON.stringify(data)));
    })
    .catch(function(err) {
      if (btn) { btn.textContent = '✉️ Envoyer mail'; btn.disabled = false; }
      alert('❌ Erreur : '+err.message);
    });
  };
  reader.readAsDataURL(pdfResult.blob);
}
