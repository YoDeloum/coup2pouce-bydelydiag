// ─────────────────────────────────────────────
// MAIL.JS — Ouverture de l'application mail
// ─────────────────────────────────────────────

/**
 * Ouvre l'app mail du téléphone avec les infos d'une mission
 * @param {Object} options - { to, subject, body }
 */
function ouvrirMail(options) {
  var to      = options.to      || '';
  var subject = options.subject || '';
  var body    = options.body    || '';
  // Copie automatique vers l'utilisateur (profil société, ou email de connexion en fallback)
  var p        = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var userMail = p.email || localStorage.getItem('fb_email') || '';
  var cc       = options.cc !== undefined ? options.cc : userMail;
  var gmailUrl = 'https://mail.google.com/mail/?view=cm&fs=1'
    + '&to='   + encodeURIComponent(to)
    + '&su='   + encodeURIComponent(subject)
    + '&body=' + encodeURIComponent(body)
    + (cc ? '&cc='  + encodeURIComponent(cc) : '')
    + (cc ? '&bcc=' + encodeURIComponent(cc) : '');
  window.open(gmailUrl, '_blank');
}

/**
 * Mail de confirmation de rendez-vous à partir d'une mission
 */
function envoyerMailMission(mission) {
  if (!mission) return;
  var p       = getCompanyProfile();
  var societe = p.nom_societe || 'DELY DIAG';
  var diags   = (mission.diags || []).join(', ') || 'Diagnostics immobiliers';

  var subject = 'Confirmation de rendez-vous — ' + societe;
  var body    = 'Bonjour ' + (mission.prenom || '') + ',\n\n'
    + 'Votre rendez-vous de diagnostic immobilier est confirmé.\n\n'
    + 'Bien : ' + (mission.adresse || '') + '\n'
    + 'Date : ' + (mission.date || '') + '\n'
    + 'Diagnostics : ' + diags + '\n\n'
    + 'En cas de question, n\'hésitez pas à nous contacter.\n\n'
    + 'Cordialement,\n'
    + (p.nom_responsable || p.nom_societe || societe) + '\n'
    + (p.telephone || '') + '\n'
    + (p.email || '');

  ouvrirMail({ to: mission.email || '', subject: subject, body: body });
}

// envoyerMailDevis — défini dans js/devis.js (version complète Netlify avec PDF + signature)

/**
 * Mail d'envoi de facture — via Netlify Function + Resend (PDF en pièce jointe)
 */
function envoyerMailFacture(facture) {
  if (!facture) { alert('Facture introuvable.'); return; }
  if (!facture.client_email) {
    alert('Renseigne d\'abord l\'email du client dans la facture avant d\'envoyer.');
    return;
  }

  var btn = document.querySelector('[onclick*="envoyerMailFacture"]');
  if (btn) { btn.textContent = '⏳ Préparation...'; btn.disabled = true; }

  var p       = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var societe = p.nom_societe || 'DELY DIAG';
  var htBase  = facture.prix_final && facture.prix_final > 0 ? parseFloat(facture.prix_final) : parseFloat(facture.total_ht || 0);
  var taux    = (facture.taux_tva || 20) / 100;
  var montant = facture.statut_fiscal === 'TTC'
    ? (htBase * (1 + taux)).toFixed(2) + ' € TTC'
    : htBase.toFixed(2) + ' € HT';

  var subject = 'Facture N°' + (facture.numero_facture || '') + ' — ' + societe;

  // 1. Compresser logo puis générer PDF facture en blob
  _compressLogoForEmail(p.logo, function(compressedLogo) {
  var pdfResult = (typeof genererPDFFacture === 'function') ? genererPDFFacture(facture, true, compressedLogo ? { compressedLogo: compressedLogo } : { skipLogo: true }) : null;
  if (!pdfResult || !pdfResult.blob) {
    if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
    alert('Erreur lors de la génération du PDF facture.');
    return;
  }

  // 2. Convertir blob en base64
  var reader = new FileReader();
  reader.onload = function(e) {
    var b64 = e.target.result.split(',')[1];
    var attachments = [{ filename: pdfResult.filename, content: b64 }];

    // 3. Construire HTML email
    var isPaye = (facture.statut === 'Payé');
    var html = '<div style="font-family:sans-serif;max-width:600px;margin:0 auto">'
      + '<div style="background:#1B4332;padding:24px 32px;border-radius:8px 8px 0 0">'
      + '<h1 style="color:#fff;margin:0;font-size:20px">' + societe + '</h1>'
      + (p.telephone ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.telephone + '</p>' : '')
      + (p.email ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.email + '</p>' : '')
      + '</div>'
      + '<div style="background:#F9FAFB;padding:28px 32px;border:1px solid #E5E7EB;border-top:none">'
      + '<p style="font-size:15px;color:#111827">Bonjour ' + (facture.client_prenom || '') + ',</p>'
      + '<p style="color:#374151">Veuillez trouver ci-joint votre facture suite à la réalisation '
      + 'des diagnostics immobiliers au <strong>' + (facture.bien_adresse || '') + '</strong>.</p>'
      + '<div style="background:#fff;border:2px solid ' + (isPaye ? '#6EE7B7' : '#E5E7EB') + ';border-radius:8px;padding:16px 20px;margin:20px 0">'
      + '<p style="margin:0 0 6px;font-size:13px;color:#6B7280">N° Facture</p>'
      + '<p style="margin:0 0 12px;font-size:18px;font-weight:700;color:#1B4332">' + (facture.numero_facture || '') + '</p>'
      + '<p style="margin:0 0 4px;font-size:13px;color:#6B7280">Montant</p>'
      + '<p style="margin:0 0 12px;font-size:20px;font-weight:800;color:#1B4332">' + montant + '</p>'
      + (isPaye
        ? '<p style="margin:0;padding:8px 12px;background:#D1FAE5;border-radius:6px;color:#065F46;font-weight:700;font-size:14px">✅ PAYÉE'
          + (facture.date_paiement ? ' le ' + new Date(facture.date_paiement).toLocaleDateString('fr-FR') : '')
          + (facture.mode_paiement ? ' — ' + facture.mode_paiement : '')
          + '</p>'
        : '<p style="margin:0;font-size:13px;color:#374151">Conditions : <strong>' + (p.conditions_paiement || 'Paiement à réception') + '</strong></p>')
      + '</div>'
      + ((!isPaye && p.rib_iban) ? '<p style="font-size:13px;color:#374151"><strong>IBAN :</strong> ' + p.rib_iban + '</p>' : '')
      + ((!isPaye && p.lien_paiement)
        ? '<a href="' + p.lien_paiement + '" style="display:inline-block;padding:12px 24px;background:#1B4332;color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">💳 Payer en ligne</a>'
        : '')
      + '<p style="color:#374151;margin-top:24px">Cordialement,<br><strong>' + (p.nom_responsable || societe) + '</strong></p>'
      + '</div>'
      + '<div style="padding:12px 32px;font-size:11px;color:#9ca3af;border:1px solid #E5E7EB;border-top:none;border-radius:0 0 8px 8px;background:#fff">'
      + societe + (p.adresse ? ' — ' + p.adresse : '') + (p.siret ? ' — SIRET : ' + p.siret : '')
      + '</div>'
      + '</div>';

    if (btn) btn.textContent = '⏳ Envoi en cours...';

    // 4. Appel Netlify Function send-email
    fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to:          facture.client_email,
        subject:     subject,
        html:        html,
        attachments: attachments,
        fromName:    p.nom_societe  || 'Coup 2 Pouce',
        fromEmail:   'noreply@coup2pouce-pro.fr',
        replyTo:     p.email || '',
        cc:          p.email || localStorage.getItem('fb_email') || ''
      })
    })
    .then(function(res) {
      var status = res.status;
      return res.text().then(function(text) {
        if (!text || !text.trim()) throw new Error('Réponse vide (HTTP ' + status + ')');
        try { return JSON.parse(text); } catch(ex) { throw new Error('HTTP ' + status + ' — ' + text.substring(0, 200)); }
      });
    })
    .then(function(data) {
      if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
      if (data && data.success) {
        alert('✅ Facture envoyée à ' + facture.client_email + ' avec le PDF en pièce jointe !');
      } else {
        var msg = (data && data.error) ? data.error : JSON.stringify(data);
        alert('⚠️ Erreur envoi : ' + msg);
      }
    })
    .catch(function(err) {
      if (btn) { btn.textContent = '✉️ Envoyer par mail'; btn.disabled = false; }
      alert('❌ Erreur réseau : ' + err.message);
    });
  };
  reader.readAsDataURL(pdfResult.blob);
  }); // fin _compressLogoForEmail
}

/**
 * Mail confirmation RDV — envoi via Netlify avec PDF infos mission en PJ
 * + génération automatique d'un lien de consentement ADEME
 */
function envoyerMailRDVConfirme(mission) {
  if (!mission) { alert('Mission introuvable.'); return; }
  if (!mission.email && !mission.client_email) {
    alert('Renseigne l\'email du client dans la mission avant d\'envoyer.');
    return;
  }

  var btn = document.querySelector('[onclick*="envoyerMailRDVConfirme"]');
  if (btn) { btn.textContent = '⏳ Envoi...'; btn.disabled = true; }

  var p       = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var societe = p.nom_societe || 'DELY DIAG';
  var prenom  = mission.prenom || mission.client_prenom || '';
  var adresse = mission.adresse || mission.bien_adresse || '';
  var date    = mission.date ? new Date(mission.date).toLocaleDateString('fr-FR') : '';
  var heure   = mission.heure || '';
  var diags   = (mission.diags || []).join(', ') || 'Diagnostics immobiliers';
  var to      = mission.email || mission.client_email || '';
  var subject = 'Confirmation de rendez-vous — ' + societe;

  // ── Génération token consentement ──
  var consentToken = _genererTokenConsentement();
  var consentUrl   = window.location.origin + '/consentement.html?token=' + consentToken;

  var html = '<div style="font-family:sans-serif;max-width:600px;margin:0 auto">'
    + '<div style="background:#1B4332;padding:24px 32px;border-radius:8px 8px 0 0">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">' + societe + '</h1>'
    + (p.telephone ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.telephone + '</p>' : '')
    + '</div>'
    + '<div style="background:#F9FAFB;padding:28px 32px;border:1px solid #E5E7EB;border-top:none">'
    + '<p style="font-size:15px;color:#111827">Bonjour ' + prenom + ',</p>'
    + '<p style="color:#374151">Votre rendez-vous de diagnostic immobilier est confirmé.</p>'
    + '<div style="background:#fff;border:2px solid #6EE7B7;border-radius:8px;padding:16px 20px;margin:20px 0">'
    + '<p style="margin:0 0 8px;font-size:13px;color:#6B7280">📅 Date et heure</p>'
    + '<p style="margin:0 0 12px;font-size:18px;font-weight:700;color:#1B4332">' + date + (heure ? ' à ' + heure : '') + '</p>'
    + '<p style="margin:0 0 4px;font-size:13px;color:#6B7280">📍 Bien</p>'
    + '<p style="margin:0 0 12px;font-size:14px;font-weight:600;color:#374151">' + adresse + '</p>'
    + '<p style="margin:0 0 4px;font-size:13px;color:#6B7280">🔬 Diagnostics prévus</p>'
    + '<p style="margin:0;font-size:14px;color:#374151">' + diags + '</p>'
    + '</div>'
    + '<p style="color:#374151">Veuillez trouver en pièce jointe la liste des documents et informations à préparer pour le bon déroulement de notre intervention.</p>'
    // Section consentement ADEME
    + '<div style="background:#EFF6FF;border:2px solid #BFDBFE;border-radius:10px;padding:18px 20px;margin:20px 0">'
    + '<p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#1E40AF">📝 Formulaire de consentement ADEME</p>'
    + '<p style="margin:0 0 12px;font-size:13px;color:#374151;line-height:1.6">Dans le cadre de la réglementation sur les audits énergétiques, nous vous demandons de bien vouloir remplir et signer le formulaire de consentement au traitement de vos données personnelles par l\'Ademe.</p>'
    + '<p style="margin:0 0 12px;font-size:12px;color:#6B7280">Ce formulaire est obligatoire. Il prend moins d\'une minute à compléter.</p>'
    + '<a href="' + consentUrl + '" style="display:inline-block;padding:12px 20px;background:#1E40AF;color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">✍️ Remplir le formulaire de consentement</a>'
    + '</div>'
    // Section paiement CB (si lien configuré dans le profil)
    + (p.lien_paiement
      ? '<div style="background:#F0FDF4;border:2px solid #86EFAC;border-radius:10px;padding:18px 20px;margin:20px 0">'
      + '<p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#166534">💳 Réglez votre prestation à l\'avance</p>'
      + '<p style="margin:0 0 12px;font-size:13px;color:#374151;line-height:1.6">Vous pouvez régler dès maintenant par carte bancaire, avant même la réception de votre facture. C\'est rapide et sécurisé.</p>'
      + '<a href="' + p.lien_paiement + '" style="display:inline-block;padding:12px 20px;background:#166534;color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">💳 Payer par carte bancaire</a>'
      + '</div>'
      : '')
    + '<p style="color:#374151;margin-top:24px">Cordialement,<br><strong>' + (p.nom_responsable || societe) + '</strong><br>'
    + (p.telephone ? p.telephone + '<br>' : '') + (p.email || '') + '</p>'
    + '</div>'
    + '<div style="padding:12px 32px;font-size:11px;color:#9ca3af;border:1px solid #E5E7EB;border-top:none;border-radius:0 0 8px 8px;background:#fff">'
    + societe + (p.siret ? ' — SIRET : ' + p.siret : '') + '</div></div>';

  // Pièce jointe : doc infos mission si disponible
  var attachments = [];
  try {
    var docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}');
    if (docs.doc_mission && docs.doc_mission.data) {
      attachments.push({ filename: docs.doc_mission.name || 'Infos_mission.pdf', content: docs.doc_mission.data.split(',')[1] });
    }
  } catch(e) {}

  // Vérifier taille de la PJ avant envoi
  var _attachSizeRDV = attachments.reduce(function(s, a) { return s + (a.content ? a.content.length : 0); }, 0);
  if (_attachSizeRDV > 4 * 1024 * 1024) {
    if (btn) { btn.textContent = '✅ RDV Confirmé'; btn.disabled = false; }
    alert('⚠️ Le "Doc mission" est trop volumineux (' + Math.round(_attachSizeRDV / 1024 / 1024) + ' Mo).\nRéduis le PDF à moins de 3 Mo dans Profil → Documents, puis réessaie.');
    return;
  }

  // ── Sauvegarder le token en Firestore (signatures/{token}) ──
  var uid      = localStorage.getItem('fb_uid')   || '';
  var fbToken  = localStorage.getItem('fb_token') || '';
  var nomDiag  = (p.nom_responsable || societe) + (p.nom_societe && p.nom_societe !== p.nom_responsable ? ' — ' + p.nom_societe : '');
  var FS_BASE  = 'https://firestore.googleapis.com/v1/projects/coup2pouce-by-delydiag/databases/(default)/documents';

  var fsBody = {
    fields: {
      type:          { stringValue: 'consentement' },
      uid:           { stringValue: uid },
      email_diag:    { stringValue: p.email || localStorage.getItem('fb_email') || '' },
      nom_diag:      { stringValue: nomDiag },
      email_client:  { stringValue: to },
      nom_client:    { stringValue: mission.nom  || mission.client_nom  || '' },
      prenom_client: { stringValue: prenom },
      tel_client:    { stringValue: mission.tel  || mission.client_tel  || '' },
      adresse_bien:  { stringValue: adresse },
      date_rdv:      { stringValue: mission.date || '' },
      actif:         { booleanValue: true },
      signe:         { booleanValue: false },
      created_at:    { stringValue: new Date().toISOString() }
    }
  };

  // ── A3 : chaîner Firestore + envoi mail (garantir le token avant envoi) ──
  fetch(FS_BASE + '/signatures/' + consentToken, {
    method:  'PATCH',
    headers: { 'Authorization': 'Bearer ' + fbToken, 'Content-Type': 'application/json' },
    body:    JSON.stringify(fsBody)
  })
  .then(function() {
    // Firestore OK : sauvegarder le token dans la mission locale
    // A7 : mission est une référence directe → missions[] est mis à jour
    // localStorage.setItem déclenche la sync Firestore via l'intercepteur storage.js
    mission.consentement_token = consentToken;
    if (typeof missions !== 'undefined') {
      localStorage.setItem('dd_missions', JSON.stringify(missions));
    }
  })
  .catch(function(e) {
    // Firestore KO : le mail est quand même envoyé (dégradé) mais le lien
    // consentement risque de ne pas fonctionner — tracé en console
    console.warn('[Consentement] Erreur sauvegarde Firestore :', e);
  })
  .then(function() {
    // Dans tous les cas, envoyer le mail après tentative Firestore
    if (btn) btn.textContent = '⏳ Envoi en cours...';
    return fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: to, subject: subject, html: html, attachments: attachments,
        fromName: societe, fromEmail: 'noreply@coup2pouce-pro.fr', replyTo: p.email || '',
        cc: p.email || localStorage.getItem('fb_email') || ''
      })
    });
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (btn) { btn.textContent = '✅ RDV Confirmé'; btn.disabled = false; }
    if (data && data.success) alert('✅ Mail de confirmation envoyé à ' + to + ' !\n📝 Formulaire de consentement ADEME inclus dans le mail.' + (attachments.length > 0 ? '\n📎 Document préalable joint.' : ''));
    else alert('⚠️ Erreur : ' + (data && data.error ? data.error : JSON.stringify(data)));
  })
  .catch(function(err) {
    if (btn) { btn.textContent = '✅ RDV Confirmé'; btn.disabled = false; }
    alert('❌ Erreur réseau : ' + err.message);
  });
}

/**
 * Génère un token unique pour le formulaire de consentement
 */
function _genererTokenConsentement() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var token = 'C'; // préfixe pour identifier les tokens de consentement
  for (var i = 0; i < 9; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

/**
 * Mail envoi rapport — A4 : migration ouvrirMail() → Netlify Function + Resend
 * PDF facture PAYÉE joint automatiquement + CC utilisateur
 */
function envoyerMailRapport(mission) {
  if (!mission) { alert('Mission introuvable.'); return; }

  var p       = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var societe = p.nom_societe || 'DELY DIAG';
  var prenom  = mission.prenom || mission.client_prenom || '';
  var adresse = mission.adresse || mission.bien_adresse || '';
  var to      = mission.email  || mission.client_email  || '';

  if (!to) {
    alert('Renseigne l\'email du client dans la mission avant d\'envoyer.');
    return;
  }

  var btn = document.querySelector('[onclick*="envoyerMailRapport"]');
  if (btn) { btn.textContent = '⏳ Préparation...'; btn.disabled = true; }

  // Trouver la facture PAYÉE liée à cette mission
  var facture = null;
  if (mission.facture_id !== undefined || mission.numero_facture) {
    var allFact = typeof getAllFactures === 'function' ? getAllFactures() : [];
    facture = allFact.find(function(f) {
      return f.statut === 'Payé' && (f.numero_facture === mission.numero_facture ||
        (f.client_nom||'').toLowerCase() === (mission.nom||mission.client_nom||'').toLowerCase());
    }) || null;
  }

  var subject = 'Vos rapports de diagnostic — ' + adresse;

  // Liste diagnostics HTML
  var diagsListHtml = (mission.diags || []).map(function(d) {
    return '<li style="padding:3px 0">' + d + '</li>';
  }).join('') || '<li style="padding:3px 0">Diagnostics immobiliers</li>';

  // Corps HTML email
  var html = '<div style="font-family:sans-serif;max-width:600px;margin:0 auto">'
    + '<div style="background:#1B4332;padding:24px 32px;border-radius:8px 8px 0 0">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">' + societe + '</h1>'
    + (p.telephone ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.telephone + '</p>' : '')
    + (p.email    ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.email    + '</p>' : '')
    + '</div>'
    + '<div style="background:#F9FAFB;padding:28px 32px;border:1px solid #E5E7EB;border-top:none">'
    + '<p style="font-size:15px;color:#111827">Bonjour ' + prenom + ',</p>'
    + '<p style="color:#374151">Votre prestation de diagnostic immobilier au <strong>' + adresse + '</strong> est à présent terminée.</p>'
    + '<p style="color:#374151">Vous trouverez ci-joint votre facture acquittée' + (facture ? ' (N° ' + (facture.numero_facture||'') + ')' : '') + '. Vos rapports de diagnostic vous seront transmis selon les modalités convenues.</p>'
    + '<h3 style="color:#2D6A4F;font-size:14px;margin:16px 0 8px">Diagnostics réalisés :</h3>'
    + '<ul style="margin:0;padding-left:20px;font-size:13px">' + diagsListHtml + '</ul>'
    + (facture
      ? '<div style="background:#F0FDF4;border:1.5px solid #6EE7B7;border-radius:8px;padding:14px 16px;margin:20px 0">'
        + '<p style="margin:0 0 4px;font-size:12px;color:#6B7280">Facture</p>'
        + '<p style="margin:0;font-size:16px;font-weight:700;color:#1B4332">N° ' + (facture.numero_facture||'') + ' — PAYÉE</p>'
        + (facture.date_paiement ? '<p style="margin:4px 0 0;font-size:12px;color:#065F46">Réglée le ' + new Date(facture.date_paiement).toLocaleDateString('fr-FR') + (facture.mode_paiement ? ' — ' + facture.mode_paiement : '') + '</p>' : '')
        + '</div>'
      : '')
    + '<p style="color:#374151;margin-top:24px">Nous restons disponibles pour toute question.<br><br>Cordialement,<br><strong>' + (p.nom_responsable || societe) + '</strong>'
    + (p.telephone ? '<br>' + p.telephone : '')
    + (p.email ? '<br>' + p.email : '') + '</p>'
    + '</div>'
    + '<div style="padding:12px 32px;font-size:11px;color:#9ca3af;border:1px solid #E5E7EB;border-top:none;border-radius:0 0 8px 8px;background:#fff">'
    + societe + (p.adresse ? ' — ' + p.adresse : '') + (p.siret ? ' — SIRET : ' + p.siret : '')
    + '</div>'
    + '</div>';

  // Générer PDF de la facture PAYÉE via jsPDF (si disponible)
  _compressLogoForEmail(p.logo, function(compressedLogo) {
    var pdfResult = null;
    if (facture && typeof genererPDFFacture === 'function') {
      pdfResult = genererPDFFacture(facture, true, compressedLogo ? { compressedLogo: compressedLogo } : { skipLogo: true });
    }

    function _doSendRapport(attachments) {
      if (btn) btn.textContent = '⏳ Envoi en cours...';
      fetch('/.netlify/functions/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: to, subject: subject, html: html, attachments: attachments,
          fromName: societe, fromEmail: 'noreply@coup2pouce-pro.fr',
          replyTo: p.email || '', cc: p.email || localStorage.getItem('fb_email') || ''
        })
      })
      .then(function(res) {
        var status = res.status;
        return res.text().then(function(t) { return { status: status, text: t }; });
      })
      .then(function(r) {
        if (btn) { btn.textContent = '📧 Envoyer rapport'; btn.disabled = false; }
        var data;
        try { data = JSON.parse(r.text); } catch(e) { throw new Error('HTTP ' + r.status + ' — ' + r.text.substring(0, 200)); }
        if (data && data.success) {
          alert('✅ Mail envoyé à ' + to + (attachments.length > 0 ? ' avec la facture en pièce jointe.' : '.'));
        } else {
          alert('⚠️ Erreur envoi : ' + (data && data.error ? data.error : JSON.stringify(data)));
        }
      })
      .catch(function(err) {
        if (btn) { btn.textContent = '📧 Envoyer rapport'; btn.disabled = false; }
        alert('❌ Erreur réseau : ' + err.message);
      });
    }

    if (pdfResult && pdfResult.blob) {
      var reader = new FileReader();
      reader.onload = function(e) {
        var b64 = e.target.result.split(',')[1];
        _doSendRapport([{ filename: 'Facture_' + (facture.numero_facture || '') + '.pdf', content: b64 }]);
      };
      reader.readAsDataURL(pdfResult.blob);
    } else {
      _doSendRapport([]);
    }
  });
}

/**
 * Relance client pour paiement d'une facture en attente — avec PDF en pièce jointe
 */
function envoyerRelanceFacture(facture) {
  if (!facture) { alert('Facture introuvable.'); return; }
  if (!facture.client_email) {
    alert('Renseigne d\'abord l\'email du client dans la facture.');
    return;
  }

  var btn = document.querySelector('[onclick*="envoyerRelanceFacture"]');
  if (btn) { btn.textContent = '⏳ Préparation...'; btn.disabled = true; }

  var p       = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  var societe = p.nom_societe || 'DELY DIAG';
  var prenom  = facture.client_prenom || '';
  var to      = facture.client_email  || '';
  var ht      = parseFloat(facture.prix_final && facture.prix_final > 0 ? facture.prix_final : (facture.total_ht || 0));
  var montant = ht.toFixed(2) + ' € HT';

  var subject = 'Relance — Facture N°' + (facture.numero_facture || '') + ' — ' + societe;

  var html = '<div style="font-family:sans-serif;max-width:600px;margin:0 auto">'
    + '<div style="background:#1B4332;padding:24px 32px;border-radius:8px 8px 0 0">'
    + '<h1 style="color:#fff;margin:0;font-size:20px">' + societe + '</h1>'
    + (p.telephone ? '<p style="color:#A7F3D0;margin:4px 0;font-size:13px">' + p.telephone + '</p>' : '')
    + '</div>'
    + '<div style="background:#F9FAFB;padding:28px 32px;border:1px solid #E5E7EB;border-top:none">'
    + '<p style="font-size:15px;color:#111827">Bonjour ' + prenom + ',</p>'
    + '<p style="color:#374151">Sauf erreur de notre part, nous n\'avons pas encore reçu le règlement correspondant à la facture ci-jointe.</p>'
    + '<div style="background:#FEF3C7;border:2px solid #F59E0B;border-radius:8px;padding:16px 20px;margin:20px 0">'
    + '<p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#92400E">📄 Facture N° ' + (facture.numero_facture || '') + '</p>'
    + '<p style="margin:0 0 6px;font-size:16px;font-weight:800;color:#92400E">💶 ' + montant + '</p>'
    + (facture.date_facture ? '<p style="margin:0;font-size:12px;color:#B45309">Date : ' + new Date(facture.date_facture).toLocaleDateString('fr-FR') + '</p>' : '')
    + '</div>'
    + (p.rib_iban ? '<p style="color:#374151;font-size:13px">🏦 <strong>Virement bancaire :</strong><br/>IBAN : ' + p.rib_iban + (p.rib_bic ? ' &mdash; BIC : ' + p.rib_bic : '') + '</p>' : '')
    + (p.lien_paiement ? '<p style="color:#374151;font-size:13px">💳 <strong>Paiement en ligne :</strong> <a href="' + p.lien_paiement + '">' + p.lien_paiement + '</a></p>' : '')
    + '<p style="color:#6B7280;font-size:13px;margin-top:20px">N\'hésitez pas à nous contacter si vous avez la moindre question.</p>'
    + '<p style="color:#374151;margin-top:20px">Cordialement,<br/><strong>' + (p.nom_responsable || societe) + '</strong><br/>'
    + (p.telephone || '') + '<br/>' + (p.email || '') + '</p>'
    + '</div></div>';

  // Compresser logo puis générer PDF facture
  _compressLogoForEmail(p.logo, function(compressedLogo) {
  var pdfResult = typeof genererPDFFacture === 'function' ? genererPDFFacture(facture, true, compressedLogo ? { compressedLogo: compressedLogo } : { skipLogo: true }) : null;
  if (!pdfResult || !pdfResult.blob) {
    if (btn) { btn.textContent = '🔔 Relancer le client'; btn.disabled = false; }
    alert('Erreur lors de la génération du PDF.');
    return;
  }

  var reader = new FileReader();
  reader.onload = function(e) {
    var base64 = e.target.result.split(',')[1];
    var attachments = [{ filename: 'Facture_' + (facture.numero_facture || '') + '.pdf', content: base64 }];

    fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: to, subject: subject, html: html, attachments: attachments,
        fromName: societe, fromEmail: 'noreply@coup2pouce-pro.fr',
        replyTo: p.email || '', cc: p.email || localStorage.getItem('fb_email') || ''
      })
    })
    .then(function(res) { return res.text().then(function(t) { return { status: res.status, text: t }; }); })
    .then(function(r) {
      if (btn) { btn.textContent = '🔔 Relancer le client'; btn.disabled = false; }
      var data;
      try { data = JSON.parse(r.text); } catch(e) { throw new Error('HTTP ' + r.status + ' — ' + r.text.substring(0, 200)); }
      if (data && data.success) alert('✅ Relance envoyée à ' + to + ' avec la facture en pièce jointe !');
      else alert('⚠️ Erreur : ' + (data && data.error ? data.error : r.text));
    })
    .catch(function(err) {
      if (btn) { btn.textContent = '🔔 Relancer le client'; btn.disabled = false; }
      alert('❌ Erreur réseau : ' + err.message);
    });
  };
  reader.readAsDataURL(pdfResult.blob);
  }); // fin _compressLogoForEmail
}

// Utilitaire : date d'expiration devis (30 jours)
function getDevisExpiry(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  d.setDate(d.getDate() + 30);
  return d.toLocaleDateString('fr-FR');
}
