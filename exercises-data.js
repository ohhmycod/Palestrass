/* Illustrazioni vettoriali e guide tecniche degli esercizi di default.
   Ogni esercizio ha due fotogrammi (partenza / arrivo) disegnati in SVG. */
(function (global) {
  'use strict';

  var INK = '#223126';
  var MUTED = '#6d7d6c';
  var ACCENT = '#d97b36';
  var GREEN = '#3f6b3a';
  var GEAR = '#5b6a58';
  var BENCH = '#d6e0d1';

  function line(points, color, width) {
    return '<polyline points="' + points + '" fill="none" stroke="' + (color || INK) +
      '" stroke-width="' + (width || 5) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function seg(x1, y1, x2, y2, color, width) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
      '" stroke="' + (color || INK) + '" stroke-width="' + (width || 5) + '" stroke-linecap="round"/>';
  }

  function head(x, y) {
    return '<circle cx="' + x + '" cy="' + y + '" r="9" fill="' + INK + '"/>';
  }

  function dot(x, y, color, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4) + '" fill="' + (color || ACCENT) + '"/>';
  }

  function arrow(x1, y1, x2, y2, color) {
    var angle = Math.atan2(y2 - y1, x2 - x1);
    var size = 7;
    var ax = x2 - size * Math.cos(angle - 0.55);
    var ay = y2 - size * Math.sin(angle - 0.55);
    var bx = x2 - size * Math.cos(angle + 0.55);
    var by = y2 - size * Math.sin(angle + 0.55);
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
      '" stroke="' + (color || ACCENT) + '" stroke-width="2.6" stroke-linecap="round"/>' +
      '<polyline points="' + ax.toFixed(1) + ',' + ay.toFixed(1) + ' ' + x2 + ',' + y2 + ' ' +
      bx.toFixed(1) + ',' + by.toFixed(1) + '" fill="none" stroke="' + (color || ACCENT) +
      '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function pullupBar() {
    return seg(20, 28, 144, 28, GEAR, 5) +
      seg(20, 28, 20, 162, GEAR, 3) +
      seg(144, 28, 144, 162, GEAR, 3) +
      seg(12, 162, 36, 162, GEAR, 3) +
      seg(128, 162, 152, 162, GEAR, 3);
  }

  function parallelBars() {
    return '<rect x="14" y="100" width="24" height="6" rx="3" fill="' + GEAR + '"/>' +
      '<rect x="126" y="100" width="24" height="6" rx="3" fill="' + GEAR + '"/>' +
      seg(28, 106, 28, 162, GEAR, 4) + seg(136, 106, 136, 162, GEAR, 4);
  }

  function bench(x) {
    return '<rect x="' + x + '" y="118" width="' + (156 - x) + '" height="44" rx="6" fill="' + BENCH + '"/>' +
      seg(x, 118, 156, 118, GEAR, 4);
  }

  function frame(left, right, opts) {
    opts = opts || {};
    return '<svg class="ex-svg" viewBox="0 0 340 182" role="img" aria-label="' + (opts.label || 'Illustrazione dell\'esercizio') + '">' +
      '<rect x="0" y="0" width="164" height="182" rx="14" fill="#f1f5ef"/>' +
      '<rect x="176" y="0" width="164" height="182" rx="14" fill="#f1f5ef"/>' +
      (opts.ground !== false ? seg(10, 162, 154, 162, '#cbd6c7', 2) + seg(186, 162, 330, 162, '#cbd6c7', 2) : '') +
      '<g transform="translate(0,0)">' + left + '</g>' +
      '<g transform="translate(176,0)">' + right + '</g>' +
      arrow(169, 76, 169, 106, ACCENT) +
      '</svg>';
  }

  var ILLUSTRATIONS = {
    /* 1. Scapolar pull Up: trazione scapolare a gomiti distesi */
    scapolar: function () {
      var start = pullupBar() +
        seg(62, 28, 68, 60, INK, 5) + seg(68, 60, 74, 92, INK, 5) +
        seg(102, 28, 96, 60, INK, 5) + seg(96, 60, 90, 92, INK, 5) +
        seg(74, 92, 90, 92, INK, 4) +
        head(82, 78) +
        seg(82, 92, 82, 130, INK, 6) +
        seg(82, 130, 74, 154, INK, 5) + seg(82, 130, 90, 154, INK, 5) +
        seg(74, 154, 70, 158, INK, 4) + seg(90, 154, 94, 158, INK, 4) +
        seg(52, 92, 112, 92, '#b6c5b2', 1.5) +
        dot(74, 92, ACCENT, 4) + dot(90, 92, ACCENT, 4);
      var end = pullupBar() +
        seg(62, 28, 67, 56, INK, 5) + seg(67, 56, 72, 84, INK, 5) +
        seg(102, 28, 97, 56, INK, 5) + seg(97, 56, 92, 84, INK, 5) +
        seg(72, 84, 92, 84, INK, 4) +
        head(82, 70) +
        seg(82, 84, 82, 122, INK, 6) +
        seg(82, 122, 74, 146, INK, 5) + seg(82, 122, 90, 146, INK, 5) +
        arrow(42, 88, 42, 70, ACCENT) + arrow(122, 88, 122, 70, ACCENT) +
        dot(72, 84, GREEN, 4) + dot(92, 84, GREEN, 4) +
        seg(52, 84, 112, 84, '#b6c5b2', 1.5);
      return frame(start, end, { label: 'Scapolar Pull Up: dall\'appeso con gomiti distesi alla trazione delle scapole' });
    },

    /* 2. Elastici per raddrizzare schiena: band pull-apart */
    elastic: function () {
      var start = head(82, 44) +
        seg(82, 54, 82, 116, INK, 6) +
        seg(82, 116, 68, 160, INK, 5) + seg(82, 116, 96, 160, INK, 5) +
        seg(68, 160, 64, 161, INK, 4) + seg(96, 160, 100, 161, INK, 4) +
        seg(68, 68, 74, 86, INK, 5) + seg(74, 86, 77, 90, INK, 5) +
        seg(96, 68, 90, 86, INK, 5) + seg(90, 86, 87, 90, INK, 5) +
        seg(77, 90, 87, 90, ACCENT, 4) +
        dot(68, 68, ACCENT, 4) + dot(96, 68, ACCENT, 4);
      var end = head(82, 44) +
        seg(82, 54, 82, 116, INK, 6) +
        seg(82, 116, 68, 160, INK, 5) + seg(82, 116, 96, 160, INK, 5) +
        seg(68, 160, 64, 161, INK, 4) + seg(96, 160, 100, 161, INK, 4) +
        seg(68, 68, 46, 78, INK, 5) + seg(46, 78, 26, 86, INK, 5) +
        seg(96, 68, 118, 78, INK, 5) + seg(118, 78, 138, 86, INK, 5) +
        seg(26, 86, 138, 86, ACCENT, 3) +
        arrow(48, 100, 28, 100, ACCENT) + arrow(116, 100, 136, 100, ACCENT) +
        dot(82, 78, GREEN, 4);
      return frame(start, end, { label: 'Elastici per la schiena: dall\'elastico raccolto davanti al petto all\'apertura delle braccia' });
    },

    /* 3. Push Up declinati */
    decline: function () {
      var start = bench(110) +
        head(40, 106) +
        seg(54, 114, 96, 122, INK, 6) + seg(96, 122, 132, 118, INK, 6) +
        seg(54, 114, 42, 138, INK, 5) + seg(42, 138, 30, 160, INK, 5) +
        seg(30, 160, 24, 160, INK, 4) +
        dot(54, 114, ACCENT, 4) + dot(96, 122, ACCENT, 4);
      var end = bench(110) +
        head(36, 138) +
        seg(50, 144, 94, 144, INK, 6) + seg(94, 144, 132, 118, INK, 6) +
        seg(50, 144, 42, 153, INK, 5) + seg(42, 153, 30, 160, INK, 5) +
        seg(30, 160, 24, 160, INK, 4) +
        arrow(72, 124, 72, 140, ACCENT);
      return frame(start, end, { label: 'Push Up declinati: piedi rialzati, corpo dritto, discesa del petto' });
    },

    /* 4. Bulgarian squat */
    bulgarian: function () {
      var start = bench(104) +
        head(88, 52) +
        seg(86, 62, 78, 106, INK, 6) +
        seg(78, 106, 52, 124, INK, 5) + seg(52, 124, 44, 160, INK, 5) +
        seg(44, 160, 38, 161, INK, 4) +
        seg(78, 106, 106, 128, INK, 5) + seg(106, 128, 124, 118, INK, 5) +
        seg(86, 68, 70, 86, INK, 4) + seg(70, 86, 54, 82, INK, 4) +
        dot(52, 124, ACCENT, 4);
      var end = bench(104) +
        head(100, 94) +
        seg(98, 104, 86, 142, INK, 6) +
        seg(86, 142, 62, 130, INK, 5) + seg(62, 130, 44, 160, INK, 5) +
        seg(44, 160, 38, 161, INK, 4) +
        seg(86, 142, 110, 154, INK, 5) + seg(110, 154, 124, 118, INK, 5) +
        seg(98, 108, 80, 120, INK, 4) + seg(80, 120, 62, 112, INK, 4) +
        arrow(108, 118, 108, 138, ACCENT) +
        dot(62, 130, GREEN, 4);
      return frame(start, end, { label: 'Bulgarian squat: piede posteriore sul panca, discesa con ginocchio anteriore sopra la caviglia' });
    },

    /* 5. Trazioni */
    pullup: function () {
      var bar = seg(18, 60, 146, 60, GEAR, 5) +
        seg(18, 60, 18, 162, GEAR, 3) + seg(146, 60, 146, 162, GEAR, 3);
      var start = bar +
        seg(52, 60, 60, 92, INK, 5) + seg(60, 92, 72, 120, INK, 5) +
        seg(112, 60, 104, 92, INK, 5) + seg(104, 92, 92, 120, INK, 5) +
        head(82, 98) +
        seg(82, 112, 82, 138, INK, 6) +
        seg(82, 138, 74, 156, INK, 5) + seg(82, 138, 92, 156, INK, 5) +
        arrow(20, 118, 20, 88, ACCENT);
      var end = bar +
        seg(46, 60, 50, 84, INK, 5) + seg(50, 84, 66, 94, INK, 5) +
        seg(118, 60, 114, 84, INK, 5) + seg(114, 84, 98, 94, INK, 5) +
        head(82, 46) +
        seg(66, 94, 98, 94, INK, 4) +
        seg(82, 94, 82, 124, INK, 6) +
        seg(82, 124, 72, 144, INK, 5) + seg(72, 144, 84, 154, INK, 4) +
        arrow(20, 118, 20, 88, ACCENT) +
        dot(82, 56, GREEN, 4);
      return frame(start, end, { label: 'Trazioni: dall\'appeso al mento sopra la sbarra senza oscillazioni' });
    },

    /* 6. Dip verticali / obliqui */
    dip: function () {
      var start = parallelBars() +
        head(82, 54) +
        seg(60, 78, 104, 78, INK, 4) +
        seg(82, 78, 82, 126, INK, 6) +
        seg(60, 78, 50, 89, INK, 5) + seg(50, 89, 40, 100, INK, 5) +
        seg(104, 78, 114, 89, INK, 5) + seg(114, 89, 124, 100, INK, 5) +
        seg(82, 126, 76, 158, INK, 5) + seg(82, 126, 90, 158, INK, 5);
      var end = parallelBars() +
        head(82, 90) +
        seg(60, 110, 104, 110, INK, 4) +
        seg(82, 110, 82, 146, INK, 6) +
        seg(60, 110, 44, 104, INK, 5) + seg(44, 104, 40, 100, INK, 5) +
        seg(104, 110, 120, 104, INK, 5) + seg(120, 104, 124, 100, INK, 5) +
        seg(82, 146, 70, 158, INK, 5) + seg(82, 146, 92, 158, INK, 5) +
        arrow(82, 66, 82, 84, ACCENT) +
        dot(44, 104, ACCENT, 4) + dot(120, 104, ACCENT, 4);
      return frame(start, end, { label: 'Dip: dalle braccia distese alla discesa con gomiti a circa 90 gradi' });
    },

    /* 7. Piegamenti (push up classici) */
    pushup: function () {
      var start = head(40, 106) +
        seg(54, 114, 96, 122, INK, 6) + seg(96, 122, 140, 158, INK, 6) +
        seg(54, 114, 42, 138, INK, 5) + seg(42, 138, 32, 160, INK, 5) +
        seg(32, 160, 24, 160, INK, 4) +
        dot(54, 114, ACCENT, 4) + dot(96, 122, ACCENT, 4);
      var end = head(36, 138) +
        seg(50, 144, 94, 146, INK, 6) + seg(94, 146, 140, 158, INK, 6) +
        seg(50, 144, 42, 153, INK, 5) + seg(42, 153, 32, 160, INK, 5) +
        seg(50, 144, 58, 154, ACCENT, 3) +
        seg(32, 160, 24, 160, INK, 4) +
        arrow(74, 126, 74, 140, ACCENT);
      return frame(start, end, { label: 'Piegamenti sulle braccia: corpo allineato, gomiti a 45 gradi, petto vicino a terra' });
    },

    /* 8. Knee raises appesi */
    kneeraises: function () {
      var bar = pullupBar();
      var start = bar +
        seg(58, 28, 65, 60, INK, 5) + seg(65, 60, 72, 92, INK, 5) +
        seg(106, 28, 99, 60, INK, 5) + seg(99, 60, 92, 92, INK, 5) +
        head(82, 78) +
        seg(72, 92, 92, 92, INK, 4) +
        seg(82, 92, 82, 128, INK, 6) +
        seg(82, 128, 76, 156, INK, 5) + seg(82, 128, 90, 156, INK, 5);
      var end = bar +
        seg(58, 28, 65, 60, INK, 5) + seg(65, 60, 72, 92, INK, 5) +
        seg(106, 28, 99, 60, INK, 5) + seg(99, 60, 92, 92, INK, 5) +
        head(80, 78) +
        seg(72, 92, 92, 92, INK, 4) +
        seg(82, 92, 84, 124, INK, 6) +
        seg(84, 124, 58, 112, INK, 5) + seg(58, 112, 58, 138, INK, 5) +
        seg(84, 124, 88, 140, INK, 4) +
        arrow(108, 136, 94, 118, ACCENT) +
        dot(84, 124, ACCENT, 4);
      return frame(start, end, { label: 'Knee raises appesi: dalle gambe distese al sollevamento delle ginocchia con bacino arrotolato' });
    },

    /* 9. Diamond Push Up */
    diamond: function () {
      var start = head(40, 106) +
        seg(54, 114, 96, 122, INK, 6) + seg(96, 122, 140, 158, INK, 6) +
        seg(54, 114, 62, 140, INK, 5) + seg(62, 140, 76, 158, INK, 5) +
        '<polyline points="68,162 76,154 84,162" fill="none" stroke="' + ACCENT + '" stroke-width="3" stroke-linejoin="round"/>' +
        dot(54, 114, ACCENT, 4);
      var end = head(36, 138) +
        seg(50, 144, 94, 146, INK, 6) + seg(94, 146, 140, 158, INK, 6) +
        seg(50, 144, 56, 154, INK, 5) + seg(56, 154, 76, 158, INK, 5) +
        '<polyline points="68,162 76,154 84,162" fill="none" stroke="' + ACCENT + '" stroke-width="3" stroke-linejoin="round"/>' +
        arrow(20, 122, 20, 140, ACCENT);
      return frame(start, end, { label: 'Diamond Push Up: mani a rombo sotto il petto, gomiti vicini alle costole' });
    },

    /* Illustrazione generica per esercizi personalizzati */
    generic: function () {
      var start = head(82, 50) +
        seg(82, 60, 82, 116, INK, 6) +
        seg(82, 116, 68, 160, INK, 5) + seg(82, 116, 96, 160, INK, 5) +
        seg(68, 68, 48, 90, INK, 5) + seg(96, 68, 116, 90, INK, 5);
      var end = head(82, 46) +
        seg(82, 56, 82, 112, INK, 6) +
        seg(82, 112, 64, 156, INK, 5) + seg(82, 112, 100, 156, INK, 5) +
        seg(68, 62, 42, 78, ACCENT, 5) + seg(96, 62, 122, 78, ACCENT, 5) +
        arrow(28, 108, 28, 88, ACCENT);
      return frame(start, end, { label: 'Schema illustrativo generico per un esercizio personalizzato' });
    }
  };

  var DEFAULT_EXERCISES = [
    {
      id: 'ex-scapolar',
      name: 'Scapolar pull Up',
      sets: 3,
      guide: 'scapolar',
      muscles: 'Trapezio inferiore, romboidi, stabilizzatori delle scapole',
      intro: 'Dalla posizione appesa alla sbarra, abbassi le spalle senza piegare i gomiti: è il movimento che attiva la stabilità della spalla e protegge le trazioni.',
      tips: [
        'Apprenditi con presa pronata (palmi in avanti), mani poco più larghe delle spalle.',
        'Mantieni i gomiti completamente distesi per tutta la ripetizione: lavorano solo le scapole.',
        'Pensa di «portare le spalle nelle tasche dei pantaloni», non di tirare con le braccia.',
        'Scendi in modo controllato fino all\'appeso totale, senza lasciarti cadere.'
      ],
      errors: [
        'Piegare i gomiti: diventa una trazione parziale e perdi il lavoro scapolare.',
        'Inarcare la schiena o dondolarsi per prendere slancio.',
        'Svolgere il movimento in fretta senza controllo nella fase di ritorno.'
      ]
    },
    {
      id: 'ex-elastic',
      name: 'Esercizio con elastici per raddrizzare schiena',
      sets: 3,
      guide: 'elastic',
      muscles: 'Romboidi, trapezio medio, deltoidi posteriori, postura',
      intro: 'Apertura con elastico (band pull-apart) per contrastare la postura curva davanti allo schermo e riequilibrare la cintura scapolare.',
      tips: [
        'Stai dritto, petto aperto e mento parallelo al terreno: non piegare la testa per seguire l\'elastico.',
        'Tieni le braccia tese e apri portando le mani all\'altezza dello sterno o delle clavicole.',
        'Stringi le scapole verso la colonna per 1 secondo nel punto massimo dell\'apertura.',
        'Scegli un elastico leggero: la postura conta più della resistenza.'
      ],
      errors: [
        'Alzare le spalle verso le orecchie invece di abbassarle e arretrarle.',
        'Piegare i gomiti o ruotare il busto per «rubare» movimento.',
        'Fare troppe ripetizioni con un elastico troppo rigido, compensando con la nuca.'
      ]
    },
    {
      id: 'ex-decline',
      name: 'Push Up declinati',
      sets: 3,
      guide: 'decline',
      muscles: 'Petto alto (clavicolare), tricipiti, deltoidi anteriori, core',
      intro: 'Piegamenti con i piedi su un rialzo: inclinazione che carica maggiormente la parte alta del petto e le spalle.',
      tips: [
        'Appoggia le mani a terra poco più larghe delle spalle, con i polsi sotto le spalle.',
        'Mantieni testa, bacino e talloni allineati: il corpo deve formare una linea unica in discesa.',
        'Scendi fino a sfiorare terra con il petto, con i gomiti a circa 45° rispetto al busto.',
        'Rialzo moderato (20–40 cm): più è alto, più difficile è mantenere il core stabile.'
      ],
      errors: [
        'Lasciare il bacino afflosciato o sollevarlo troppo: perde il lavoro del core e stressa la lombare.',
        'Gomiti troppo aperti a «T»: aumenta il rischio di irritazione alla spalla.',
        'Scendere solo di metà corsa o appoggiare le ginocchia a terra.'
      ]
    },
    {
      id: 'ex-bulgarian',
      name: 'Bulgarian squat',
      sets: 3,
      guide: 'bulgarian',
      muscles: 'Quadricipiti, glutei, stabilizzatori dell\'anca',
      intro: 'Affondo bulgaro con il piede posteriore su un appoggio: ottimo per forza unilateralmente e equilibrio senza caricare la schiena come uno squat con carico.',
      tips: [
        'Posiziona il piede posteriore (caviglia o punta) su un appoggio all\'altezza del ginocchio, non troppo alto.',
        'Fai un passo avanti abbastanza ampio: in basso il ginocchio della gamba anteriore deve restare sopra la caviglia.',
        'Inclina leggermente il busto in avanti per coinvolgere il gluteo, mantenendo la schiena neutra.',
        'Spingi tallone e avampiede della gamba anteriore per risalire, senza buttarti indietro.'
      ],
      errors: [
        'Ginocchio anteriore che crolla verso l\'interno: controlla l\'allineamento con la punta del piede.',
        'Appoggio posteriore troppo distante o troppo alto: fa perdere equilibrio e carica il ginocchio.',
        'Scendere con il bacino di lato o svoltare il tronco per compensare.'
      ]
    },
    {
      id: 'ex-pullup',
      name: 'Trazioni',
      sets: 3,
      guide: 'pullup',
      muscles: 'Dorsali larghi, bicipiti, trapezio inferiore, avambracci',
      intro: 'Trazione completa alla sbarra: dal braccio disteso al mento sopra la sbarra, con il controllo del peso del corpo.',
      tips: [
        'Inizia ogni ripetizione dall\'appeso completo, con le scapole attive (non «cadute»).',
        'Tira pensando di portare i gomiti verso le costole, non il mento verso la sbarra.',
        'Superata la sbarra con il mento, scendi lentamente fino a estendere di nuovo le braccia.',
        'Se non arrivi al mento, usa un elastico di supporto o lavora prima sugli scapolar pull Up.'
      ],
      errors: [
        'Dondolarsi o dare strappi con la schiena (kipping) senza controllo: rischio per spalle e lombare.',
        'Tirare solo fino al mento «di scorcio» con il collo in avanti.',
        'Lasciarsi ricadere in basso: il controllo eccentricamente è parte dell\'esercizio.'
      ]
    },
    {
      id: 'ex-dip',
      name: 'Dip verticali/obliqui',
      sets: 3,
      guide: 'dip',
      muscles: 'Tricipiti, petto inferiore, deltoidi anteriori',
      intro: 'Dip su parallele: variante verticale più tricipiti, o con leggera inclinazione in avanti per coinvolgere il petto.',
      tips: [
        'Mani ben salde sulle parallele, spalle sopra i polsi e gomiti vicini al corpo.',
        'Scendi fino a circa 90° di flessione del gomito (o finché la spalla resta comoda), senza scendere oltre.',
        'Per la variante obliqua inclina il busto leggermente in avanti senza incurvare la schiena.',
        'Spingi uniformemente su entrambe le braccia, mantenendo il bacino stabile.'
      ],
      errors: [
        'Scendere troppo in basso: è il principale motivo di dolori anteriori alla spalla.',
        'Gomiti che si aprono verso l\'esterno durante la discesa.',
        'Dondolare le gambe o sospingerti con lo slancio invece che con la forza.'
      ]
    },
    {
      id: 'ex-pushup',
      name: 'Piegamenti',
      sets: 3,
      guide: 'pushup',
      muscles: 'Petto, tricipiti, deltoidi anteriori, core',
      intro: 'Piegamenti classici a terra: esercizio base per la spinta, da eseguire con corpo rigido e ampiezza completa.',
      tips: [
        'Mani appoggiate sotto le spalle, dita in avanti, piedi uniti o poco distanti.',
        'Contrai addominali e glutei: dall\'alto alla discesa il corpo resta una tavola.',
        'Gomiti a circa 45°: scendi finché il petto sfiora il terreno, poi spingi fino a braccia tese.',
        'Se la posizione completa è troppo faticosa, appoggia le ginocchia mantenendo il bacino allineato.'
      ],
      errors: [
        'Abbassare la testa o inarcare la lombare per «arrivare» a terra.',
        'Gomiti completamente aperti lateralmente: sovraccarica l\'articolazione della spalla.',
        'Fare ripetizioni parziali e rapide senza controllare la risalita.'
      ]
    },
    {
      id: 'ex-knee',
      name: 'Knee raises',
      sets: 3,
      guide: 'kneeraises',
      muscles: 'Addominali, flessori dell\'anca, presa',
      intro: 'Sollevamento delle ginocchia appesi alla sbarra: lavoro addominale con controllo del bacino, senza slancio.',
      tips: [
        'Parti dall\'appeso con braccia distese e spalle attive.',
        'Arrotola leggermente il bacino verso di te (retroversione) prima di salire: così lavorano gli addominali, non solo i flessori.',
        'Porta le ginocchia verso il petto in modo controllato, poi ridiscendi lentamente.',
        'Se senti tirare la lombare, riduci l\'ampiezza del movimento e rallenta.'
      ],
      errors: [
        'Dondolarsi avanti e indietro per portare le ginocchia su: annulla il lavoro addominale.',
        'Inarcare la schiena e lasciare il bacino «penzolare» durante la salita.',
        'Tenere le gambe completamente tese e rigide se non hai ancora abbastanza controllo.']
    },
    {
      id: 'ex-diamond',
      name: 'Diamond Push Up',
      sets: 3,
      guide: 'diamond',
      muscles: 'Tricipiti, parte interna del petto, core',
      intro: 'Piegamento a mani ravvicinate a rombo: variante che sposta il carico sui tricipiti e sulla parte mediale del petto.',
      tips: [
        'Metti le mani a terra sotto il centro del petto, pollici e indici a formare un rombo.',
        'Mantieni i gomiti vicini alle costole per tutta la discesa, senza aprirli.',
        'Corpo dritto come nel piegamento classico, petto che scende verso le mani.',
        'Se i polsi o i gomiti soffrono, allarga leggermente le mani: la tecnica viene prima della forma perfetta.'
      ],
      errors: [
        'Aprire i gomiti lateralmente: perde lo stimolo sui tricipiti e stressa le spalle.',
        'Portare le mani troppo avanti rispetto al petto, facendo ruotare le spalle.',
        'Scendere con la testa in basso o il bacino sollevato.'
      ]
    },
    {
      id: 'ex-australian',
      name: 'Australian pull-up',
      sets: 3,
      guide: 'generic',
      muscles: 'Dorsali larghi, trapezio medio, romboidi, bicipiti',
      intro: 'Trazione orizzontale a corpo inclinato sotto una sbarra bassa: porta il petto verso la sbarra mantenendo il corpo in linea.',
      tips: [
        'Afferra la sbarra con palmi pronati (o neutri) leggermente più larghi delle spalle.',
        'Mantieni testa, bacino e gambe allineati: più sei orizzontale, più è difficile.',
        'Porta il petto a toccare la sbarra contraendo le scapole, poi ridiscendi controllando.',
        'Regola la distanza dei piedi per trovare il carico adatto senza sforzare la schiena.'
      ],
      errors: [
        'Piegare i gomiti prima di aver attivato la schiena alta, trasformando il movimento in un sollevamento di braccia.',
        'Lasciare cadere il bacino o inarcare la zona lombare.',
        'Scendere di scatto senza controllo eccentrico.'
      ]
    },
    {
      id: 'ex-plank',
      name: 'Plank',
      sets: 3,
      guide: 'generic',
      unit: 's',
      muscles: 'Core, addominali, obliqui, spalle, glutei',
      intro: 'Isometrica in appoggio sugli avambracci: il valore registrato indica i secondi di permanenza nella posizione.',
      tips: [
        'Appoggia avambracci e punte dei piedi, con i gomiti sotto le spalle.',
        'Contrai addominali e glutei per mantenere una linea retta da capo a talloni.',
        'Respira in modo regolare senza trattenere il fiato.',
        'Fermati quando la tecnica inizia a cedere: meglio meno secondi ben eseguiti.'
      ],
      errors: [
        'Lasciare il bacino troppo basso (lordosi) o troppo alto a «V».',
        'Sollevare le spalle verso le orecchie o tenere il collo teso.',
        'Ruotare il capo invece di mantenere il collo neutro.'
      ]
    }
  ];

  global.ALLENAMENTI_DATA = {
    DEFAULT_EXERCISES: DEFAULT_EXERCISES,
    ILLUSTRATIONS: ILLUSTRATIONS,
    getIllustration: function (key) {
      return (ILLUSTRATIONS[key] || ILLUSTRATIONS.generic)();
    }
  };
})(window);
