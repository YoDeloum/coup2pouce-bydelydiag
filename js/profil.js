// ─────────────────────────────────────────────
// PROFIL.JS — Profil société / licencié v2
// ─────────────────────────────────────────────

function openProfil() {
  document.getElementById('profil-screen').classList.add('open');
  renderProfilScreen();
}

function closeProfil() {
  document.getElementById('profil-screen').classList.remove('open');
}

function renderProfilScreen() {
  var p    = getCompanyProfile();
  var body = document.getElementById('profil-body');

  body.innerHTML = `
  <div style="max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:12px">

    <!-- Identité -->
    <div class="profil-section">
      <div class="profil-section-title">🏢 Société</div>
      <div class="profil-field">
        <label class="profil-label">Nom de la société</label>
        <input class="profil-input" id="p-nom_societe" type="text" value="${p.nom_societe||''}" placeholder="DELY DIAG SARL"/>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">Nom du responsable</label>
          <input class="profil-input" id="p-nom_responsable" type="text" value="${p.nom_responsable||''}" placeholder="Jean Dupont"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">Forme juridique</label>
          <select class="profil-select" id="p-forme_juridique">
            ${['Auto-entrepreneur','SARL','SAS','SASU','EI','EIRL','SA'].map(f =>
              `<option ${p.forme_juridique===f?'selected':''}>${f}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:10px">
        <div class="profil-field" style="margin:0;min-width:0">
          <label class="profil-label">Logo de la société</label>
          <div style="background:#F9FAFB;border:1.5px dashed #D1D5DB;border-radius:10px;padding:10px;display:flex;flex-direction:column;align-items:center;gap:6px;min-height:90px;justify-content:center;overflow:hidden">
            <img id="profil-logo-preview" class="profil-logo-preview" src="${p.logo||''}" style="${p.logo?'display:block;max-width:100%;max-height:50px;object-fit:contain':'display:none'}"/>
            <input type="file" accept="image/*" onchange="loadProfilLogo(this)" style="font-size:10px;width:100%;max-width:100%;box-sizing:border-box"/>
            ${p.logo ? '<button onclick="removeLogo()" style="padding:4px 8px;border-radius:6px;border:1px solid #EF4444;background:#fff;color:#EF4444;font-size:10px;font-weight:600;cursor:pointer;font-family:inherit">🗑️ Suppr.</button>' : ''}
          </div>
        </div>
        <div class="profil-field" style="margin:0;min-width:0">
          <label class="profil-label">👤 Photo profil</label>
          <div style="background:#F9FAFB;border:1.5px dashed #D1D5DB;border-radius:10px;padding:10px;display:flex;flex-direction:column;align-items:center;gap:6px;min-height:90px;justify-content:center;overflow:hidden">
            ${p.avatar_photo ? '<img src="'+p.avatar_photo+'" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #2D6A4F"/>' : '<p style="font-size:10px;color:#9ca3af;margin:0;text-align:center">En haut à droite</p>'}
            <input type="file" accept="image/*" onchange="loadProfilAvatar(this)" style="font-size:10px;width:100%;max-width:100%;box-sizing:border-box"/>
            ${p.avatar_photo ? '<button onclick="removeProfilAvatar()" style="padding:4px 8px;border-radius:6px;border:1px solid #EF4444;background:#fff;color:#EF4444;font-size:10px;font-weight:600;cursor:pointer;font-family:inherit">🗑️ Suppr.</button>' : ''}
          </div>
        </div>
      </div>
    </div>

    <!-- Coordonnées -->
    <div class="profil-section">
      <div class="profil-section-title">📍 Coordonnées</div>
      <div class="profil-field">
        <label class="profil-label">Adresse</label>
        <input class="profil-input" id="p-adresse" type="text" value="${p.adresse||''}" placeholder="12 rue des Acacias"/>
      </div>
      <div style="display:grid;grid-template-columns:110px 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">Code postal</label>
          <input class="profil-input" id="p-code_postal" type="text" value="${p.code_postal||''}" placeholder="75001"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">Ville</label>
          <input class="profil-input" id="p-ville" type="text" value="${p.ville||''}" placeholder="Paris"/>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">Téléphone</label>
          <input class="profil-input" id="p-telephone" type="tel" value="${p.telephone||''}" placeholder="06 00 00 00 00"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">Email</label>
          <input class="profil-input" id="p-email" type="email" value="${p.email||''}" placeholder="contact@delydiag.fr"/>
        </div>
      </div>
      <div class="profil-field">
        <label class="profil-label">Site web</label>
        <input class="profil-input" id="p-site_web" type="url" value="${p.site_web||''}" placeholder="https://delydiag.fr"/>
      </div>
    </div>

    <!-- Juridique -->
    <div class="profil-section">
      <div class="profil-section-title">⚖️ Juridique & Certification</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">SIRET</label>
          <input class="profil-input" id="p-siret" type="text" value="${p.siret||''}" placeholder="12345678900012"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">N° TVA intracommunautaire</label>
          <input class="profil-input" id="p-tva_intrac" type="text" value="${p.tva_intrac||''}" placeholder="FR12345678900"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">N° assurance RC Pro</label>
          <input class="profil-input" id="p-num_assurance" type="text" value="${p.num_assurance||''}" placeholder="Numéro de police"/>
        </div>
        <div class="profil-field">
          <label class="profil-label">Organisme certificateur</label>
          <input class="profil-input" id="p-organisme_certif" type="text" value="${p.organisme_certif||''}" placeholder="Certicer, Qualibat..."/>
        </div>
      </div>
      <div class="profil-field">
        <label class="profil-label">Numéro de certification</label>
        <input class="profil-input" id="p-num_certif" type="text" value="${p.num_certif||''}" placeholder="DPE-XXXX-XXXX"/>
      </div>
    </div>

    <!-- Facturation -->
    <div class="profil-section">
      <div class="profil-section-title">💶 Facturation</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">Statut fiscal</label>
          <select class="profil-select" id="p-statut_fiscal">
            <option ${p.statut_fiscal==='HT'?'selected':''} value="HT">Hors Taxe (HT)</option>
            <option ${p.statut_fiscal==='TTC'?'selected':''} value="TTC">Toutes Taxes (TTC)</option>
          </select>
        </div>
        <div class="profil-field">
          <label class="profil-label">Taux TVA (%)</label>
          <input class="profil-input" id="p-taux_tva" type="number" value="${p.taux_tva||20}" min="0" max="100" step="0.1"/>
        </div>
      </div>
      <div class="profil-field">
        <label class="profil-label">Conditions de paiement</label>
        <input class="profil-input" id="p-conditions_paiement" type="text" value="${p.conditions_paiement||''}" placeholder="Paiement à réception de facture"/>
      </div>
      <div class="profil-field">
        <label class="profil-label">💳 Lien de paiement en ligne</label>
        <input class="profil-input" id="p-lien_paiement" type="url" value="${p.lien_paiement||''}" placeholder="https://buy.stripe.com/..."/>
        <p style="font-size:11px;color:#9ca3af;margin:4px 0 0">Stripe, SumUp, PayPal ou Revolut — apparaîtra dans les devis et factures.</p>
      </div>
      <div class="profil-field">
        <label class="profil-label">🔬 Mon espace amiante (lien externe)</label>
        <input class="profil-input" id="p-url_espace_amiante" type="url" value="${p.url_espace_amiante||''}" placeholder="https://portail.eurofins.fr/..."/>
        <p style="font-size:11px;color:#9ca3af;margin:4px 0 0">Eurofins ou autre labo — accessible depuis le bouton "Outils terrain" dans les missions.</p>
      </div>
      <div class="profil-field">
        <label class="profil-label">📋 Mon espace ERP (lien externe)</label>
        <input class="profil-input" id="p-url_erp" type="url" value="${p.url_erp||''}" placeholder="https://erp-monportail.fr/..."/>
        <p style="font-size:11px;color:#9ca3af;margin:4px 0 0">Plateforme de gestion des ERP — accessible depuis le bouton "Outils terrain" dans les missions.</p>
      </div>
      <div class="profil-field">
        <label class="profil-label">🎨 Modèle de PDF (devis &amp; facture)</label>
        <input type="hidden" id="p-pdf_template" value="${p.pdf_template||'standard'}"/>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:6px" id="tpl-cards">
          ${[
            {k:'standard',   label:'Standard',   bg:'#2D6A4F', fg:'#fff',     sub:'#C8E6D2', desc:'Bandeau vert'},
            {k:'epure',      label:'Épuré',       bg:'#fff',    fg:'#1B4332',  sub:'#6B7280', desc:'Fond blanc minimaliste', border:'#E2E5F0'},
            {k:'marine',     label:'Marine',      bg:'#1E3A8A', fg:'#fff',     sub:'#BBD2FF', desc:'Bandeau bleu marine'},
            {k:'ardoise',    label:'Ardoise',     bg:'#1E293B', fg:'#fff',     sub:'#BEC6D4', desc:'Bandeau ardoise'},
            {k:'terracotta', label:'Terracotta',  bg:'#993A1E', fg:'#fff',     sub:'#FFC8B4', desc:'Bandeau terracotta'},
            {k:'premium',    label:'Premium',     bg:'#0F0F0F', fg:'#D4AF37',  sub:'#B4A064', desc:'Noir & or'},
            {k:'bordeaux',   label:'Bordeaux',    bg:'#78141E', fg:'#fff',     sub:'#FFBEBE', desc:'Bandeau bordeaux'}
          ].map(function(t) {
            var sel = (p.pdf_template||'standard') === t.k;
            return '<div onclick="selectPdfTemplate(this,\''+t.k+'\')" style="cursor:pointer;border-radius:10px;overflow:hidden;border:2.5px solid '+(sel?'#1B4332':'#E2E5F0')+';box-shadow:'+(sel?'0 0 0 3px rgba(27,67,50,.18)':'none')+';transition:border .15s">'
              + '<div style="background:'+(t.bg)+';padding:8px 10px;border-bottom:1px solid rgba(0,0,0,.08)">'
              + '<div style="font-size:9px;font-weight:800;color:'+(t.fg)+';letter-spacing:.5px">'+(t.label.toUpperCase())+'</div>'
              + '<div style="font-size:7px;color:'+(t.sub)+';margin-top:1px">DELY DIAG • SIRET 000 000</div>'
              + '<div style="display:flex;justify-content:flex-end;margin-top:-10px">'
              + '<div style="text-align:right"><div style="font-size:8px;font-weight:800;color:'+(t.fg)+'">DEVIS</div>'
              + '<div style="font-size:6px;color:'+(t.sub)+'">N° 2025-001</div></div></div></div>'
              + '<div style="background:#FAFAFA;padding:5px 10px">'
              + '<div style="font-size:10px;font-weight:700;color:#1B4332">'+(t.label)+'</div>'
              + '<div style="font-size:9px;color:#6B7280">'+(t.desc)+'</div></div>'
              + (sel ? '<div style="background:#1B4332;text-align:center;padding:3px;font-size:9px;color:#fff;font-weight:700">✓ Sélectionné</div>' : '')
              + '</div>';
          }).join('')}
        </div>
        <p style="font-size:11px;color:#9ca3af;margin:8px 0 0">Appliqué à tous les PDF générés. Cliquez pour changer de modèle.</p>
      </div>
      <div class="profil-field">
        <label class="profil-label">Mentions légales</label>
        <textarea class="profil-textarea" id="p-mentions_legales" placeholder="Mentions légales...">${p.mentions_legales||''}</textarea>
      </div>
    </div>

    <!-- Coordonnées bancaires -->
    <div class="profil-section">
      <div class="profil-section-title">🏦 Coordonnées bancaires (optionnel)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="profil-field">
          <label class="profil-label">Banque</label>
          <input class="profil-input" id="p-rib_banque" type="text" value="${p.rib_banque||''}" placeholder="Crédit Agricole, BNP..."/>
        </div>
        <div class="profil-field">
          <label class="profil-label">BIC</label>
          <input class="profil-input" id="p-rib_bic" type="text" value="${p.rib_bic||''}" placeholder="AGRIFRPP"/>
        </div>
      </div>
      <div class="profil-field">
        <label class="profil-label">IBAN</label>
        <input class="profil-input" id="p-rib_iban" type="text" value="${p.rib_iban||''}" placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX"/>
      </div>
    </div>

    <!-- Documents réglementaires — grille 2×2 -->
    <div class="profil-section">
      <div class="profil-section-title">📄 Documents réglementaires</div>
      <p style="font-size:12px;color:#6B7280;margin-bottom:10px">Uploadez tes PDF une fois — disponibles depuis chaque devis. Le doc mission est joint automatiquement aux mails de RDV.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        ${(function() {
          var storedDocs = (function() { try { return JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}'); } catch(e) { return {}; } })();
          var docs = [
            {id:'consentement', label:'Consentement', fn:'uploadDocReglementaire(this,\'consentement\')', del:'supprimerDocReglementaire(\'consentement\')'},
            {id:'cgv',          label:'CGV',           fn:'uploadDocReglementaire(this,\'cgv\')',          del:'supprimerDocReglementaire(\'cgv\')'},
            {id:'cgi',          label:'CGI',           fn:'uploadDocReglementaire(this,\'cgi\')',          del:'supprimerDocReglementaire(\'cgi\')'},
            {id:'doc_mission',  label:'Doc mission',   fn:'uploadDocMission(this)',                        del:'supprimerDocMission()'}
          ];
          return docs.map(function(doc) {
            var stored = storedDocs[doc.id];
            return '<div style="background:'+(stored?'#F0FDF4':'#FAFAFA')+';border:1.5px solid '+(stored?'#BBF7D0':'#E2E5F0')+';border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px">'
              + '<div style="font-size:12px;font-weight:700;color:#1B4332">'+(stored ? '✅ ' : '📎 ')+doc.label+'</div>'
              + (stored ? '<div style="font-size:10px;color:#065F46;word-break:break-all;line-height:1.3">'+stored.name+'</div>' : '')
              + '<label style="display:block;padding:6px 8px;border-radius:7px;border:1.5px dashed #BBF7D0;background:#fff;font-size:11px;color:#2D6A4F;font-weight:600;cursor:pointer;text-align:center">'
              + (stored ? '🔄 Remplacer' : '⬆️ Choisir')
              + '<input type="file" accept=".pdf,application/pdf" style="display:none" onchange="'+doc.fn+'" />'
              + '</label>'
              + (stored ? '<button onclick="'+doc.del+'" style="padding:5px;border-radius:7px;border:1.5px solid #FCA5A5;background:#FFF;color:#EF4444;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">🗑️ Supprimer</button>' : '')
              + '</div>';
          }).join('');
        })()}
      </div>
      <p style="font-size:11px;color:#9ca3af;margin-top:8px">⚠️ PDF stockés localement dans le navigateur. Taille max : 2 Mo par fichier.</p>
    </div>

    <!-- Email de connexion -->
    <div class="profil-section" style="border-left:4px solid #6366F1">
      <div class="profil-section-title" style="color:#3730A3">🔐 Email de connexion</div>
      <p style="font-size:12px;color:#4338CA;margin-bottom:10px">Email actuel : <strong>${localStorage.getItem('fb_email') || '—'}</strong></p>
      <div style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:start">
        <input id="profil-new-email" type="email" placeholder="Nouvel email de connexion"
          style="padding:10px 12px;border-radius:10px;border:1.5px solid #A5B4FC;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;width:100%"/>
        <button onclick="changerEmailConnexion()" style="padding:10px 14px;border-radius:10px;border:none;background:#6366F1;color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap">Changer</button>
      </div>
      <div id="profil-email-msg" style="display:none;margin-top:8px;font-size:12px;text-align:center;font-weight:600;padding:8px;border-radius:8px"></div>
    </div>

    <!-- Sauvegarde -->
    <div class="profil-section" style="border-left:4px solid #FCD34D">
      <div class="profil-section-title" style="color:#92400E">💾 Sauvegarde des données</div>
      <p style="font-size:12px;color:#78350F;margin-bottom:10px">Exporte toutes tes données (profil, devis, missions, factures, tarifs) dans un fichier JSON. Conserve ce fichier précieusement.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button onclick="exporterDonnees()" style="padding:10px;border-radius:10px;border:none;background:#059669;color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">⬇️ Exporter</button>
        <label style="display:block;padding:10px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;text-align:center;box-sizing:border-box">
          ⬆️ Importer
          <input type="file" accept=".json,application/json" style="display:none" onchange="importerDonnees(event)"/>
        </label>
      </div>
      <p style="font-size:10px;color:#9ca3af;text-align:center;margin-top:6px">L'import remplace toutes les données après confirmation.</p>
    </div>

    <!-- Agent commercial -->
    <div class="profil-section" style="border-left:4px solid #6366F1">
      <div class="profil-section-title" style="color:#3730A3">🤝 Agent commercial</div>
      <p style="font-size:12px;color:#4338CA;margin-bottom:10px">Génère un fichier de profil à partager avec ton agent — sans accès à ton compte.</p>
      <button onclick="exporterProfilAgent()" style="width:100%;padding:11px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366F1,#4F46E5);color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">
        📤 Exporter mon profil pour l'agent
      </button>
      <p style="font-size:10px;color:#6366F1;text-align:center;margin-top:6px">Fichier .c2p — profil, tarifs, logo, RIB et mentions légales</p>
    </div>

    <!-- Espace prescripteurs -->
    <div class="profil-section" style="border-left:4px solid #E8650A">
      <div class="profil-section-title" style="color:#C2410C">🏢 Espace prescripteurs</div>
      <p style="font-size:12px;color:#6B7280;margin:0 0 10px">Gérez vos agences et notaires partenaires. Chacun reçoit un lien unique pour réserver un créneau.</p>
      <button onclick="ouvrirGestionPrescripteurs()" style="width:100%;padding:11px;border-radius:10px;border:2px solid #E8650A;background:#fff;color:#E8650A;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">⚙️ Gérer les prescripteurs</button>
    </div>

    <!-- Lien demande de devis -->
    <div class="profil-section" style="border-left:4px solid #059669">
      <div class="profil-section-title" style="color:#065F46">🔗 Lien demande de devis</div>
      <p style="font-size:12px;color:#6B7280;margin:0 0 10px">Génère ton lien personnel à coller sur ta page web pour les demandes de devis en ligne.</p>
      <div id="profil-devis-link-wrap">
        ${(function() {
          var existingCode = localStorage.getItem('dd_devis_link_code') || '';
          if (existingCode) {
            var lien = window.location.origin + '/devis-demande.html?code=' + existingCode;
            return '<div style="background:#fff;border:1.5px solid #6EE7B7;border-radius:10px;padding:12px 14px;margin-bottom:10px;word-break:break-all">'
              + '<div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.7px;margin-bottom:4px">Ton lien personnel</div>'
              + '<div style="font-size:12px;color:#065F46;font-weight:600;line-height:1.5">' + lien + '</div>'
              + '</div>'
              + '<div style="display:flex;gap:8px">'
              + '<button onclick="_copierLienDevis(\'' + lien.replace(/'/g, "\\'") + '\')" style="flex:1;padding:10px;border-radius:8px;border:1.5px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">📋 Copier le lien</button>'
              + '<button onclick="genererLienDevis()" style="padding:10px 12px;border-radius:8px;border:1.5px solid #E2E5F0;background:#fff;color:#6B7280;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit" title="Générer un nouveau code">🔄</button>'
              + '</div>';
          } else {
            return '<button onclick="genererLienDevis()" style="width:100%;padding:11px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">🔗 Générer mon lien de devis</button>';
          }
        })()}
      </div>
    </div>

    <button class="profil-save-btn" onclick="saveProfilForm()">💾 Enregistrer le profil</button>
    <div id="profil-success" style="display:none;text-align:center;padding:12px;background:#D1FAE5;border-radius:10px;color:#065F46;font-weight:700;margin-bottom:4px">✅ Profil sauvegardé !</div>
    <button onclick="forcerSyncCloud(this)" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid #0891B2;background:#fff;color:#0891B2;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-top:4px">☁️ Forcer la synchronisation vers le cloud</button>

    <div style="margin-top:20px;padding:16px;background:#FFF7ED;border:1.5px solid #FED7AA;border-radius:12px">
      <div style="font-size:13px;font-weight:700;color:#C2410C;margin-bottom:8px">🔒 Sécurité du compte</div>
      <div style="font-size:12px;color:#6B7280;margin-bottom:10px">
        Un email de réinitialisation sera envoyé à : <strong>${localStorage.getItem('fb_email')||'votre adresse email'}</strong>
      </div>
      <button onclick="envoyerResetMotDePasse()" style="width:100%;padding:11px;border-radius:10px;border:1.5px solid #F97316;background:#fff;color:#C2410C;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">🔑 Réinitialiser mon mot de passe</button>
      <div id="reset-mdp-msg" style="display:none;margin-top:8px;text-align:center;font-size:12px;font-weight:600;padding:8px;border-radius:8px"></div>
    </div>

  </div>`;
}

function selectPdfTemplate(card, key) {
  // Met à jour la valeur cachée
  document.getElementById('p-pdf_template').value = key;
  // Remet tous les styles à zéro
  var cards = document.querySelectorAll('#tpl-cards > div');
  cards.forEach(function(c) {
    c.style.border = '2.5px solid #E2E5F0';
    c.style.boxShadow = 'none';
    // Retire la barre "Sélectionné" si elle existe
    var bar = c.querySelector('[data-sel-bar]');
    if (bar) bar.remove();
  });
  // Active la carte choisie
  card.style.border = '2.5px solid #1B4332';
  card.style.boxShadow = '0 0 0 3px rgba(27,67,50,.18)';
  var bar = document.createElement('div');
  bar.setAttribute('data-sel-bar', '1');
  bar.style.cssText = 'background:#1B4332;text-align:center;padding:3px;font-size:9px;color:#fff;font-weight:700';
  bar.textContent = '✓ Sélectionné';
  card.appendChild(bar);
}

function saveProfilForm() {
  var fields = ['nom_societe','nom_responsable','forme_juridique','adresse','code_postal','ville',
                'telephone','email','site_web','siret','tva_intrac','num_assurance','organisme_certif',
                'num_certif','statut_fiscal','taux_tva','conditions_paiement','lien_paiement',
                'url_espace_amiante','url_erp',
                'pdf_template','mentions_legales','rib_banque','rib_iban','rib_bic'];
  var existing = getCompanyProfile();
  fields.forEach(function(f) {
    var el = document.getElementById('p-' + f);
    if (el) existing[f] = el.value;
  });
  saveCompanyProfile(existing);
  var ok = document.getElementById('profil-success');
  if (ok) { ok.style.display = 'block'; setTimeout(function() { ok.style.display = 'none'; }, 2500); }
}

function uploadDocReglementaire(input, docId) {
  if (!input.files || !input.files[0]) return;
  var file = input.files[0];
  if (file.size > 3 * 1024 * 1024) {
    alert('Ce fichier depasse 3 Mo. Reduis la taille du PDF avant de l importer.');
    return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}');
      docs[docId] = { name: file.name, data: e.target.result };
      localStorage.setItem('dd_docs_reglementaires', JSON.stringify(docs));
    } catch(err) {
      alert('Impossible de stocker le fichier. Essaie avec un PDF plus leger (moins de 2 Mo).');
      return;
    }
    if (typeof renderProfilScreen === 'function') renderProfilScreen();
    else if (typeof openProfil === 'function') openProfil();
  };
  reader.readAsDataURL(file);
}

function supprimerDocReglementaire(docId) {
  if (!confirm('Supprimer ce document de l application ?')) return;
  var docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}');
  delete docs[docId];
  localStorage.setItem('dd_docs_reglementaires', JSON.stringify(docs));
  if (typeof renderProfilScreen === 'function') renderProfilScreen();
  else if (typeof openProfil === 'function') openProfil();
}

function loadProfilLogo(input) {
  if (!input.files || !input.files[0]) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    // Lire les dimensions réelles avant de sauvegarder
    var imgEl = new Image();
    imgEl.onload = function() {
      var p = getCompanyProfile();
      p.logo   = e.target.result;
      p.logo_w = imgEl.naturalWidth;
      p.logo_h = imgEl.naturalHeight;
      saveCompanyProfile(p);
      var preview = document.getElementById('profil-logo-preview');
      if (preview) { preview.src = e.target.result; preview.style.display = 'block'; }
    };
    imgEl.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
}

function loadProfilAvatar(input) {
  if (!input.files || !input.files[0]) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    var p = getCompanyProfile();
    p.avatar_photo = e.target.result;
    saveCompanyProfile(p);
    if (typeof updateAvatarDisplay === 'function') updateAvatarDisplay();
    renderProfilScreen();
  };
  reader.readAsDataURL(input.files[0]);
}

function removeProfilAvatar() {
  var p = getCompanyProfile();
  delete p.avatar_photo;
  saveCompanyProfile(p);
  if (typeof updateAvatarDisplay === 'function') updateAvatarDisplay();
  renderProfilScreen();
}

function uploadDocMission(input) {
  if (!input.files || !input.files[0]) return;
  var file = input.files[0];
  if (file.size > 3 * 1024 * 1024) {
    alert('Ce fichier dépasse 3 Mo. Réduis la taille du PDF avant de l\'importer.');
    return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}');
      docs['doc_mission'] = { name: file.name, data: e.target.result };
      localStorage.setItem('dd_docs_reglementaires', JSON.stringify(docs));
    } catch(err) {
      alert('Impossible de stocker le fichier. Essaie avec un PDF plus léger (moins de 2 Mo).');
      return;
    }
    renderProfilScreen();
  };
  reader.readAsDataURL(file);
}

function supprimerDocMission() {
  if (!confirm('Supprimer ce document ?')) return;
  var docs = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}');
  delete docs['doc_mission'];
  localStorage.setItem('dd_docs_reglementaires', JSON.stringify(docs));
  renderProfilScreen();
}

function removeLogo() {
  var p = getCompanyProfile();
  p.logo = '';
  saveCompanyProfile(p);
  renderProfilScreen();
}

// ─────────────────────────────────────────────
// EXPORT / IMPORT JSON — Sauvegarde complète
// ─────────────────────────────────────────────

function exporterDonnees() {
  var cles = [
    'dd_company_profile',
    'dd_tarifs',
    'dd_devis_list',
    'dd_missions',
    'dd_factures_list',
    'dd_docs_reglementaires',
    'dd_avatar',
    'dd_avatar_color',
    'dd_prenom',
    'dd_avis_lien',
    'dd_avis_msg',
    'certif_planning',
    'dd_dark'
  ];
  var backup = {
    version: '1.0',
    date: new Date().toISOString(),
    application: 'Coup 2 Pouce — DELY DIAG',
    donnees: {}
  };
  cles.forEach(function(cle) {
    var val = localStorage.getItem(cle);
    if (val !== null) {
      try { backup.donnees[cle] = JSON.parse(val); }
      catch(e) { backup.donnees[cle] = val; }
    }
  });
  var json   = JSON.stringify(backup, null, 2);
  var blob   = new Blob([json], { type: 'application/json' });
  var url    = URL.createObjectURL(blob);
  var today  = new Date().toISOString().split('T')[0];
  var a      = document.createElement('a');
  a.href     = url;
  a.download = 'coup2pouce-backup-' + today + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importerDonnees(event) {
  var file = event.target.files && event.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var backup = JSON.parse(e.target.result);
      // Validation minimale
      if (!backup || !backup.donnees || typeof backup.donnees !== 'object') {
        alert('Fichier invalide. Ce fichier ne semble pas etre un fichier de sauvegarde Coup 2 Pouce.');
        return;
      }
      var msg = 'Restaurer les données depuis ce fichier ? Les données actuelles seront remplacées.';
      var confirm1 = confirm(msg);
      if (!confirm1) return;
      var keys = Object.keys(backup.donnees);
      keys.forEach(function(k) {
        if (backup.donnees[k] !== null && backup.donnees[k] !== undefined) {
          localStorage.setItem(k, backup.donnees[k]);
        }
      });
      alert('Données restaurées avec succès ! L\'application va se recharger.');
      window.location.reload();
    } catch(err) {
      alert('Erreur lors de la lecture du fichier.');
    }
  };
  reader.readAsText(file);
}

// ─── Changement email de connexion ───
function changerEmailConnexion() {
  var newEmail = (document.getElementById('profil-new-email')?.value || '').trim();
  var msgEl    = document.getElementById('profil-email-msg');
  var token    = localStorage.getItem('fb_token');

  if (!newEmail) {
    msgEl.textContent = 'Saisis un nouvel email.';
    msgEl.style.background = '#FEE2E2';
    msgEl.style.color = '#991B1B';
    msgEl.style.display = 'block';
    return;
  }
  if (!token) {
    msgEl.textContent = 'Session expirée — reconnecte-toi.';
    msgEl.style.background = '#FEE2E2';
    msgEl.style.color = '#991B1B';
    msgEl.style.display = 'block';
    return;
  }

  var apiKey = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key=' + apiKey, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({idToken: token, email: newEmail, returnSecureToken: true})
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data.idToken) {
      localStorage.setItem('fb_token', data.idToken);
      localStorage.setItem('fb_email', newEmail);
      msgEl.textContent = 'Email mis à jour : ' + newEmail;
      msgEl.style.background = '#D1FAE5';
      msgEl.style.color = '#065F46';
      msgEl.style.display = 'block';
      document.getElementById('profil-new-email').value = '';
    } else {
      var msg = 'Erreur lors du changement.';
      if (data.error) {
        var code = data.error.message || '';
        if (code === 'EMAIL_EXISTS')       msg = 'Cet email est déjà utilisé.';
        else if (code === 'INVALID_EMAIL') msg = 'Email invalide.';
        else if (code === 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN' || code === 'TOKEN_EXPIRED' || code === 'INVALID_ID_TOKEN') msg = 'Session expirée — déconnecte-toi et reconnecte-toi.';
        else msg = 'Erreur Firebase : ' + code;
      }
      msgEl.textContent = msg;
      msgEl.style.background = '#FEE2E2';
      msgEl.style.color = '#991B1B';
      msgEl.style.display = 'block';
    }
  })
  .catch(function() {
    msgEl.textContent = 'Erreur reseau.';
    msgEl.style.background = '#FEE2E2';
    msgEl.style.color = '#991B1B';
    msgEl.style.display = 'block';
  });
}

// ─────────────────────────────────────────────
// EXPORT PROFIL AGENT COMMERCIAL
// Génère un fichier .c2p contenant :
//   - profil complet (logo, RIB, mentions, coordonnées)
//   - tarifs personnalisés
// L'agent importe ce fichier une seule fois dans son app
// pour créer des devis au nom du diagnostiqueur.
// ─────────────────────────────────────────────

// ─── Réinitialisation du mot de passe ─────────────────────────
function envoyerResetMotDePasse() {
  var email = localStorage.getItem('fb_email') || '';
  var msgEl = document.getElementById('reset-mdp-msg');
  if (!email) {
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = '#FEE2E2';
      msgEl.style.color = '#B91C1C';
      msgEl.textContent = '❌ Adresse email introuvable. Reconnectez-vous d\'abord.';
    }
    return;
  }
  var btn = document.querySelector('[onclick="envoyerResetMotDePasse()"]');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Envoi en cours...'; }

  var API_KEY = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
  fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + API_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email })
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (btn) { btn.disabled = false; btn.textContent = '🔑 Réinitialiser mon mot de passe'; }
    if (msgEl) {
      msgEl.style.display = 'block';
      if (data.error) {
        msgEl.style.background = '#FEE2E2';
        msgEl.style.color = '#B91C1C';
        msgEl.textContent = '❌ Erreur : ' + (data.error.message || 'impossible d\'envoyer l\'email.');
      } else {
        msgEl.style.background = '#D1FAE5';
        msgEl.style.color = '#065F46';
        msgEl.textContent = '✅ Email envoyé à ' + email + ' — vérifiez votre boîte mail (et les spams).';
      }
    }
  })
  .catch(function() {
    if (btn) { btn.disabled = false; btn.textContent = '🔑 Réinitialiser mon mot de passe'; }
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = '#FEE2E2';
      msgEl.style.color = '#B91C1C';
      msgEl.textContent = '❌ Erreur réseau. Vérifiez votre connexion.';
    }
  });
}

function exporterProfilAgent() {
  try {
    var profil  = getCompanyProfile();
    var tarifs  = JSON.parse(localStorage.getItem('dd_tarifs') || '{}');

    // Vérification minimale : le profil doit avoir au moins un nom
    if (!profil.nom_societe && !profil.nom_responsable) {
      alert('Ton profil société est vide. Remplis au moins le nom de la société avant d\'exporter.');
      return;
    }

    var payload = {
      type:        'coup2pouce_agent_profile',
      version:     '1.0',
      exported_at: new Date().toISOString(),
      // Identifiant unique du diagnostiqueur (pour que l'agent puisse en gérer plusieurs)
      diag_uid:    localStorage.getItem('fb_uid') || ('diag_' + Date.now()),
      profil: {
        nom_societe:         profil.nom_societe         || '',
        nom_responsable:     profil.nom_responsable     || '',
        adresse:             profil.adresse             || '',
        code_postal:         profil.code_postal         || '',
        ville:               profil.ville               || '',
        telephone:           profil.telephone           || '',
        email:               profil.email               || '',
        siret:               profil.siret               || '',
        rcs:                 profil.rcs                 || '',
        // Fiscalité
        statut_fiscal:       profil.statut_fiscal       || 'HT',
        taux_tva:            profil.taux_tva            !== undefined ? profil.taux_tva : 20,
        conditions_paiement: profil.conditions_paiement || 'Paiement à réception de facture',
        // RIB pour les factures de commission
        rib_iban:            profil.rib_iban            || '',
        rib_bic:             profil.rib_bic             || '',
        rib_banque:          profil.rib_banque          || '',
        // Mentions légales et assurance (ne pas exporter si vide — laisser le défaut s'appliquer côté agent)
        mentions_legales:    profil.mentions_legales    || undefined,
        num_assurance:       profil.num_assurance       || '',
        // Certification
        num_certif:          profil.num_certif          || '',
        organisme_certif:    profil.organisme_certif    || '',
        certification:       profil.certification       || '',
        // Modèle PDF
        pdf_template:        profil.pdf_template        || '',
        // Lien paiement en ligne
        lien_paiement:       profil.lien_paiement       || '',
        // Validité devis (jours)
        validite_devis:      profil.validite_devis      || 30,
        // Logo (base64 complet pour l'en-tête des PDFs)
        logo:                profil.logo                || '',
        logo_w:              profil.logo_w              || '',
        logo_h:              profil.logo_h              || '',
        // Signature numérique
        signature:           profil.signature           || ''
      },
      tarifs: tarifs,
      docs_reglementaires: (function() {
        try { return JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}'); }
        catch(e) { return {}; }
      })()
    };

    var json    = JSON.stringify(payload, null, 2);
    var blob    = new Blob([json], { type: 'application/json' });
    var url     = URL.createObjectURL(blob);
    var today   = new Date().toISOString().split('T')[0];
    var nomFich = 'profil-agent-' + (profil.nom_societe || 'diag').replace(/\s+/g, '-') + '-' + today + '.c2p';
    var a       = document.createElement('a');
    a.href      = url;
    a.download  = nomFich;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Feedback visuel
    var btn = document.querySelector('[onclick="exporterProfilAgent()"]');
    if (btn) {
      var orig = btn.textContent;
      btn.textContent = '✅ Profil exporté — envoie le fichier à ton agent !';
      btn.style.background = 'linear-gradient(135deg,#059669,#10B981)';
      setTimeout(function() {
        btn.textContent = orig;
        btn.style.background = 'linear-gradient(135deg,#6366F1,#4F46E5)';
      }, 4000);
    }

  } catch(err) {
    alert('Erreur lors de l\'export : ' + err.message);
  }
}

// ─── Génération du lien demande de devis ───
function genererLienDevis() {
  var uid   = localStorage.getItem('fb_uid')   || '';
  var email = localStorage.getItem('fb_email') || '';
  if (!uid || !email) { alert('Tu dois être connecté pour générer un lien.'); return; }

  var p       = getCompanyProfile();
  var nomDiag = ((p.nom_responsable || p.nom_societe || email || 'Diagnostiqueur')).trim();

  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var code  = '';
  for (var i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];

  var FS_PROJECT = 'coup2pouce-by-delydiag';
  var token      = localStorage.getItem('fb_token') || '';
  var url        = 'https://firestore.googleapis.com/v1/projects/' + FS_PROJECT + '/databases/(default)/documents/codes/' + code;

  var wrap = document.getElementById('profil-devis-link-wrap');
  if (wrap) wrap.innerHTML = '<p style="font-size:13px;color:#6B7280;margin:0">⏳ Génération en cours...</p>';

  fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({
      fields: {
        uid:        { stringValue: uid },
        email_diag: { stringValue: email },
        nom_diag:   { stringValue: nomDiag },
        agence:     { stringValue: nomDiag },
        actif:      { booleanValue: true },
        type:       { stringValue: 'devis' }
      }
    })
  }).then(function(res) {
    if (res.ok) {
      localStorage.setItem('dd_devis_link_code', code);
      var lien = window.location.origin + '/devis-demande.html?code=' + code;
      if (wrap) {
        wrap.innerHTML =
          '<div style="background:#fff;border:1.5px solid #6EE7B7;border-radius:10px;padding:12px 14px;margin-bottom:10px;word-break:break-all">'
          + '<div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.7px;margin-bottom:4px">Ton lien personnel</div>'
          + '<div style="font-size:12px;color:#065F46;font-weight:600;line-height:1.5">' + lien + '</div>'
          + '</div>'
          + '<div style="display:flex;gap:8px">'
          + '<button onclick="_copierLienDevis(\'' + lien.replace(/'/g, "\\'") + '\')" style="flex:1;padding:10px;border-radius:8px;border:1.5px solid #059669;background:#fff;color:#059669;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">📋 Copier le lien</button>'
          + '<button onclick="genererLienDevis()" style="padding:10px 12px;border-radius:8px;border:1.5px solid #E2E5F0;background:#fff;color:#6B7280;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit" title="Générer un nouveau code">🔄</button>'
          + '</div>';
      }
    } else {
      if (wrap) wrap.innerHTML = '<button onclick="genererLienDevis()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">🔗 Générer mon lien de devis</button>';
      alert('Erreur lors de la création du lien. Réessaie.');
    }
  }).catch(function() {
    if (wrap) wrap.innerHTML = '<button onclick="genererLienDevis()" style="width:100%;padding:12px;border-radius:10px;border:2px solid #059669;background:#fff;color:#059669;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit">🔗 Générer mon lien de devis</button>';
    alert('Erreur réseau. Vérifie ta connexion.');
  });
}

function _copierLienDevis(lien) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(lien).then(function() {
      alert('✅ Lien copié !\n\nColle-le sur ta page web :\n' + lien);
    });
  } else {
    prompt('Copie ce lien et colle-le sur ta page web :', lien);
  }
}
