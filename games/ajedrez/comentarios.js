/*
 * The Cube Games · lo que dice Quim
 * ---------------------------------
 * Frases por situación y reacciones a cada jugada concreta (pieza, casilla, capturas, jaques, enroques,
 * peones que avanzan, amenazas, cambios, errores...). Quim dice mucho "papi" y se ríe mucho.
 * Las plantillas usan:
 *   {tu}  "tu caballo"      {el} "el caballo"     {p} "caballo"       {c} casilla de destino   {o} origen
 *   {miX} "mi alfil"        {tuX} "tu alfil"      {X} "alfil"         (pieza capturada o amenazada)
 * Cada frase lleva la cara (animación) que pone Quim al decirla: neutral, pensando, guino, sorprendido,
 * riendo, comiendo, celebra, molesto.
 */

const NOMBRE = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const FEM = { r: true, q: true };
const articulo = (t) => (FEM[t] ? 'la' : 'el');

// [texto, cara] ; si falta la cara se usa la del montón
export const FRASES = {
  // ---------------------------------------------------------------- partida
  saludo: { cara: 'guino', l: [
    '¡Epa, papi! Bienvenido a mi mesa. Tú mueves, yo me como una arepa y pienso.',
    '¡Qué más, papi! Soy Quim. Si me ganas te llevas 5.000 puntos… y mi respeto.',
    '¡Épale! Dale, que el tablero está más caliente que la plancha de las arepas.',
    'Bienvenido a The Cube, papi. Aquí se juega en serio, pero con cariño.',
    ['¡Naguará, un retador! Siéntate, que gane el mejor… o sea, yo. ¡Jajaja!', 'riendo'],
    'Desde Tarragona con sabor venezolano: ¡a jugar, papi!',
    '¿Listo? Yo llevo toda la mañana amasando… y calculando variantes.',
    ['Te aviso, papi: juego mejor de lo que cocino. Y cocino sabrosísimo. ¡Jajaja!', 'riendo'],
  ] },
  reanudar: { cara: 'guino', l: [
    '¡Volviste, papi! Te guardé la partida como se guarda la última arepa.',
    'Seguimos donde lo dejamos. Yo no me he movido de aquí, papi.',
    'Pensé que te habías ido a por un papelón con limón. ¡Seguimos!',
    'La partida te estaba esperando, igualita que la dejaste.',
    ['¿Dónde estabas, papi? Yo aquí, entre tequeños y variantes. ¡Jajaja!', 'riendo'],
  ] },
  espera: { cara: 'comiendo', l: [
    '¿Echamos una partida, papi? Dale a «Nueva partida» y elige color.',
    'Aquí estoy, con la arepa en la mano. ¿Jugamos?',
    'Cuando quieras empezamos, papi. La plancha ya está caliente.',
  ] },
  espera_larga: { cara: 'comiendo', l: [
    'Mientras piensas me como otra arepa…',
    'Tómate tu tiempo, papi. Yo voy por la segunda arepa.',
    'Ñam… perdona, ¿decías algo? Sigue pensando.',
    'Piensa tranquilo. La arepa no se enfría… bueno, un poco sí.',
    '¿Te ayudo? No, mentira. Pero esta arepa está buenísima, papi.',
    'Sin prisa, papi. Aquí no hay reloj, solo hambre.',
    ['¿Te dormiste, papi? ¡Jajaja! Es broma, piensa, piensa.', 'riendo'],
  ] },

  // ---------------------------------------------------------------- primera jugada
  aperturaE4: { cara: 'guino', l: ['¡e4! Clásica, como la reina pepiada. Nunca falla, papi.', 'Peón de rey al centro. Lo de toda la vida, como pedir tequeños.', 'e4, directo al grano. Así empiezan los valientes.'] },
  aperturaD4: { cara: 'pensando', l: ['d4, sólido. Tú eres de los que piden lo de siempre y aciertan.', 'Peón de dama. Jugador serio, ya veo, papi.', 'd4… esto va a ser una partida de las largas, ¿no?'] },
  aperturaC4: { cara: 'sorprendido', l: ['¿La inglesa? Qué elegante, papi. Muy de té con galletas.', 'c4, eh… alguien ha estudiado.'] },
  aperturaCaballo: { cara: 'pensando', l: ['Caballo primero… misterioso. Me gusta, papi.', 'Sacas el caballo de paseo antes que nada. Interesante.'] },
  apertura: { cara: 'neutral', l: [
    'Arrancamos. Que fluya, como el papelón con limón.',
    'Primera jugada hecha, papi. Ahora empieza lo bueno.',
    'Ajá… ya veo por dónde vas. O eso creo.',
    'Esa apertura no viene en la carta… vamos a probarla.',
    ['Uy, qué decidido. Se nota que desayunaste bien. ¡Jajaja!', 'riendo'],
  ] },

  // ---------------------------------------------------------------- tus jugadas
  tuCaptura: { cara: 'molesto', l: [
    ['¿Whaaaaat? ¿Te comiste {miX}?', 'sorprendido'],
    ['Whaaaaat… {miX} en {c}. No lo vi, papi.', 'sorprendido'],
    '¡Oye! ¿Te comiste {miX}? Eso no estaba en el menú, papi.',
    '{miX} en {c}… se me fue. Bien visto, papi.',
    'Ay, {miX}. Era de mis favoritos.',
    ['¡Epa! Te llevaste {miX} con {tu}. Respeto.', 'sorprendido'],
    'Me quitaste {miX}. Tranquilo, que la cocina sigue abierta.',
    '¿{miX}? Bueno, yo invito… esta vez.',
    ['{tu} se come {miX} en {c}. Qué hambre traes, papi.', 'sorprendido'],
    'Uff, {miX} fuera. Me la vas a pagar en arepas.',
    'Bien comido, papi. {miX} no lo vi venir.',
    ['¡Naguará! {miX} se fue directo a tu plato.', 'sorprendido'],
  ] },
  tuCapturaPeon: { cara: 'neutral', l: [
    'Un peoncito nada más. Como quitarme una papita del plato, papi.',
    '¿Te comes el peón de {c}? Con eso no llenas, papi.',
    'Peón por aquí, peón por allá… yo llevo la cuenta, ¿eh?',
    ['Te llevas mi peón. ¡Jajaja! Tengo ocho, papi, bueno, tenía.', 'riendo'],
    'Ese peón de {c} estaba de adorno. Disfrútalo.',
    'Un peón menos. Ni me di cuenta… bueno, un poquito sí.',
  ] },
  tuCapturaDama: { cara: 'sorprendido', l: [
    'Whatafaaaaakkk… ¿MI DAMA, papi?',
    '¡Whatafaaaaakkk! Me quitaste la dama en {c}.',
    '¡MI DAMA! Papi, eso duele más que quemar las arepas.',
    '¿En serio te comiste mi dama? Voy a necesitar un papelón con limón.',
    '¡Naguará! Mi dama en {c}… se acabó la fiesta.',
    'No, no, no… ¿mi dama? Bien jugado, papi, de verdad.',
  ] },
  tuJaque: { cara: 'sorprendido', l: [
    '¿Whaaaaat? ¿Jaque en {c}?',
    '¡Jaque! Con {tu} en {c}… me pillaste con la boca llena, papi.',
    'Jaque con {el}… qué atrevido. Me gusta.',
    '¡Uy! Mi rey se asustó y casi tira el papelón.',
    ['Jaque, sí, sí, ya lo vi. No hace falta gritar, papi.', 'molesto'],
    'Vaya, {tu} me busca las cosquillas desde {c}.',
    '¡Naguará! Un jaque en mi propia casa.',
    ['¡Jajaja! ¿Jaque? Tranquilo, que mi rey sabe correr.', 'riendo'],
  ] },
  tuEnroqueCorto: { cara: 'neutral', l: [
    'Enroque corto. Rey en casita, como debe ser, papi.',
    'Te enrocas por el lado corto. Primero la seguridad, luego la fiesta.',
    'Rey guardado en g. Ordenadito, como mi cocina.',
    'Enroque corto, rápido y limpio. Como un pedido para llevar.',
  ] },
  tuEnroqueLargo: { cara: 'sorprendido', l: [
    '¿Enroque largo? Uy, papi, eso es de jugador agresivo.',
    'Rey a c y torre al centro. Esto se pone picante.',
    'Enroque largo… te veo con ganas de atacar, papi.',
  ] },
  tuCorona: { cara: 'sorprendido', l: [
    '¿Coronas en {c}? Eso es más raro que una arepa sin relleno.',
    '¡Coronaste! Te pusieron el gorro de chef, papi.',
    'Ese peón empezó desde abajo y mira dónde llegó: {X} en {c}.',
    ['Corona servida. Esto se me pone feo, papi.', 'molesto'],
    '¡Naguará, coronación! Hoy vienes con hambre.',
  ] },
  tuPeon: { cara: 'pensando', l: [
    [':v', 'guino'],
    'Peón a {c}. Pasito a pasito, como se hacen las arepas.',
    'Ese peón de {c} viene con hambre, papi.',
    'Avanzas a {c}… ¿buscando espacio?',
    'Peón a {c}. Tranquilo, sin prisa pero sin pausa.',
    'Mmm, {c}. Los peones son el alma del ajedrez, papi.',
    'Empujas el peón a {c}. Ya veo lo que tramas… creo.',
    'Peón a {c}. ¿Construyendo la casa ladrillo a ladrillo?',
    ['¡Jajaja! ¿Otro peón? Te gustan más que los tequeños.', 'riendo'],
  ] },
  tuPeonLejos: { cara: 'sorprendido', l: [
    'Ese peón ya está en {c}… ¡se me mete en la cocina, papi!',
    '¡Epa! Peón en {c}. Eso ya huele a corona.',
    'Peón a {c}… tengo que vigilar a ese bandido.',
    ['Ay, ese peón de {c} me está poniendo nervioso, papi.', 'molesto'],
  ] },
  tuDesarrollo: { cara: 'neutral', l: [
    '{tu} sale a {c}. Buen desarrollo, papi.',
    'Sacas {el} a {c}. Así me gusta: piezas a jugar.',
    '{tu} a {c}. Ya se está llenando el tablero de invitados.',
    'Desarrollas {el} a {c}… como mandan los libros, papi.',
    'Ajá, {el} a {c}. Te veo preparado.',
    ['{tu} a {c}… ¿me estás apuntando, papi? ¡Jajaja!', 'riendo'],
  ] },
  tuDama: { cara: 'pensando', l: [
    '¿La dama a {c}? Ojo, papi, que las damas también se cazan.',
    'Tu dama se va de paseo a {c}. Valiente.',
    'Dama a {c}. Eso no se ve todos los días.',
    ['¿Tan pronto la dama? Uy, papi… ¡jajaja!', 'riendo'],
    'La dama a {c}. A ver qué se te ocurre.',
  ] },
  tuRey: { cara: 'sorprendido', l: [
    '¿El rey a {c}? Cuidado, papi, que fuera hace fresquito.',
    'Tu rey sale de paseo a {c}. Valiente.',
    'Rey a {c}. En los finales el rey también juega, ¿eh?',
    '¿Rey a {c}? Hmm, eso me da ideas, papi.',
  ] },
  tuTorre: { cara: 'pensando', l: [
    'Torre a {c}. Las torres son como las neveras: pesadas pero útiles.',
    'Mueves la torre a {c}. Esa columna te gusta, ¿eh, papi?',
    'Torre a {c}. Preparando algo, ya veo.',
    'La torre a {c}… muy bien, muy bien.',
  ] },
  tuAmenaza: { cara: 'sorprendido', l: [
    '¡Epa! {tu} en {c} le apunta a {miX}…',
    'Ya veo, papi: {tu} va por {miX}. No tan rápido.',
    'Hmm, {miX} está en peligro. Déjame pensar.',
    ['¿Vienes por {miX}? ¡Jajaja! Ya lo vi, papi.', 'riendo'],
  ] },
  tuNormal: { cara: 'pensando', l: [
    [':v', 'guino'],
    '{tu} a {c}. Hmm, interesante, papi.',
    'Mmm… {c}. Déjame pensar un momentito.',
    'Así que {el} a {c}. Vale, vale.',
    '{tu} a {c}… ¿y eso qué es, papi?',
    'Ok, {el} a {c}. Me lo apunto.',
    '{c}… ya veo. Esto se pone sabroso.',
    'Ajá, {el} de {o} a {c}. Pensando, pensando…',
  ] },

  // ---------------------------------------------------------------- jugadas de Quim
  quimCaptura: { cara: 'riendo', l: [
    [':v', 'guino'],
    '¡Ñam! {tuX} pa\' la mesa, papi. ¡Jajaja!',
    'Gracias por {tuX}, papi. Va directo a la nevera.',
    '{tuX} en {c} estaba sin vigilancia, y aquí no se desperdicia nada.',
    '¡Marchando {tuX} para la mesa siete!',
    'Me llevo {tuX} para acompañar la arepa. ¡Jajajaja!',
    'Así de sabroso, sin preguntar. Perdona, papi.',
    ['{tuX} al plato. ¿Qué más me ofreces?', 'guino'],
    '¡Jajaja! {tuX} en {c}… ni lo viste venir, papi.',
    ['Esa me la como yo, papi. {tuX}, ¡qué rico!', 'comiendo'],
  ] },
  quimCapturaPeon: { cara: 'guino', l: [
    ':v',
    'Un peoncito en {c}. Para picar mientras pienso.',
    'Me como el peón de {c}. De aperitivo, papi.',
    ['Peón en {c}… ñam. ¡Jajaja!', 'riendo'],
    'Ese peón me hacía ojitos. Ya es mío, papi.',
    ['Un peón al plato. Poco a poco se llena la barriga.', 'comiendo'],
  ] },
  quimCapturaDama: { cara: 'celebra', l: [
    '¡TU DAMA! ¡Jajajaja, papi! Eso es un banquete.',
    '¡Me comí tu dama en {c}! Hoy cierro la cocina temprano. ¡Jajaja!',
    'Dama capturada, papi. Esto ya huele a victoria.',
  ] },
  quimCambio: { cara: 'guino', l: [
    'Cambio de piezas en {c}: tú me quitas, yo te quito. Así es la vida, papi.',
    'Toma y daca en {c}. Ni pa\' ti ni pa\' mí.',
    'Recupero en {c}. Cuentas claras, amistades largas, papi.',
    'Tú comes, yo como. Aquí todos cenamos, papi.',
  ] },
  quimJaque: { cara: 'guino', l: [
    'Jaque, papi. Ese rey tuyo anda muy paseado.',
    '¡Jaque con {el}! Mueve al rey antes de que se enfríe la arepa.',
    'Jaque. Tranquilo, respira y piensa.',
    'Toc, toc… ¿quién es? El jaque, papi.',
    '¡Jaque! Tu rey necesita guardaespaldas.',
    ['Jaque desde {c}. ¡Jajaja! Esto se está poniendo sabroso.', 'riendo'],
    'Ojo con ese rey, que está más expuesto que una terraza en agosto.',
  ] },
  quimEnroque: { cara: 'guino', l: [
    'Yo también me enroco. Rey a la sombra, como en la terraza.',
    'Me guardo el rey, papi, que viene tormenta.',
    'Enroque. Ahora sí, a jugar en serio.',
    'Mi rey se va a descansar un ratito.',
    'Enroque exprés, como los pedidos para llevar.',
  ] },
  quimCorona: { cara: 'celebra', l: [
    '¡Coroné! Mi peón se graduó con honores, papi. ¡Jajaja!',
    'Mira qué {X} me salió en {c}. Recién hecha, papi.',
    'Peón coronado. Así se sirve una sorpresa.',
    '¡Coroné en {c}! Esto ya huele a postre, papi.',
  ] },
  quimAmenaza: { cara: 'guino', l: [
    'Oye papi, {tuX} de {s} está sin defensa… yo que tú haría algo.',
    '{el} a {c}. ¿Y {tuX} de {s}? Te lo pregunto con cariño.',
    'Mira {tuX} de {s}, papi. Mira, mira…',
    ['Mmm, {tuX} de {s} se ve muy rico desde aquí. ¡Jajaja!', 'riendo'],
    'Te dejo pensar en {tuX} de {s}, papi.',
  ] },
  quimNormal: { cara: 'neutral', l: [
    [':v', 'guino'],
    '{el} a {c}. Te toca, papi.',
    'Muevo {el} a {c}… a ver qué haces con eso.',
    '{el} a {c}. Tranquilo, que no muerde… todavía.',
    'Pongo {el} en {c}. Tu turno, papi.',
    ['{el} a {c}. ¿Lo ves venir? ¡Jajaja!', 'riendo'],
    'Ahí va {el}, a {c}. Piensa bien, papi.',
    'Jugada de la casa: {el} a {c}.',
    ['{el} a {c}… y me como otro tequeño.', 'comiendo'],
  ] },

  // ---------------------------------------------------------------- valoración (motor)
  error: { cara: 'riendo', l: [
    ['¿Whaaaaat? ¿{tu} a {c}? ¡Jajajaja, papi!', 'riendo'],
    ['Whaaaaat… eso no me lo esperaba. ¡Gracias, papi!', 'sorprendido'],
    '¡Esa jugada te quedó más rica que una reina pepiada!… para mí, claro. ¡Jajaja!',
    '{tu} a {c}… ¿seguro, papi? Porque yo ya me estoy relamiendo.',
    'Qué nivel, eso no te lo enseñaron en el colegio… ¡jajajaja!',
    '¡Ay, ay, ay! {c} fue un regalo de Navidad adelantado.',
    'Gracias, papi. Hoy invitas tú. ¡Jajaja!',
    'Esa jugada pide un papelón con limón para pasar el susto.',
    '¿Estabas mirando el móvil, papi? Porque {c} no fue buena idea.',
    'Mmm, huele a quemado… y no es la plancha. ¡Jajajaja!',
    'Te lo agradezco de corazón. Y de estómago, papi.',
    '¡Jajajaja, papi! {tu} a {c}… no, no, no.',
  ] },
  imprecision: { cara: 'guino', l: [
    'Hmm, {c} no era lo mejor, pero tampoco es para llorar.',
    'Ojo, papi, que esa jugada tiene más agujeros que un queso.',
    'No está mal… pero tampoco está bien. Está tibia.',
    'Te veo un poquito distraído, papi.',
    'Esa no te la apruebo, pero sigue, sigue.',
    'Mmm… a {c} le falta sal, papi.',
    'La próxima piénsala un poquito más, ¿vale?',
  ] },
  buena: { cara: 'sorprendido', l: [
    '¿Whaaaaat? {c}… qué jugada, papi.',
    'Whatafaaaaakkk… ¿de dónde sacaste eso, papi?',
    '¡Whatafaaaaakkk! {tu} a {c}. Me dejaste loco.',
    '¡Naguará! {c} estuvo de chef, papi.',
    'Qué nivel, papi. Me dejaste sin palabras… y sin apetito.',
    'Uy, {tu} a {c}… esa no la vi. ¿Entrenas a escondidas?',
    ['¡Epa! Eso fue de maestro. Me toca pensar en serio.', 'molesto'],
    'Bien jugado, papi. Te ganaste un tequeño.',
    ['Muy fino eso. Me tienes sudando más que la cocina en verano.', 'molesto'],
    'Me la pusiste difícil. Respeto.',
  ] },
  mate: { cara: 'riendo', l: [
    'Uy… creo que ya veo el final. Y huele a victoria. ¡Jajaja!',
    'Papi, no quiero asustarte, pero ya tengo la cuenta hecha.',
    'Ahí está. Lo encontré. Lo siento de verdad, papi.',
    'Mate a la vista. Ve pidiendo el postre.',
    ['Ya está todo cocinado. Solo falta servirlo.', 'guino'],
    'Tengo una jugadita preparada que te va a encantar… o no. ¡Jajajaja!',
  ] },
  final: { cara: 'pensando', l: [
    'Ya estamos en el final, papi. Aquí se separan los cocineros de los aficionados.',
    'Pocas piezas, mucha tensión. Esto me encanta.',
    'Final de partida: cada peón vale oro, como la última arepa.',
    'Esto ya es técnica pura. Concentración, papi.',
    'Quedan pocas piezas en el plato. A rebañar.',
  ] },

  // ---------------------------------------------------------------- final
  ganaQuim: { cara: 'celebra', l: [
    '¡Jaque mate! ¡Jajajaja! Buena partida, papi. La revancha cuando quieras.',
    'Mate. Tranquilo, a mí también me ganaba mi abuela al dominó.',
    'Se acabó, papi. Te invito a una arepa… de consolación. ¡Jajaja!',
    '¡Mate! Pero jugaste con ganas, eso se nota.',
    'Ganó la casa, papi. Mañana más y mejor.',
    'Mate servido. ¿Otra? Yo ya tengo la plancha caliente. ¡Jajaja!',
  ] },
  pierdeQuim: { cara: 'sorprendido', l: [
    'Whatafaaaaakkk… ¿me ganaste? ¡Me ganaste, papi!',
    '¡No puede ser! Me ganaste, papi… voy a tener que invitarte a algo.',
    '¡Naguará! Me dejaste sin palabras. Qué nivel, papi.',
    'Ganaste, papi. Te lo mereces más que una arepa recién hecha.',
    ['¡Felicidades! Esto lo cuento mañana en la cocina. ¡Jajaja!', 'riendo'],
    'Me ganaste limpio. Respeto total, papi.',
    'Bueno… hoy invita la casa. Bien jugado.',
  ] },
  tablas: { cara: 'neutral', l: [
    'Tablas. Ni pa\' ti ni pa\' mí: compartimos la arepa, papi.',
    'Empate, papi. Una partida muy reñida.',
    'Tablas. Lo justo, como dividir la cuenta.',
    ['Nadie gana, pero los dos comemos. ¡Jajaja!', 'riendo'],
    'Tablas. Sacarme un empate ya es una hazaña, papi.',
  ] },
  abandono: { cara: 'guino', l: [
    '¿Te rindes? Bueno, la arepa sigue caliente para la próxima, papi.',
    'Abandono aceptado. Vuelve cuando quieras, aquí te espero.',
    'Tranquilo, papi. Retirarse a tiempo también es estrategia.',
    ['Bandera blanca, entendido. ¡Jajaja! ¡Hasta la próxima, papi!', 'riendo'],
    'Sin rencores, papi. La revancha te espera.',
  ] },
};

// en qué momentos puede salir una muletilla suelta
const EXCLAMA_EN = new Set(['tuCaptura', 'tuCapturaPeon', 'tuJaque', 'tuCorona', 'tuPeonLejos', 'tuAmenaza', 'tuNormal', 'tuDesarrollo',
  'quimCaptura', 'quimCapturaPeon', 'quimNormal', 'buena', 'imprecision', 'error']);
FRASES.exclama = { cara: 'sorprendido', l: [
  '¿Whaaaaat?', 'Whaaaaat…', '¡Whaaaaat, papi!', ['Whatafaaaaakkk', 'sorprendido'], ['¡Whatafaaaaakkk! ¡Jajaja!', 'riendo'],
  [':v', 'guino'], [':v', 'guino'], ['¡Jajajaja, papi! :v', 'riendo'],
] };

/** Saca frases al azar sin repetir hasta agotar cada montón (ni la última al rebarajar). */
export class Bolsa {
  constructor() { this.montones = {}; this.ultima = {}; }
  sacar(clave, datos = {}) {
    // de vez en cuando (≈1 de cada 9 frases, nunca dos seguidas) Quim suelta una de sus muletillas
    if (EXCLAMA_EN.has(clave) && clave !== 'exclama' && this.previa !== 'exclama' && Math.random() < 0.11) clave = 'exclama';
    this.previa = clave;
    const f = FRASES[clave];
    if (!f) return null;
    let m = this.montones[clave];
    if (!m || !m.length) {
      m = f.l.slice();
      for (let i = m.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [m[i], m[j]] = [m[j], m[i]];
      }
      if (m.length > 1 && m[m.length - 1] === this.ultima[clave]) [m[0], m[m.length - 1]] = [m[m.length - 1], m[0]];
      this.montones[clave] = m;
    }
    const item = m.pop();
    this.ultima[clave] = item;
    const [plantilla, cara] = Array.isArray(item) ? item : [item, f.cara];
    return { texto: rellenar(plantilla, datos), cara, clave };
  }
}

function rellenar(t, d) {
  let s = t.replace(/\{(\w+)\}/g, (_, k) => (d[k] != null ? d[k] : ''));
  // mayúscula inicial ("tu caballo…" -> "Tu caballo…"), también tras "¡" o "¿"
  // (no si empieza por una casilla: "e4" se queda en minúscula)
  if (!/^[¡¿«]*[a-h][1-8]/.test(s)) s = s.replace(/^([¡¿«]*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  // y tras un punto, una exclamación o una pregunta ("¡Ñam! tu caballo" -> "¡Ñam! Tu caballo")
  s = s.replace(/([.!?]\s+[¡¿«]*)(\p{Ll})(?![1-8])/gu, (_, a, b) => a + b.toUpperCase());
  return s;
}

// ---------------------------------------------------------------- análisis de la jugada
/** Datos de plantilla para una jugada verbose de chess.js. */
export function datosJugada(mv) {
  const p = NOMBRE[mv.piece];
  const d = { p, c: mv.to, o: mv.from, el: `${articulo(mv.piece)} ${p}` };
  d.tu = `tu ${p}`;
  if (mv.captured) {
    d.X = NOMBRE[mv.captured];
    d.miX = `mi ${d.X}`;
    d.tuX = `tu ${d.X}`;
  }
  if (mv.promotion) d.X = NOMBRE[mv.promotion];
  return d;
}

const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Piezas de `color` (no peones ni rey) atacadas por el otro bando y sin defensa. */
function colgadas(ch, color) {
  const otro = color === 'w' ? 'b' : 'w';
  const out = [];
  for (const fila of ch.board()) for (const c of fila) {
    if (!c || c.color !== color || c.type === 'p' || c.type === 'k') continue;
    try {
      if (ch.isAttacked(c.square, otro) && !ch.isAttacked(c.square, color)) out.push(c);
    } catch (e) { /* versión sin isAttacked */ }
  }
  return out.sort((a, b) => VALOR[b.type] - VALOR[a.type]);
}

/** Pieza de `victima` (valor >= 3) que ataca la pieza recién movida a `sq`. */
function atacaDesde(ch, sq, victima) {
  let mejor = null;
  for (const fila of ch.board()) for (const c of fila) {
    if (!c || c.color !== victima || c.type === 'p' || c.type === 'k' || VALOR[c.type] < 3) continue;
    let atacantes = [];
    try { atacantes = ch.attackers(c.square, victima === 'w' ? 'b' : 'w'); } catch (e) { return null; }
    if (atacantes.includes(sq) && (!mejor || VALOR[c.type] > VALOR[mejor.type])) mejor = c;
  }
  return mejor;
}

const filaRelativa = (sq, color) => (color === 'w' ? Number(sq[1]) : 9 - Number(sq[1]));
const INICIO = { w: { n: ['b1', 'g1'], b: ['c1', 'f1'] }, b: { n: ['b8', 'g8'], b: ['c8', 'f8'] } };

/**
 * Reacción de Quim a TU jugada (se dice mientras él piensa). Devuelve { clave, datos } o null.
 * `ch` es la posición ya con tu jugada hecha; `primera` si es tu primera jugada.
 */
export function reaccionATu(mv, ch, { primera = false, inicialNormal = true } = {}) {
  const d = datosJugada(mv);
  if (primera) {
    let clave = 'apertura';
    if (mv.color === 'w' && inicialNormal) {
      if (mv.san === 'e4') clave = 'aperturaE4';
      else if (mv.san === 'd4') clave = 'aperturaD4';
      else if (mv.san === 'c4') clave = 'aperturaC4';
      else if (mv.piece === 'n') clave = 'aperturaCaballo';
    }
    return { clave, datos: d };
  }
  if (mv.promotion) return { clave: 'tuCorona', datos: d };
  if (mv.captured === 'q') return { clave: 'tuCapturaDama', datos: d };
  if (mv.san.includes('+')) return { clave: 'tuJaque', datos: d };
  if (mv.captured) return { clave: mv.captured === 'p' ? 'tuCapturaPeon' : 'tuCaptura', datos: d };
  if (mv.flags.includes('k')) return { clave: 'tuEnroqueCorto', datos: d };
  if (mv.flags.includes('q')) return { clave: 'tuEnroqueLargo', datos: d };
  const amenazada = atacaDesde(ch, mv.to, mv.color === 'w' ? 'b' : 'w');
  if (amenazada && Math.random() < 0.8) {
    d.X = NOMBRE[amenazada.type];
    d.miX = `mi ${d.X}`;
    return { clave: 'tuAmenaza', datos: d };
  }
  if (mv.piece === 'p') return { clave: filaRelativa(mv.to, mv.color) >= 6 ? 'tuPeonLejos' : 'tuPeon', datos: d };
  if ((mv.piece === 'n' || mv.piece === 'b') && INICIO[mv.color][mv.piece].includes(mv.from)) return { clave: 'tuDesarrollo', datos: d };
  if (mv.piece === 'q') return { clave: 'tuDama', datos: d };
  if (mv.piece === 'k') return { clave: 'tuRey', datos: d };
  if (mv.piece === 'r') return { clave: 'tuTorre', datos: d };
  return { clave: 'tuNormal', datos: d };
}

/**
 * Lo que dice Quim al hacer SU jugada. `mvTu` es tu jugada anterior (o null), `clasif` la valoración del
 * motor ({ tipo: 'error'|'imprecision'|'buena'|null, mate }), `ch` la posición tras su jugada.
 * Devuelve { clave, datos } o null (entonces sigue en pantalla lo que dijo de tu jugada).
 */
export function reaccionDeQuim(mvQuim, mvTu, clasif, ch, { final = false } = {}) {
  const dq = datosJugada(mvQuim);
  const dt = mvTu ? datosJugada(mvTu) : dq;
  if (clasif.mate) return { clave: 'mate', datos: dq };
  if (clasif.tipo === 'error') return { clave: 'error', datos: dt };
  if (clasif.tipo === 'buena') return { clave: 'buena', datos: dt };
  if (mvQuim.promotion) return { clave: 'quimCorona', datos: dq };
  if (mvQuim.captured === 'q') return { clave: 'quimCapturaDama', datos: dq };
  if (mvQuim.captured && mvTu && mvTu.captured && mvTu.to === mvQuim.to) return { clave: 'quimCambio', datos: dq };
  if (mvQuim.captured) return { clave: mvQuim.captured === 'p' ? 'quimCapturaPeon' : 'quimCaptura', datos: dq };
  if (mvQuim.san.includes('+')) return { clave: 'quimJaque', datos: dq };
  if (clasif.tipo === 'imprecision') return { clave: 'imprecision', datos: dt };
  if (mvQuim.flags.includes('k') || mvQuim.flags.includes('q')) return { clave: 'quimEnroque', datos: dq };
  const solas = colgadas(ch, mvQuim.color === 'w' ? 'b' : 'w');
  if (solas.length && Math.random() < 0.85) {
    const v = solas[0];
    dq.X = NOMBRE[v.type];
    dq.tuX = `tu ${dq.X}`;
    dq.s = v.square;
    return { clave: 'quimAmenaza', datos: dq };
  }
  if (final) return { clave: 'final', datos: dq };
  if (Math.random() < 0.45) return { clave: 'quimNormal', datos: dq };
  return null;
}
