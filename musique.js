// Le thème du jeu, coupé au départ : rien ne se charge avant que le visiteur le lance.
(() => {
  const bouton = document.querySelector('.musique');
  if (!bouton || !window.AudioContext) return;
  const adresse = new URL('medias/theme.mp3', document.currentScript.src);
  // En secondes : arrivé à FIN, le morceau reprend à REPRISE. Le fichier contient le même passage aux deux endroits.
  const REPRISE = 39.59581, FIN = REPRISE + 3168265 / 48000;
  const FORCE = 0.7, FONDU = 0.9, CLE = 'botmess-musique';
  let son, volume, piste, voulue = false, prete = false, coupure = 0;

  // Le choix reste dans ce navigateur ; il peut refuser de le garder.
  const retenue = () => { try { return localStorage.getItem(CLE) === 'oui'; } catch { return false; } };
  let garde = retenue();
  const retenir = () => {
    try {
      if (voulue) localStorage.setItem(CLE, 'oui');
      else localStorage.removeItem(CLE);
      garde = voulue;
    } catch { garde = false; }
  };

  // Une fois lancée, le bouton suit la page, même après une coupure, jusqu'au retour en haut.
  let enHaut = true;
  const montrer = () => { bouton.setAttribute('aria-pressed', voulue); bouton.classList.toggle('suit', !enHaut && (voulue || bouton.classList.contains('suit'))); };
  new IntersectionObserver((l) => { enHaut = l.at(-1).isIntersecting; montrer(); }).observe(document.querySelector('.entete'));

  // Calculée ici : Firefox ne dit pas où en est un fondu.
  let rampe = { de: 0, a: 0, debut: 0 };
  const monter = (but) => {
    const t = son.currentTime, g = volume.gain;
    const force = rampe.de + (rampe.a - rampe.de) * Math.min(1, (t - rampe.debut) / FONDU);
    rampe = { de: force, a: but, debut: t };
    g.cancelScheduledValues(t); g.setValueAtTime(force, t); g.linearRampToValueAtTime(but, t + FONDU);
  };
  const endormir = () => { son?.suspend().catch(() => {}); };
  const eveiller = () => { if (voulue && !document.hidden && son.state !== 'running') son.resume().catch(() => {}); };
  const ouvrir = () => {
    son = new AudioContext(); son.onstatechange = eveiller;
    volume = son.createGain(); volume.gain.value = 0; volume.connect(son.destination);
  };
  const charger = async () => {
    if (!son) ouvrir();
    eveiller();
    const reponse = await fetch(adresse);
    if (!reponse.ok) throw new Error(reponse.status);
    const source = son.createBufferSource();
    source.buffer = await son.decodeAudioData(await reponse.arrayBuffer());
    source.loop = true; source.loopStart = REPRISE; source.loopEnd = FIN;
    source.connect(volume); source.start(); prete = true;
  };
  const renoncer = () => { piste = null; voulue = false; montrer(); retenir(); endormir(); };

  // À appeler pendant un geste : sans lui, le navigateur refuse le son.
  const lancer = () => {
    voulue = true; clearTimeout(coupure); montrer();
    bouton.classList.add('charge');
    if (piste) eveiller();
    piste ??= charger();
    piste.then(() => { if (voulue) monter(FORCE); }).catch(renoncer).finally(() => bouton.classList.remove('charge'));
  };
  const couper = () => {
    voulue = false; montrer(); monter(0);
    coupure = setTimeout(endormir, FONDU * 1000 + 100);
  };

  // Lancée à la visite d'avant, elle attend le premier geste, où qu'il soit.
  const GESTES = ['pointerup', 'keydown'];
  const oublier = () => GESTES.forEach((g) => removeEventListener(g, premier));
  const premier = (e) => {
    if (e.target.closest?.('a, .musique') || navigator.userActivation?.isActive === false) return;
    oublier(); lancer();
  };
  if (retenue()) GESTES.forEach((g) => addEventListener(g, premier));

  bouton.onclick = () => {
    oublier();
    // Interrompue par un appel, elle est voulue mais muette : l'appui la relance.
    if (voulue && !(prete && son.state !== 'running')) couper(); else lancer();
    retenir();
  };
  const revenir = () => {
    if (!son) return;
    // Coupée entre-temps depuis une autre page du site : elle ne repart pas.
    if (garde && !retenue()) { voulue = garde = false; monter(0); endormir(); montrer(); }
    eveiller();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) endormir(); else revenir(); });
  addEventListener('pageshow', (e) => { if (e.persisted) revenir(); });
  bouton.hidden = false;
})();
