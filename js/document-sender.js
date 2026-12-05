// ─────────────────────────────────────────────
// DOCUMENT-SENDER.JS
// Envoi des documents réglementaires après validation devis
// Les PDF sont stockés dans localStorage via Profil → Documents réglementaires
// ─────────────────────────────────────────────

var DOCS_REGLEMENTAIRES = [
  { id:'consentement', label:'Feuille de consentement',              icon:'📝', desc:'Accord du client pour la réalisation des diagnostics' },
  { id:'cgv',          label:'Conditions Générales de Vente (CGV)',  icon:'📋', desc:'Conditions contractuelles de la prestation' },
  { id:'cgi',          label:'Conditions Générales d\'Intervention (CGI)', icon:'🔧', desc:'Modalités techniques d\'intervention' }
];

function _getStoredDocs() {
  try { return JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}'); } catch(e) { return {}; }
}

function _telechargerDocReglementaire(docId) {
  var d = _getStoredDocs()[docId];
  if (!d) { alert('Document non disponible. Uploade-le dans Profil → Documents réglementaires.'); return; }
  var a = document.createElement('a');
  a.href = d.data;
  a.download = d.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function ouvrirEnvoiDocuments() {
  var devis = (_devisEdit !== null) ? getAllDevis()[_devisEdit] : null;
  if (!devis) { alert('Enregistre d\'abord le devis.'); return; }

  var p          = getCompanyProfile();
  var storedDocs = _getStoredDocs();
  var tousPresents = DOCS_REGLEMENTAIRES.every(function(doc) { return !!storedDocs[doc.id]; });

  var sujet = 'Documents réglementaires — Devis N° ' + (devis.numero || '');
  var corps = [
    'Bonjour ' + (devis.client_prenom || '') + ' ' + (devis.client_nom || '') + ',',
    '',
    'Suite à l\'établissement du devis N° ' + (devis.numero || '') + ' concernant le bien situé au ' + (devis.bien_adresse || '') + ',',
    'vous trouverez ci-joint les documents réglementaires suivants :',
    '',
    '  • Feuille de consentement',
    '  • Conditions Générales de Vente (CGV)',
    '  • Conditions Générales d\'Intervention (CGI)',
    '',
    'Ces documents sont à lire et conserver.',
    'N\'hésitez pas à nous contacter pour toute question.',
    '',
    'Cordialement,',
    (p.nom_societe || '') + (p.telephone ? ' — ' + p.telephone : '')
  ].join('\n');

  var docsHtml = DOCS_REGLEMENTAIRES.map(function(doc) {
    var stored = storedDocs[doc.id];
    var dlBtn  = stored
      ? '<button onclick="_telechargerDocReglementaire(\'' + doc.id + '\')" style="padding:5px 10px;border-radius:6px;background:#F0FDF4;border:1px solid #BBF7D0;color:#065F46;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap">⬇️ PDF</button>'
      : '<span style="font-size:11px;color:#EF4444;font-weight:600;white-space:nowrap">⚠️ Non uploadé</span>';
    return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid ' + (stored ? '#BBF7D0' : '#E2E5F0') + ';border-radius:8px;margin-bottom:8px;background:' + (stored ? '#F0FDF4' : '#fff') + '">'
      + '<span style="font-size:20px">' + doc.icon + '</span>'
      + '<div style="flex:1;min-width:0">'
      + '<div style="font-size:13px;font-weight:700;color:#1B4332">' + doc.label + '</div>'
      + '<div style="font-size:11px;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (stored ? '📄 ' + stored.name : doc.desc) + '</div>'
      + '</div>'
      + dlBtn
      + '</div>';
  }).join('');

  var modal = document.createElement('div');
  modal.id  = 'docs-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';

  modal.innerHTML = '<div style="background:#fff;border-radius:16px;padding:20px;width:100%;max-width:440px;max-height:92vh;overflow-y:auto">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">'
    + '<h3 style="font-size:16px;font-weight:800;color:#1B4332">📄 Documents réglementaires</h3>'
    + '<button onclick="document.getElementById(\'docs-modal\').remove()" style="background:none;border:none;font-size:22px;cursor:pointer;color:#9ca3af;line-height:1">✕</button>'
    + '</div>'

    + '<div style="background:#F0FDF4;border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:13px;color:#065F46">'
    + '👤 <strong>' + (devis.client_prenom||'') + ' ' + (devis.client_nom||'') + '</strong>'
    + (devis.client_email ? '<br>✉️ ' + devis.client_email : ' — ⚠️ Pas d\'email renseigné')
    + '</div>'

    + (!tousPresents ? '<div style="background:#FEF3C7;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12px;color:#92400E">⚠️ Certains documents ne sont pas encore chargés. Va dans <strong>Profil → Documents réglementaires</strong> pour les uploader.</div>' : '')

    + '<div style="margin-bottom:14px">'
    + '<div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.7px;margin-bottom:8px">Documents à envoyer</div>'
    + docsHtml
    + '</div>'

    + '<div style="margin-bottom:10px">'
    + '<label style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;display:block;margin-bottom:5px">Email du client</label>'
    + '<input id="docs-email" type="email" value="' + (devis.client_email||'') + '" style="width:100%;padding:9px 12px;border-radius:8px;border:1.5px solid #E2E5F0;font-size:13px;font-family:inherit;box-sizing:border-box;outline:none"/>'
    + '</div>'

    + '<button id="btn-envoyer-docs" onclick="_envoyerDocsMail()" style="width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#2D6A4F,#1B4332);color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:8px">✉️ Envoyer les documents</button>'
    + '<p style="font-size:11px;color:#9ca3af;text-align:center">Les documents disponibles seront joints automatiquement.<br>Une copie vous sera envoyée par email.</p>'
    + '</div>';

  document.body.appendChild(modal);
}

// A5 : migration mailto: → Netlify Function send-email (PJ base64 + CC utilisateur)
function _envoyerDocsMail() {
  var email = document.getElementById('docs-email').value.trim();
  if (!email) { alert('Saisis l\'email du client.'); return; }

  var devis      = (_devisEdit !== null) ? getAllDevis()[_devisEdit] : null;
  var p          = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var societe    = p.nom_societe || 'DELY DIAG';
  var storedDocs = _getStoredDocs();

  // Construire les pièces jointes depuis les docs disponibles en localStorage
  var attachments = [];
  DOCS_REGLEMENTAIRES.forEach(function(doc) {
    var stored = storedDocs[doc.id];
    if (stored && stored.data) {
      var b64 = stored.data.split(',')[1];
      if (b64) attachments.push({ filename: stored.name || (doc.label + '.pdf'), content: b64 });
    }
  });

  if (attachments.length === 0) {
    alert('Aucun document disponible. Uploade-les dans Profil → Documents réglementaires avant d\'envoyer.');
    return;
  }

  // Vérifier taille totale des PJ
  var totalSize = attachments.reduce(function(s, a) { return s + (a.content ? a.content.length : 0); }, 0);
  if (totalSize > 4 * 1024 * 1024) {
    alert('⚠️ Les documents sont trop volumineux (' + Math.round(totalSize / 1024 / 1024) + ' Mo).
Réduis les PDF à moins de 3 Mo au total dans Profil → Documents réglementaires.');
    return;
  }

  var btn = document.getElementById('btn-envoyer-docs');
  if (btn) { btn.textContent = '⏳ Envoi...'; btn.disabled = true; }

  var clientNom  = devis ? ((devis.client_prenom||'') + ' ' + (devis.client_nom||'')).trim() : '';
  var subject    = 'Documents réglementaires' + (devis ? ' — Devis N° ' + (devis.numero || '') : '');

  var html = '<div style="font-family:sans-serif;max-width:600px;margin:0 auto">'
    + '<div style="background:#1B4332;padding:24px 32px;border-radius:8px 8px 0 0">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">' + societe + '</h1>'
    + (p.telephone ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.telephone + '</p>' : '')
    + '</div>'
    + '<div style="background:#F9FAFB;padding:28px 32px;border:1px solid #E5E7EB;border-top:none">'
    + '<p style="font-size:15px;color:#111827">Bonjour' + (clientNom ? ' ' + clientNom : '') + ',</p>'
    + '<p style="color:#374151">Suite à l\'établissement de votre devis'
    + (devis ? ' N° <strong>' + (devis.numero||'') + '</strong>' : '')
    + (devis && devis.bien_adresse ? ' pour le bien situé au <strong>' + devis.bien_adresse + '</strong>' : '')
    + ', veuillez trouver ci-joint les documents réglementaires suivants :</p>'
    + '<ul style="color:#374151;font-size:14px;line-height:2">'
    + attachments.map(function(a) { return '<li>' + a.filename + '</li>'; }).join('')
    + '</ul>'
    + '<p style="color:#374151">Ces documents sont à lire attentivement et à conserver.</p>'
    + '<p style="color:#374151;margin-top:24px">Cordialement,<br><strong>' + (p.nom_responsable || societe) + '</strong>'
    + (p.telephone ? '<br>' + p.telephone : '')
    + (p.email    ? '<br>' + p.email    : '') + '</p>'
    + '</div>'
    + '<div style="padding:12px 32px;font-size:11px;color:#9ca3af;border:1px solid #E5E7EB;border-top:none;border-radius:0 0 8px 8px;background:#fff">'
    + societe + (p.siret ? ' — SIRET : ' + p.siret : '')
    + '</div>'
    + '</div>';

  fetch('/.netlify/functions/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to:          email,
      subject:     subject,
      html:        html,
      attachments: attachments,
      fromName:    societe,
      fromEmail:   'noreply@coup2pouce-pro.fr',
      replyTo:     p.email || '',
      cc:          p.email || localStorage.getItem('fb_email') || ''
    })
  })
  .then(function(res) {
    var status = res.status;
    return res.text().then(function(t) { return { status: status, text: t }; });
  })
  .then(function(r) {
    if (btn) { btn.textContent = '✉️ Envoyer les documents'; btn.disabled = false; }
    var data;
    try { data = JSON.parse(r.text); } catch(e) { throw new Error('HTTP ' + r.status + ' — ' + r.text.substring(0, 200)); }
    if (data && data.success) {
      alert('✅ Documents envoyés à ' + email + ' !
📎 ' + attachments.length + ' document(s) joint(s).');
      var modal = document.getElementById('docs-modal');
      if (modal) modal.remove();
    } else {
      alert('⚠️ Erreur : ' + (data && data.error ? data.error : JSON.stringify(data)));
    }
  })
  .catch(function(err) {
    if (btn) { btn.textContent = '✉️ Envoyer les documents'; btn.disabled = false; }
    alert('❌ Erreur réseau : ' + err.message);
  });
}
