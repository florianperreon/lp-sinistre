(function () {
  "use strict";
  var cfg = window.PREVIO_CONFIG || {};
  var form = document.getElementById("parcours");
  if (!form) return;

  var client = null;
  if (cfg.supabaseUrl && cfg.supabaseKey && window.supabase) {
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false } });
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 3) | 8).toString(16);
    });
  }
  var session;
  try {
    session = sessionStorage.getItem("previo_session");
    if (!session) { session = uuid(); sessionStorage.setItem("previo_session", session); }
  } catch (e) { session = uuid(); }

  var params = new URLSearchParams(location.search);
  var source = (params.get("src") || params.get("utm_source") || "").slice(0, 80) || null;
  var leadId = uuid();

  function suivi(type, extra) {
    if (!client) return;
    client.from("lp_events").insert({
      lp: cfg.lp, session_id: session, type: type, source: source,
      lead_id: extra && extra.lead_id ? extra.lead_id : null,
      meta: extra && extra.meta ? extra.meta : null
    }).then(function () {}, function () {});
  }
  suivi("vue");

  var etapes = [].slice.call(form.querySelectorAll("fieldset[data-etape]"));
  var libelle = document.getElementById("etape-libelle");
  var jauge = document.getElementById("jauge");
  var fait = document.getElementById("fait");
  var entete = document.getElementById("parcours-etape");
  var courante = 0;

  function montrer(i, focus) {
    courante = i;
    etapes.forEach(function (f, n) { f.hidden = n !== i; });
    libelle.textContent = "Étape " + (i + 1) + " sur " + etapes.length;
    jauge.style.width = Math.round(((i + 1) / etapes.length) * 100) + "%";
    if (focus) {
      var cible = etapes[i].querySelector("legend");
      cible.setAttribute("tabindex", "-1");
      cible.focus({ preventScroll: true });
      form.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }

  function erreur(f, msg) {
    var z = f.querySelector(".erreur");
    z.textContent = msg || "";
    z.hidden = !msg;
  }

  function valider(i) {
    var f = etapes[i];
    erreur(f, "");
    var groupes = {};
    [].forEach.call(f.querySelectorAll("input[type=radio][data-requis]"), function (r) { groupes[r.name] = true; });
    for (var nom in groupes) {
      if (!f.querySelector('input[name="' + nom + '"]:checked')) { erreur(f, "Choisissez une réponse pour continuer."); return false; }
    }
    var requis = f.querySelectorAll("input[data-requis]:not([type=radio]):not([type=checkbox]), textarea[data-requis]");
    for (var k = 0; k < requis.length; k++) {
      if (!requis[k].value.trim()) { erreur(f, "Renseignez « " + requis[k].dataset.nom + " » pour continuer."); requis[k].focus(); return false; }
    }
    var cp = f.querySelector("input[name=code_postal]");
    if (cp && cp.value.trim() && !/^\d{5}$/.test(cp.value.trim())) { erreur(f, "Le code postal doit compter 5 chiffres."); cp.focus(); return false; }
    if (f.querySelector("input[name=telephone]")) {
      var tel = form.telephone.value.replace(/[\s.\-]/g, "");
      var mail = form.email.value.trim();
      if (!tel && !mail) { erreur(f, "Indiquez un téléphone ou un e-mail pour recevoir votre avis."); form.telephone.focus(); return false; }
      if (tel && !/^(\+33|0)[1-9]\d{8}$/.test(tel)) { erreur(f, "Ce numéro de téléphone ne semble pas complet."); form.telephone.focus(); return false; }
      if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { erreur(f, "Cette adresse e-mail ne semble pas complète."); form.email.focus(); return false; }
      if (!form.consentement.checked) { erreur(f, "Cochez la case pour nous autoriser à vous répondre."); form.consentement.focus(); return false; }
    }
    return true;
  }

  form.addEventListener("click", function (e) {
    var b = e.target.closest("[data-action]");
    if (!b) return;
    if (b.dataset.action === "suite") {
      if (!valider(courante)) return;
      montrer(courante + 1, true);
      suivi("etape_" + (courante + 1));
    } else if (b.dataset.action === "retour") {
      montrer(courante - 1, true);
    }
  });

  // Photos : trois au plus, réduites dans le navigateur avant l'envoi.
  var photos = [];
  var champPhotos = document.getElementById("photos");
  var listePhotos = document.getElementById("photos-liste");
  if (champPhotos) {
    champPhotos.addEventListener("change", function () {
      photos = [].slice.call(champPhotos.files).filter(function (f) { return /^image\//.test(f.type); }).slice(0, 3);
      listePhotos.textContent = photos.length
        ? photos.length + (photos.length > 1 ? " photos ajoutées" : " photo ajoutée") + (champPhotos.files.length > 3 ? " (3 au maximum)" : "")
        : "Aucune photo ajoutée. C'est facultatif.";
    });
  }
  function reduire(fichier) {
    return new Promise(function (ok) {
      var img = new Image();
      var url = URL.createObjectURL(fichier);
      img.onload = function () {
        var max = 1600, r = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { ok(b || fichier); }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(fichier); };
      img.src = url;
    });
  }

  function reponses() {
    var r = {};
    [].forEach.call(form.querySelectorAll("[data-reponse]"), function (el) {
      var cle = el.name;
      if (el.type === "radio") { if (el.checked) r[cle] = el.value; }
      else if (el.type === "checkbox") { if (el.checked) (r[cle] = r[cle] || []).push(el.value); }
      else if (el.value.trim()) r[cle] = el.value.trim().slice(0, 1500);
    });
    return r;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!valider(courante)) return;
    var f = etapes[courante];
    if (form.site_web.value) { terminer(); return; } // champ piège rempli : robot
    if (!client) { erreur(f, "Le formulaire n'est pas encore relié à notre base. Réessayez dans quelques minutes."); return; }
    var bouton = f.querySelector("button[type=submit]");
    var texte = bouton.textContent;
    bouton.disabled = true; bouton.textContent = "Envoi en cours…";

    var chemins = [];
    var envois = photos.map(function (p, n) {
      return reduire(p).then(function (blob) {
        var chemin = cfg.lp + "/" + leadId + "/" + (n + 1) + ".jpg";
        return client.storage.from("lp-photos").upload(chemin, blob, { contentType: blob.type || "image/jpeg" })
          .then(function (res) { if (!res.error) chemins.push(chemin); });
      });
    });
    Promise.all(envois).then(function () {
      return client.from("lp_leads").insert({
        id: leadId, lp: cfg.lp, session_id: session, source: source,
        prenom: form.prenom.value.trim().slice(0, 80),
        telephone: form.telephone.value.trim().slice(0, 30) || null,
        email: form.email.value.trim().slice(0, 160) || null,
        code_postal: form.code_postal.value.trim() || null,
        reponses: reponses(), photos: chemins, consentement: true,
        navigateur: navigator.userAgent.slice(0, 300)
      });
    }).then(function (res) {
      if (res.error) throw res.error;
      suivi("demande", { lead_id: leadId, meta: { photos: chemins.length } });
      terminer();
    }).catch(function () {
      bouton.disabled = false; bouton.textContent = texte;
      erreur(f, "L'envoi n'a pas abouti. Vérifiez votre connexion puis renvoyez la demande.");
    });
  });

  function terminer() {
    etapes.forEach(function (x) { x.hidden = true; });
    entete.hidden = true;
    fait.hidden = false;
    var t = fait.querySelector("h3"); t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // Dernière étape : choix d'un créneau pour l'appel gratuit, enregistré comme intention.
  var offre = document.getElementById("offre-avant");
  if (offre) offre.addEventListener("click", function (e) {
    var b = e.target.closest("[data-creneau]");
    if (!b) return;
    suivi("intention_appel", { lead_id: leadId, meta: { offre: cfg.offre, creneau: b.dataset.creneau } });
    offre.hidden = true;
    var ap = document.getElementById("offre-apres");
    ap.querySelector("[data-creneau-choisi]").textContent = b.textContent.trim().toLowerCase();
    ap.hidden = false;
    ap.setAttribute("tabindex", "-1"); ap.focus({ preventScroll: true });
  });

  montrer(0, false);
})();
