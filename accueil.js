// Sans ce script, les affiches suffisent. Une boucle se charge à l'approche de l'écran, ne joue que visible, et se libère loin derrière.
(() => {
  const medias = new URL('medias/', document.currentScript.src);
  const calme = matchMedia('(prefers-reduced-motion: reduce)'), etroit = matchMedia('(max-width: 599px)');
  const essai = document.createElement('video');
  const lit = (type) => essai.canPlayType(`video/mp4; codecs="${type}"`);
  // AV1 si le navigateur en est sûr, sinon HEVC (Safari), sinon AV1 s'il le croit possible.
  const av1 = lit('av01.0.08M.08');
  let format = av1 && 'av1';
  if (av1 !== 'probably' && lit('hvc1.1.6.L120.90')) format = 'hevc';
  if (!format) return;
  let voulu = true;

  // Un bouton fixe sur grand écran, un par image sur petit, où il passerait devant les textes. Tous arrêtent tout.
  const modele = document.getElementById('pause').content.firstElementChild, boutons = [];
  const nommer = (b) => { b.classList.toggle('arret', !voulu); b.setAttribute('aria-label', voulu ? b.dataset.pause : b.dataset.reprise); };
  const bouton = () => {
    const b = modele.cloneNode(true);
    b.hidden = true;
    b.onclick = () => { voulu = !voulu; boutons.forEach(nommer); films.forEach((f) => { if (f.proche) charger(f); jouer(f); }); };
    boutons.push(b); nommer(b);
    return b;
  };
  const fixe = bouton();
  fixe.classList.add('fixe');
  document.body.append(fixe);

  const films = [...document.querySelectorAll('.film')].map((boite) => {
    const coin = document.createElement('div'), sien = bouton();
    coin.className = 'coin'; coin.append(sien); boite.append(coin);
    return { boite, sien, video: null, proche: false, visible: false, attente: 0 };
  });
  const de = new Map(films.map((f) => [f.boite, f]));
  const permis = () => !calme.matches && !navigator.connection?.saveData;
  const liberer = (f) => {
    if (!f.video) return;
    clearTimeout(f.attente); f.video.pause(); f.video.removeAttribute('src'); f.video.load(); f.video.remove();
    f.video = null;
  };
  const charger = (f) => {
    if (f.video || !voulu || !permis()) return;
    const v = f.video = document.createElement('video');
    v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true');
    v.src = new URL(`${f.boite.dataset.film}-${etroit.matches ? 'p' : 'l'}.${format}.mp4`, medias);
    f.boite.append(v);
  };
  const jouer = (f) => {
    clearTimeout(f.attente);
    // En pause, de quoi reprendre reste sous la main, même là où rien n'a encore joué.
    if (!voulu && f.visible) fixe.hidden = f.sien.hidden = false;
    if (!f.video) return;
    if (!voulu || !f.visible) { f.video.pause(); return; }
    // Des voisins qui partent ensemble tireraient tous en même temps.
    f.attente = setTimeout(async () => {
      const v = f.video;
      try { await v.play(); v.classList.add('vue'); fixe.hidden = f.sien.hidden = false; } catch (e) {
        // L'iPhone en économie d'énergie attend un geste : l'affiche reste, avec le bouton pour lancer.
        if (e.name === 'NotAllowedError' && f.video === v && voulu) { voulu = false; boutons.forEach(nommer); films.forEach(jouer); }
      }
    }, f.video.classList.contains('vue') ? 0 : +f.boite.dataset.retard || 0);
  };
  const guetter = (marge, seuil, suite) => { const o = new IntersectionObserver((l) => l.forEach((e) => suite(de.get(e.target), e.isIntersecting)), { rootMargin: marge, threshold: seuil }); films.forEach((f) => o.observe(f.boite)); return o; };
  let guets = [];
  const partir = () => {
    guets.forEach((o) => o.disconnect()); films.forEach(liberer); boutons.forEach((b) => { b.hidden = true; });
    guets = permis() ? [guetter('250% 0px', 0, (f, la) => la || liberer(f)), guetter('60% 0px', 0, (f, la) => { f.proche = la; if (la) { charger(f); jouer(f); } }), guetter('0px', 0.12, (f, la) => { f.visible = la; jouer(f); })] : [];
  };
  calme.onchange = etroit.onchange = partir;
  // Après le choc du titre, qui secoue la première affiche.
  const apres = () => setTimeout(partir, 900);
  if (document.readyState === 'complete') apres(); else addEventListener('load', apres);
})();
