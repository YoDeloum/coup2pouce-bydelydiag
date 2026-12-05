// ─────────────────────────────────────────────
// STORAGE.JS — Synchronisation Firestore
// Chaque écriture localStorage → sync cloud
// Token Firebase rafraîchi automatiquement
// ─────────────────────────────────────────────

var _FS_PROJECT = 'coup2pouce-by-delydiag';
var _FS_API_KEY = 'AIzaSy' + 'ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4';
var _FS_COL     = 'https://firestore.googleapis.com/v1/projects/' + _FS_PROJECT + '/databases/(default)/documents/userdata/';

// Clés à synchroniser (données métier uniquement)
var _FS_KEYS = [
  'dd_company_profile',
  'dd_logo_compressed',   // Logo compressé stocké séparément (base64 JPEG ≤ 100 Ko)
  'dd_tarifs',
  'dd_grille_tarifaire',
  // dd_missions, dd_devis_list, dd_factures_list → voir _FS_COL_MAP (document-par-document, plus bas)
  // dd_docs_reglementaires : exclu de _FS_KEYS → stockage fractionné (un sous-doc Firestore par PDF)
  'dd_avatar',
  'dd_avatar_color',
  'dd_prenom',
  'dd_avis_lien',
  'dd_avis_msg',
  'dd_stats_objectif',
  'certif_planning',
  'dd_dark',
  'dd_relance_log',
  'dd_relance_run',
  'dd_relance_settings',
  'dd_prescripteurs',
  // Clés Agent Commercial (légères — synchronisées sous le compte de l'agent)
  'dd_agent_role',
  'dd_agent_active',
  // Clés Agent Commercial volumineuses — manquaient dans _FS_KEYS, d'où la non-synchronisation inter-appareils
  // (elles sont bien dans _FS_BIG_KEYS pour la lecture, mais l'intercepteur setItem n'écrivait pas vers Firestore)
  'dd_agent_devis',
  'dd_agent_profiles',
  'dd_agent_comm_factures',
  'dd_agent_own_profil'
];

// ─── Map : clé localStorage → nom de sous-collection Firestore (document-par-document) ───
var _FS_COL_MAP = {
  'dd_missions':      'missions',
  'dd_devis_list':    'devis',
  'dd_factures_list': 'factures'
};

// ─── Génération d'identifiant unique ───
function _genId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 8);
}

// ─── Cache mémoire (compare l'état précédent pour détecter ajouts/modifications/suppressions) ───
var _prevCaches = { missions: null, devis: null, factures: null };
(function() {
  try { _prevCaches.missions  = JSON.parse(localStorage.getItem('dd_missions')      || '[]'); } catch(e) { _prevCaches.missions  = []; }
  try { _prevCaches.devis     = JSON.parse(localStorage.getItem('dd_devis_list')    || '[]'); } catch(e) { _prevCaches.devis     = []; }
  try { _prevCaches.factures  = JSON.parse(localStorage.getItem('dd_factures_list') || '[]'); } catch(e) { _prevCaches.factures  = []; }
})();

var _lsSetItem = Storage.prototype.setItem;

// ─── Interception localStorage.setItem ───
Storage.prototype.setItem = function(key, value) {
  _lsSetItem.call(this, key, value);
  if (this === localStorage) {
    // Clés légères → document principal Firestore
    if (_FS_KEYS.indexOf(key) !== -1) {
      _fsPush(key, value);
    }
    // Docs réglementaires : stockage fractionné (un PDF = un sous-doc Firestore)
    if (key === 'dd_docs_reglementaires') {
      _fsSplitAndPushDocs(value);
    }
    // Collections document-par-document (missions / devis / factures)
    if (key === 'dd_missions') {
      _fsSyncCollection('missions', value);
      if (typeof updatePublicSlots === 'function') updatePublicSlots();
    }
    if (key === 'dd_devis_list') {
      _fsSyncCollection('devis', value);
    }
    if (key === 'dd_factures_list') {
      _fsSyncCollection('factures', value);
    }
  }
};

// ─── Rafraîchissement automatique du token ───
function _fsRefreshToken(callback) {
  var refresh = localStorage.getItem('fb_refresh');
  if (!refresh) { callback(null); return; }

  fetch('https://securetoken.googleapis.com/v1/token?key=' + _FS_API_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: refresh })
  })
  .then(function(r) { return r.json(); })
  .then(function(data) {
    if (data.id_token) {
      _lsSetItem.call(localStorage, 'fb_token', data.id_token);
      if (data.refresh_token) _lsSetItem.call(localStorage, 'fb_refresh', data.refresh_token);
      callback(data.id_token);
    } else {
      callback(null);
    }
  })
  .catch(function() { callback(null); });
}

// ─── Compression image pour le cloud (max 400×400, JPEG 0.55) ───
function _compressImageForCloud(base64, callback) {
  if (!base64 || base64.length < 100) { callback(base64); return; }
  try {
    var img = new Image();
    img.onload = function() {
      var maxW = 400, maxH = 400;
      var ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      var w = Math.round(img.width * ratio);
      var h = Math.round(img.height * ratio);
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      callback(canvas.toDataURL('image/jpeg', 0.55));
    };
    img.onerror = function() { callback(base64); };
    img.src = base64;
  } catch(e) { callback(base64); }
}

// ─── Écriture d'une clé vers Firestore ───
function _fsPush(key, value) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid || !token) return;

  // Pour dd_company_profile : exclure logo/logo_w/logo_h du profil (stocké séparément dans dd_logo_compressed)
  // et déclencher une compression+sync du logo dans la foulée
  var valueToSync = value;
  if (key === 'dd_company_profile') {
    try {
      var _obj = JSON.parse(value);
      // Compresser et sauvegarder le logo séparément (async)
      if (_obj.logo) {
        _compressImageForCloud(_obj.logo, function(compressed) {
          _lsSetItem.call(localStorage, 'dd_logo_compressed', compressed);
          _fsPushRaw('dd_logo_compressed', compressed);
        });
      }
      var _stripped = Object.assign({}, _obj);
      delete _stripped.logo; delete _stripped.logo_w; delete _stripped.logo_h;
      valueToSync = JSON.stringify(_stripped);
    } catch(e) {}
  }

  _fsPushRaw(key, valueToSync);
}

// ─── Indicateur de statut sync ───
var _fsSyncErrors = [];
function _fsSyncStatus(ok, key) {
  if (!ok) {
    _fsSyncErrors.push(key);
    _fsSyncShowWarning();
  }
}
function _fsSyncShowWarning() {
  var el = document.getElementById('sync-warning');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sync-warning';
    el.style.cssText = 'position:fixed;bottom:72px;left:50%;transform:translateX(-50%);z-index:99999;background:#EF4444;color:#fff;padding:8px 16px;border-radius:20px;font-size:12px;font-weight:700;font-family:inherit;box-shadow:0 4px 16px rgba(0,0,0,.2);cursor:pointer';
    el.textContent = '⚠️ Sync cloud échouée — touche pour réessayer';
    el.onclick = function() { forcerSyncCloud(null); el.remove(); };
    document.body.appendChild(el);
  }
}

// ─── Docs réglementaires : fractionnement + reassemblage ───

// Pousse chaque PDF individuellement vers Firestore (évite la limite 1 Mo)
function _fsSplitAndPushDocs(value) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid || !token) return;
  try {
    var docs = JSON.parse(value || '{}');
    _FS_DOC_IDS.forEach(function(docId) {
      if (docs[docId]) {
        _fsPushBig(uid, token, 'dd_doc_' + docId, JSON.stringify(docs[docId]));
      }
    });
  } catch(e) {}
}

// Après _doSyncBig, reconstitue dd_docs_reglementaires depuis les clés individuelles
function _reassembleDocsFromCloud() {
  var existing = {};
  try { existing = JSON.parse(localStorage.getItem('dd_docs_reglementaires') || '{}'); } catch(e) {}
  var changed = false;
  _FS_DOC_IDS.forEach(function(docId) {
    var raw = localStorage.getItem('dd_doc_' + docId);
    if (raw) {
      try { existing[docId] = JSON.parse(raw); changed = true; } catch(e) {}
      localStorage.removeItem('dd_doc_' + docId); // nettoyer la clé temporaire
    }
  });
  if (changed) {
    _lsSetItem.call(localStorage, 'dd_docs_reglementaires', JSON.stringify(existing));
  }
}

// ─── Clés volumineuses : stockées dans des sous-collections dédiées ───
// Clés volumineuses → sous-collection userdata_big (1 document Firestore par clé)
// Les 4 docs réglementaires sont stockés individuellement pour ne pas dépasser 1 Mo chacun
var _FS_DOC_IDS  = ['consentement', 'cgv', 'cgi', 'doc_mission'];
var _FS_BIG_KEYS = [
  // dd_missions, dd_devis_list, dd_factures_list → voir _FS_COL_MAP (document-par-document, plus bas)
  'dd_doc_consentement', 'dd_doc_cgv', 'dd_doc_cgi', 'dd_doc_mission',
  // Agent commercial — stockage sous le compte de l'agent
  'dd_agent_profiles', 'dd_agent_devis',
  'dd_agent_comm_factures', 'dd_agent_own_profil'
];
var _FS_BIG_COL  = 'https://firestore.googleapis.com/v1/projects/' + _FS_PROJECT + '/databases/(default)/documents/userdata_big/';

function _fsPushBig(uid, token, key, value) {
  // Stocke dans userdata_big/{uid}/keys/{key} pour éviter la limite 1MB du document principal
  var url = _FS_BIG_COL + uid + '/keys/' + key;
  var fields = { data: { stringValue: String(value) }, key: { stringValue: key }, ts: { integerValue: String(Date.now()) } };
  var opts = {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ fields: fields })
  };
  fetch(url, opts).then(function(res) {
    if (res.status === 401 || res.status === 403) {
      _fsRefreshToken(function(t) {
        if (!t) { _fsSyncStatus(false, key); return; }
        opts.headers['Authorization'] = 'Bearer ' + t;
        fetch(url, opts).then(function(r2) {
          _fsSyncStatus(r2.ok, key);
        }).catch(function() { _fsSyncStatus(false, key); });
      });
    } else {
      _fsSyncStatus(res.ok, key);
    }
  }).catch(function() { _fsSyncStatus(false, key); });
}

// ─── Envoi brut vers Firestore (sans transformation) ───
function _fsPushRaw(key, value) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid || !token) return;

  // Clés volumineuses → sous-collection dédiée
  if (_FS_BIG_KEYS.indexOf(key) !== -1) {
    _fsPushBig(uid, token, key, value);
    return;
  }

  var fields = {};
  fields[key] = { stringValue: String(value) };

  var url = _FS_COL + uid + '?updateMask.fieldPaths=' + key;
  var opts = {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ fields: fields })
  };

  fetch(url, opts).then(function(res) {
    if (res.status === 401 || res.status === 403) {
      _fsRefreshToken(function(newToken) {
        if (!newToken) { _fsSyncStatus(false, key); return; }
        opts.headers['Authorization'] = 'Bearer ' + newToken;
        fetch(url, opts).then(function(r2) {
          _fsSyncStatus(r2.ok, key);
        }).catch(function() { _fsSyncStatus(false, key); });
      });
    } else {
      if (!res.ok) { _fsSyncStatus(false, key); }
    }
  }).catch(function() { _fsSyncStatus(false, key); });
}

// ─── Traitement des données reçues de Firestore ───
function _processSync(data, uid, callback) {
  var cloudKeys = {};
  if (data && data.fields) {
    _FS_KEYS.forEach(function(key) {
      var field = data.fields[key];
      if (field && field.stringValue !== undefined) {
        if (key === 'dd_company_profile') {
          // Restaurer le logo depuis dd_logo_compressed (stocké dans Firestore) ou localStorage local
          try {
            var _cloud = JSON.parse(field.stringValue);
            var _local = JSON.parse(localStorage.getItem(key) || '{}');
            // Priorité : logo local s'il existe, sinon on le restaurera depuis dd_logo_compressed après
            if (_local.logo)   _cloud.logo   = _local.logo;
            if (_local.logo_w) _cloud.logo_w = _local.logo_w;
            if (_local.logo_h) _cloud.logo_h = _local.logo_h;
            _lsSetItem.call(localStorage, key, JSON.stringify(_cloud));
          } catch(e) {
            _lsSetItem.call(localStorage, key, field.stringValue);
          }
        } else {
          _lsSetItem.call(localStorage, key, field.stringValue);
        }
        cloudKeys[key] = true;
      }
    });
  }
  // Pousser vers le cloud les clés locales absentes
  _FS_KEYS.forEach(function(key) {
    if (!cloudKeys[key]) {
      var val = localStorage.getItem(key);
      if (val) _fsPush(key, val);
    }
  });
  // Restaurer le logo depuis dd_logo_compressed si le profil local n'a pas de logo
  (function() {
    try {
      var _profile = JSON.parse(localStorage.getItem('dd_company_profile') || '{}');
      var _logoCompressed = localStorage.getItem('dd_logo_compressed');
      if (!_profile.logo && _logoCompressed && _logoCompressed.length > 100) {
        _profile.logo = _logoCompressed;
        _lsSetItem.call(localStorage, 'dd_company_profile', JSON.stringify(_profile));
      }
    } catch(e) {}
  })();

  if (callback) callback();
}

// ─── Lecture des clés volumineuses depuis userdata_big (agent + docs réglementaires) ───
function _doSyncBig(uid, token, callback) {
  // Lit les sous-documents agent + docs réglementaires (missions/devis/factures gérées par _doSyncCollections)
  var pending = _FS_BIG_KEYS.length;
  if (pending === 0) { if (callback) callback(); return; }
  _FS_BIG_KEYS.forEach(function(key) {
    fetch(_FS_BIG_COL + uid + '/keys/' + key, {
      headers: { 'Authorization': 'Bearer ' + token }
    })
    .then(function(res) { return res.json(); })
    .then(function(doc) {
      if (doc && doc.fields && doc.fields.data && doc.fields.data.stringValue) {
        _lsSetItem.call(localStorage, key, doc.fields.data.stringValue);
      }
      if (--pending === 0 && callback) callback();
    })
    .catch(function() { if (--pending === 0 && callback) callback(); });
  });
}

// ─── Lecture complète depuis Firestore ───
function _doSync(uid, token, callback) {
  fetch(_FS_COL + uid, {
    headers: { 'Authorization': 'Bearer ' + token }
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data && data.error && (data.error.code === 401 || data.error.code === 403)) {
      // Token invalide — rafraîchir et réessayer une fois
      _fsRefreshToken(function(newToken) {
        if (!newToken) { if (callback) callback(); return; }
        fetch(_FS_COL + uid, { headers: { 'Authorization': 'Bearer ' + newToken } })
        .then(function(r) { return r.json(); })
        .then(function(d) {
          _processSync(d, uid, function() {
            _doSyncBig(uid, newToken, function() {
              _reassembleDocsFromCloud();
              _migrationCheck(uid, newToken, callback);  // migration one-shot + sync collections
            });
          });
        })
        .catch(function() { if (callback) callback(); });
      });
      return;
    }
    _processSync(data, uid, function() {
      _doSyncBig(uid, token, function() {
        _reassembleDocsFromCloud();
        _migrationCheck(uid, token, callback);  // migration one-shot + sync collections
      });
    });
  })
  .catch(function() { if (callback) callback(); });
}

// ─── Force push : envoie TOUTES les clés locales vers Firestore ───
function forcerSyncCloud(btn) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid || !token) { alert('Tu dois être connecté pour synchroniser.'); return; }

  if (btn) { btn.textContent = '⏳ Synchronisation...'; btn.disabled = true; }

  var pushed = 0;
  _FS_KEYS.forEach(function(key) {
    var val = localStorage.getItem(key);
    if (val) { _fsPush(key, val); pushed++; }
  });

  // Docs réglementaires : envoi fractionné (un PDF par sous-doc Firestore)
  var docsVal = localStorage.getItem('dd_docs_reglementaires');
  if (docsVal) { _fsSplitAndPushDocs(docsVal); pushed++; }

  // Collections document-par-document (missions / devis / factures)
  var _colMap = { missions: 'dd_missions', devis: 'dd_devis_list', factures: 'dd_factures_list' };
  ['missions', 'devis', 'factures'].forEach(function(colName) {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(_colMap[colName]) || '[]'); } catch(e) {}
    list.forEach(function(r) {
      if (r && r.id) { _fsPushRecord(colName, r, uid, token); pushed++; }
    });
  });

  // Sync aussi les créneaux publics (inclut les tarifs pour les prescripteurs)
  if (typeof updatePublicSlots === 'function') updatePublicSlots();

  setTimeout(function() {
    if (btn) { btn.textContent = '✅ Synchronisé (' + pushed + ' éléments)'; btn.disabled = false; }
    setTimeout(function() {
      if (btn) btn.textContent = '☁️ Forcer la synchronisation vers le cloud';
    }, 3000);
  }, 1500);
}

// ─── Point d'entrée : sync au login ───
function syncFromFirestore(callback) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid) { if (callback) callback(); return; }

  if (!token) {
    _fsRefreshToken(function(newToken) {
      if (newToken) { _doSync(uid, newToken, callback); }
      else { if (callback) callback(); }
    });
    return;
  }
  _doSync(uid, token, callback);
}

// ═══════════════════════════════════════════════════════════════════════════
// COLLECTIONS DOCUMENT-PAR-DOCUMENT
// Architecture : userdata_big/{uid}/{missions|devis|factures}/{id}
// Chaque enregistrement = 1 document Firestore indépendant
// Garantit qu'aucun appareil ne peut écraser les données d'un autre
// ═══════════════════════════════════════════════════════════════════════════

// ─── Synchronisation collection (détecte nouveaux / modifiés / supprimés) ───
function _fsSyncCollection(colName, newJSON) {
  var uid   = localStorage.getItem('fb_uid');
  var token = localStorage.getItem('fb_token');
  if (!uid || !token) return;

  var newList  = [];
  var prevList = _prevCaches[colName] || [];

  try { newList = JSON.parse(newJSON || '[]'); } catch(e) { return; }

  // Index des enregistrements précédents (par id)
  var prevMap = {};
  prevList.forEach(function(r) { if (r && r.id) prevMap[r.id] = r; });

  // Pousser les enregistrements nouveaux ou modifiés
  newList.forEach(function(r) {
    if (!r || !r.id) return; // Sans id → ignoré (sera attribué au prochain enregistrement)
    var prev = prevMap[r.id];
    if (!prev || (r.updatedAt || 0) !== (prev.updatedAt || 0)) {
      _fsPushRecord(colName, r, uid, token);
    }
  });

  // Marquer les enregistrements supprimés (tombstone)
  var newMap = {};
  newList.forEach(function(r) { if (r && r.id) newMap[r.id] = true; });
  prevList.forEach(function(r) {
    if (r && r.id && !newMap[r.id]) {
      _fsMarkDeleted(colName, r.id, uid, token);
    }
  });

  // Mettre à jour le cache en mémoire
  _prevCaches[colName] = newList.slice();
}

// ─── Écriture d'un enregistrement dans une sous-collection Firestore ───
function _fsPushRecord(colName, record, uid, token) {
  if (!record || !record.id) return;
  var url = _FS_BIG_COL + uid + '/' + colName + '/' + record.id;
  var fields = {
    data:      { stringValue: JSON.stringify(record) },
    id:        { stringValue: record.id },
    updatedAt: { integerValue: String(record.updatedAt || Date.now()) },
    deleted:   { booleanValue: false }
  };
  var opts = {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ fields: fields })
  };
  fetch(url, opts).then(function(res) {
    if (res.status === 401 || res.status === 403) {
      _fsRefreshToken(function(t) {
        if (!t) { _fsSyncStatus(false, colName + '/' + record.id); return; }
        opts.headers['Authorization'] = 'Bearer ' + t;
        fetch(url, opts).then(function(r2) {
          _fsSyncStatus(r2.ok, colName + '/' + record.id);
        }).catch(function() { _fsSyncStatus(false, colName + '/' + record.id); });
      });
    } else {
      _fsSyncStatus(res.ok, colName + '/' + record.id);
    }
  }).catch(function() { _fsSyncStatus(false, colName + '/' + record.id); });
}

// ─── Tombstone : marquer un enregistrement supprimé dans Firestore ───
function _fsMarkDeleted(colName, id, uid, token) {
  var url = _FS_BIG_COL + uid + '/' + colName + '/' + id;
  var fields = {
    id:        { stringValue: id },
    deleted:   { booleanValue: true },
    updatedAt: { integerValue: String(Date.now()) }
  };
  fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ fields: fields })
  }).catch(function() {});
}

// ─── Traitement d'une collection reçue depuis Firestore ───
function _doSyncCollections_process(colName, lsKey, data) {
  if (!data || !data.documents) return; // Collection inexistante ou vide → ne pas écraser
  if (data.documents.length === 0) return;
  var records = [];
  data.documents.forEach(function(doc) {
    if (!doc.fields) return;
    // Exclure les enregistrements marqués supprimés (tombstone)
    if (doc.fields.deleted && doc.fields.deleted.booleanValue === true) return;
    if (doc.fields.data && doc.fields.data.stringValue) {
      try { records.push(JSON.parse(doc.fields.data.stringValue)); } catch(e) {}
    }
  });
  if (records.length === 0) return;
  // Trier par updatedAt croissant pour ordre stable et reproductible
  records.sort(function(a, b) { return (a.updatedAt || 0) - (b.updatedAt || 0); });
  _lsSetItem.call(localStorage, lsKey, JSON.stringify(records));
  _prevCaches[colName] = records.slice();
}

// ─── Lecture des sous-collections depuis Firestore ───
function _doSyncCollections(uid, token, callback) {
  var colNames = ['missions', 'devis', 'factures'];
  var lsKeys   = { missions: 'dd_missions', devis: 'dd_devis_list', factures: 'dd_factures_list' };
  var pending  = colNames.length;

  colNames.forEach(function(colName) {
    var url = _FS_BIG_COL + uid + '/' + colName + '?pageSize=1000';
    fetch(url, { headers: { 'Authorization': 'Bearer ' + token } })
    .then(function(res) { return res.json(); })
    .then(function(data) {
      _doSyncCollections_process(colName, lsKeys[colName], data);
      if (--pending === 0 && callback) callback();
    })
    .catch(function() {
      if (--pending === 0 && callback) callback();
    });
  });
}

// ─── ID déterministe pour la migration (évite les doublons inter-appareils) ───
function _migrationId(record, idx) {
  var base = record.savedAt || record.numero || record.numero_facture || '';
  if (base) return 'mig-' + base.replace(/[^a-zA-Z0-9]/g, '').substr(0, 28);
  return 'mig-idx-' + String(idx).padStart(4, '0');
}

// ─── Migration one-shot : ancien format (clé unique) → document-par-document ───
function _fsMigrateCollections(uid, token, callback) {
  var cols = [
    { lsKey: 'dd_missions',      colName: 'missions',  fsKey: 'dd_missions'      },
    { lsKey: 'dd_devis_list',    colName: 'devis',     fsKey: 'dd_devis_list'    },
    { lsKey: 'dd_factures_list', colName: 'factures',  fsKey: 'dd_factures_list' }
  ];
  var pending = cols.length;

  cols.forEach(function(col) {
    // Lire l'ancien format depuis Firestore (userdata_big/{uid}/keys/{key})
    fetch(_FS_BIG_COL + uid + '/keys/' + col.fsKey, {
      headers: { 'Authorization': 'Bearer ' + token }
    })
    .then(function(res) { return res.json(); })
    .then(function(doc) {
      var list = [];
      if (doc && doc.fields && doc.fields.data && doc.fields.data.stringValue) {
        try { list = JSON.parse(doc.fields.data.stringValue); } catch(e) {}
      }
      // Fallback : lire depuis localStorage si Firestore vide ou inaccessible
      if (!Array.isArray(list) || list.length === 0) {
        try { list = JSON.parse(localStorage.getItem(col.lsKey) || '[]'); } catch(e) { list = []; }
      }
      _fsMigrateCollections_process(col, list, uid, token);
      if (--pending === 0 && callback) callback();
    })
    .catch(function() {
      // Échec lecture Firestore → migrer depuis localStorage
      var list = [];
      try { list = JSON.parse(localStorage.getItem(col.lsKey) || '[]'); } catch(e) {}
      _fsMigrateCollections_process(col, list, uid, token);
      if (--pending === 0 && callback) callback();
    });
  });
}

function _fsMigrateCollections_process(col, list, uid, token) {
  if (!Array.isArray(list)) list = [];
  var now = Date.now();
  // Assigner des IDs déterministes + updatedAt si absent
  list.forEach(function(record, idx) {
    if (!record) return;
    if (!record.id)        record.id        = _migrationId(record, idx);
    if (!record.updatedAt) record.updatedAt = now - (list.length - idx); // ordre préservé
  });
  // Sauvegarder localement avec les ids
  _lsSetItem.call(localStorage, col.lsKey, JSON.stringify(list));
  _prevCaches[col.colName] = list.slice();
  // Pousser chaque enregistrement individuellement vers Firestore
  list.forEach(function(record) {
    if (record && record.id) _fsPushRecord(col.colName, record, uid, token);
  });
}

// ─── Vérification + exécution de la migration (one-shot par appareil) ───
function _migrationCheck(uid, token, callback) {
  if (localStorage.getItem('dd_migration_v2') === 'done') {
    // Déjà migré sur cet appareil → sync collections directement
    _doSyncCollections(uid, token, callback);
    return;
  }
  // Lancer la migration one-shot
  _fsMigrateCollections(uid, token, function() {
    _lsSetItem.call(localStorage, 'dd_migration_v2', 'done');
    // Lire les collections depuis Firestore pour vérifier la cohérence
    _doSyncCollections(uid, token, callback);
  });
}
