// ─────────────────────────────────────────────
// AUTH.JS — Authentification Firebase (REST API)
// ─────────────────────────────────────────────

var FIREBASE_API_KEY = "AIzaSy" + "ATgMy3v5Uj7xdSoql7xoNgrUmtqERm5G4";
var _authMode = 'login'; // 'login' ou 'register'

// ─── Logo dynamique sur la page login ───
(function() {
  try {
    var p = JSON.parse(localStorage.getItem('dd_company_profile') || '{}');
    if (p.logo) {
      var imgEl = document.querySelector('.login-logo img');
      if (imgEl) {
        imgEl.src = p.logo;
        imgEl.style.cssText = 'max-height:80px;max-width:220px;width:auto;height:auto;display:block;margin:0 auto;object-fit:contain';
      }
    }
  } catch(e) {}
})();

// ─── Bascule Login ↔ Inscription ───
function toggleAuthMode() {
  _authMode = _authMode === 'login' ? 'register' : 'login';
  var isReg = _authMode === 'register';
  document.querySelector('.login-btn').textContent = isReg ? 'Créer mon compte →' : 'Accéder →';
  document.querySelector('.login-subtitle').textContent = isReg ? 'Créez votre compte Coup 2 Pouce' : 'Application réservée aux licenciés DELY DIAG';
  document.getElementById('login-confirm-password').style.display = isReg ? 'block' : 'none';
  document.getElementById('login-toggle-text').textContent = isReg ? 'Déjà un compte ?' : 'Pas encore de compte ?';
  document.getElementById('login-toggle-btn').textContent  = isReg ? 'Se connecter' : 'Créer mon compte';
  document.getElementById('login-error').style.display = 'none';
}

function handleAuthSubmit() {
  if (_authMode === 'register') { firebaseRegister(); } else { firebaseLogin(); }
}

// ─── Connexion ───
function firebaseLogin() {
  var email   = document.getElementById('login-email').value.trim();
  var password = document.getElementById('login-password').value;
  var errorEl  = document.getElementById('login-error');
  var btn      = document.querySelector('.login-btn');

  if (!email || !password) {
    errorEl.textContent = 'Remplis tous les champs';
    errorEl.style.display = 'block';
    return;
  }

  btn.textContent = 'Connexion...';
  btn.disabled = true;
  errorEl.style.display = 'none';

  fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + FIREBASE_API_KEY, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: email, password: password, returnSecureToken: true})
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data.idToken) {
      localStorage.setItem('fb_token',   data.idToken);
      localStorage.setItem('fb_uid',     data.localId);
      localStorage.setItem('fb_email',   email);
      localStorage.setItem('fb_refresh', data.refreshToken);
      btn.textContent = '⏳ Chargement de vos données...';
      if (typeof syncFromFirestore === 'function') {
        syncFromFirestore(function() {
          // Recharger les variables globales chargées avant la sync
          if (typeof missions !== 'undefined') {
            missions = JSON.parse(localStorage.getItem('dd_missions') || '[]');
          }
          document.getElementById('login-screen').classList.add('hidden');
          // Traiter une mission en attente transmise via deep link agent ou agenda
          setTimeout(function() {
            if (typeof _processPendingMissionImport === 'function') {
              _processPendingMissionImport();
            }
            if (typeof _waitAndOpenMission === 'function') {
              _waitAndOpenMission(0);
            }
          }, 600);
        });
      } else {
        document.getElementById('login-screen').classList.add('hidden');
        setTimeout(function() {
          if (typeof _processPendingMissionImport === 'function') {
            _processPendingMissionImport();
          }
          if (typeof _waitAndOpenMission === 'function') {
            _waitAndOpenMission(0);
          }
        }, 600);
      }
    } else {
      var msg = 'Email ou mot de passe incorrect';
      if (data.error && data.error.message === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
        msg = 'Trop de tentatives. Réessaie plus tard.';
      }
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
      btn.textContent = 'Accéder →';
      btn.disabled = false;
    }
  })
  .catch(function() {
    errorEl.textContent = 'Erreur réseau. Vérifie ta connexion.';
    errorEl.style.display = 'block';
    btn.textContent = 'Accéder →';
    btn.disabled = false;
  });
}

// ─── Inscription ───
function firebaseRegister() {
  var email    = document.getElementById('login-email').value.trim();
  var password = document.getElementById('login-password').value;
  var confirm  = document.getElementById('login-confirm-password').value;
  var errorEl  = document.getElementById('login-error');
  var btn      = document.querySelector('.login-btn');

  if (!email || !password || !confirm) {
    errorEl.textContent = 'Remplis tous les champs';
    errorEl.style.display = 'block'; return;
  }
  if (password !== confirm) {
    errorEl.textContent = 'Les mots de passe ne correspondent pas';
    errorEl.style.display = 'block'; return;
  }
  if (password.length < 6) {
    errorEl.textContent = 'Mot de passe trop court (6 caractères minimum)';
    errorEl.style.display = 'block'; return;
  }

  btn.textContent = 'Création...';
  btn.disabled = true;
  errorEl.style.display = 'none';

  fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + FIREBASE_API_KEY, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: email, password: password, returnSecureToken: true})
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data.idToken) {
      localStorage.setItem('fb_token',   data.idToken);
      localStorage.setItem('fb_uid',     data.localId);
      localStorage.setItem('fb_email',   email);
      localStorage.setItem('fb_refresh', data.refreshToken);
      // Alerte email à l'admin pour tout nouvel inscrit
      _alertNouvelInscrit(email, data.localId);
      btn.textContent = '⏳ Chargement de vos données...';
      if (typeof syncFromFirestore === 'function') {
        syncFromFirestore(function() {
          document.getElementById('login-screen').classList.add('hidden');
        });
      } else {
        document.getElementById('login-screen').classList.add('hidden');
      }
    } else {
      var msg = 'Erreur lors de la création du compte';
      if (data.error) {
        if (data.error.message === 'EMAIL_EXISTS')  msg = 'Cet email est déjà utilisé. Connecte-toi.';
        if (data.error.message === 'WEAK_PASSWORD') msg = 'Mot de passe trop faible (6 caractères min.)';
        if (data.error.message === 'INVALID_EMAIL') msg = 'Adresse email invalide';
      }
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
      btn.textContent = 'Créer mon compte →';
      btn.disabled = false;
    }
  })
  .catch(function() {
    errorEl.textContent = 'Erreur réseau. Vérifie ta connexion.';
    errorEl.style.display = 'block';
    btn.textContent = 'Créer mon compte →';
    btn.disabled = false;
  });
}

// ─── Déconnexion ───
function deconnexion() {
  if (!confirm('Se déconnecter ?')) return;
  localStorage.removeItem('fb_token');
  localStorage.removeItem('fb_uid');
  localStorage.removeItem('fb_email');
  document.getElementById('login-screen').classList.remove('hidden');
}

// ─── Vérification session existante ───
function checkLogin() {
  var token = localStorage.getItem('fb_token');
  if (token) {
    document.getElementById('login-screen').classList.add('hidden');
    if (typeof syncFromFirestore === 'function') {
      syncFromFirestore(function() {
        // Recharger la variable globale missions après sync (comme sur le chemin login)
        if (typeof missions !== 'undefined') {
          missions = JSON.parse(localStorage.getItem('dd_missions') || '[]');
        }
      });
    }
  }
}

// ─── Alerte admin : nouvel inscrit ───
function _alertNouvelInscrit(email, uid) {
  var device  = /Mobile|Android/i.test(navigator.userAgent) ? '📱 Mobile' : '💻 Desktop';
  var dateStr = new Date().toLocaleString('fr-FR');
  fetch('/.netlify/functions/send-email', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({
      to:       'y.deloum@delydiag.fr',
      subject:  '🆕 Nouvel inscrit — Coup 2 Pouce',
      fromName: 'Coup 2 Pouce Alertes',
      html:     '<h2 style="color:#1a73e8">Nouvel utilisateur inscrit</h2>' +
                '<p><strong>Email :</strong> ' + email + '</p>' +
                '<p><strong>Date :</strong> ' + dateStr + '</p>' +
                '<p><strong>Appareil :</strong> ' + device + '</p>' +
                '<p><strong>UID Firebase :</strong> <code>' + uid + '</code></p>' +
                '<hr><p style="color:#888;font-size:12px">Rendez-vous sur la console Firebase pour gérer cet accès.</p>'
    })
  }).catch(function() { /* silencieux — ne pas bloquer l'inscription */ });
}
