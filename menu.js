/* Carta de The Cube del Alma.
   Categorías → grupos → platos. Cada plato:
     n nombre · p precio (null = sin precio) · d descripción · img foto en img/ sin extensión
     g icono de reserva · veg / vegan · tag etiqueta destacada · k tipo y was nombre anterior (los usa la portada para encontrar el plato)
     ch opciones: [{ t título, one: true = elegir una, req obligatorias, max máximo, o: [[nombre, suplemento €]] }]
   Grupos: name, title (si cambia), sub, note (precio del grupo), icon, arepas, build (botón "Crea tu propia arepa").
   Si cambias un nombre que sale en la portada, cámbialo también en app.js. */
window.MENU = [
  {"id": "bebidas", "name": "Bebidas", "sub": "Para refrescarte", "groups": [
    {"name": "Vinos", "sub": "Para brindar", "icon": "vino", "items": [
      {"n": "Clos Del Pinell Terra Alta - Tinto", "p": null, "d": "", "img": "carta/vino-tinto", "g": "vino"},
      {"n": "Laurentia Monsant - Tinto", "p": null, "d": "", "img": "carta/vino-tinto-copa", "g": "vino"},
      {"n": "Beronía Crianza Rioja - Tinto", "p": null, "d": "", "img": "carta/vino-vinedo", "g": "vino"},
      {"n": "Clos Del Pinell Terra Alta - Blanco/Seco", "p": null, "d": "", "img": "carta/vino-blanco", "g": "vino"},
      {"n": "Embrunas Verdejo - Blanco/Dulce", "p": null, "d": "", "img": "carta/vino-blanco-copa", "g": "vino"}
    ]},
    {"name": "Cervezas", "sub": "Bien frías", "icon": "cerveza", "items": [
      {"n": "Ipa Laguinta (California)", "p": 4.5, "d": "", "img": "carta/cerveza-pinta", "g": "cerveza"},
      {"n": "Alcázar", "p": 3.2, "d": "", "img": "carta/cerveza-botella", "g": "cerveza"},
      {"n": "Amstel Sin Alcohol Tostada", "p": 2.5, "d": "", "img": "carta/cerveza-botellas", "g": "cerveza"},
      {"n": "Águila", "p": 2.5, "d": "", "img": "carta/cerveza-pinta", "g": "cerveza"},
      {"n": "Águila sin Filtrar", "p": 3.25, "d": "", "img": "carta/cerveza-pinta", "g": "cerveza"},
      {"n": "18/70 'La Rubia'", "p": 3.25, "d": "", "img": "carta/cerveza-botella", "g": "cerveza"},
      {"n": "Desperados", "p": 3.5, "d": "", "img": "carta/cerveza-botellas", "g": "cerveza"},
      {"n": "Sol (Similar a Corona)", "p": 3.5, "d": "", "img": "carta/cerveza-botellas", "g": "cerveza"},
      {"n": "Cerveza sin Gluten", "p": 2.8, "d": "", "img": "carta/cerveza-botella", "g": "cerveza"},
      {"n": "Caña (Águila o Radler)", "p": 2.2, "d": "", "img": "carta/cerveza-pinta", "g": "cerveza", "ch": [{"t": "Cerveza", "one": true, "req": true, "o": [["Águila", 0], ["Radler", 0]]}]},
      {"n": "Jarrita (Águila o Radler)", "p": 2.7, "d": "", "img": "carta/cerveza-jarra", "g": "cerveza", "ch": [{"t": "Cerveza", "one": true, "req": true, "o": [["Águila", 0], ["Radler", 0]]}]},
      {"n": "Jarra (Águila o Radler)", "p": 3.2, "d": "", "img": "carta/cerveza-jarra", "g": "cerveza", "ch": [{"t": "Cerveza", "one": true, "req": true, "o": [["Águila", 0], ["Radler", 0]]}]}
    ]},
    {"name": "Refrescos y zumos", "sub": "Sin alcohol", "icon": "zumo", "items": [
      {"n": "Refresco", "p": 2.2, "d": "", "img": "carta/refresco", "g": "zumo"},
      {"n": "Zumo de piña", "p": 2.2, "d": "", "img": "carta/zumo-pina", "g": "zumo"},
      {"n": "Zumo de naranja", "p": 2.2, "d": "", "img": "carta/zumo-naranja", "g": "zumo"},
      {"n": "Zumo de melocotón", "p": 2.2, "d": "", "img": "carta/zumo-melocoton", "g": "zumo"}
    ]},
    {"name": "Bebidas venezolanas", "sub": "Como en Venezuela", "icon": "venezuela", "items": [
      {"n": "Agua maldita", "p": 3.6, "d": "Papelón con limón: panela y limón recién exprimido. La bebida de toda la vida en Venezuela.", "img": "carta/papelon-limon", "g": "zumo"}
    ]},
    {"name": "Coctelería", "sub": "Cócteles con alma", "icon": "copa", "items": [
      {"n": "Maracuyito", "p": 7.5, "d": "El cóctel típico de Venezuela: zumo de naranja, ron y maracuyá. ¡Recomendado!", "img": "d-maracuyito", "g": "copa"},
      {"n": "Piña Colada", "p": 7.5, "d": "Ron + coco + malibú + zumo de piña", "img": "carta/pina-colada", "g": "copa"},
      {"n": "Rosana", "p": 7.5, "d": "Ron + cerveza + zumo de limón", "img": "carta/rosana", "g": "copa"},
      {"n": "Blue Lagoon", "p": 7.5, "d": "Fanta limón + vodka + blue curazao + maracuyá", "img": "carta/blue-lagoon", "g": "copa"},
      {"n": "Tinto de Verano", "p": 7.5, "d": "Vino tinto, Fanta y un toque de vermut negro.", "img": "carta/tinto-verano", "g": "copa", "ch": [{"t": "Con", "one": true, "req": true, "o": [["Naranja", 0], ["Limón", 0]]}]},
      {"n": "Calimocho", "p": 6.5, "d": "Vino tinto + coca cola", "img": "carta/calimocho", "g": "copa"},
      {"n": "Papelón", "p": 7.5, "d": "Agua, ron, panela y limón exprimido. Súper fresco y natural.", "img": "carta/papelon-coctel", "g": "copa"},
      {"n": "Daiquiri", "p": 7.5, "d": "Pregúntanos por los sabores que tenemos hoy.", "img": "carta/daiquiri", "g": "copa"},
      {"n": "Michelada", "p": 6, "d": "Zumo de limón exprimido, cerveza y sal en la capa", "img": "carta/michelada", "g": "copa"}
    ]}
  ]},
  {"id": "aperitivos", "name": "Entrantes", "sub": "Para picar y compartir", "groups": [
    {"name": "Entrantes venezolanos", "sub": "Sabor de allá", "items": [
      {"n": "Tequeños", "p": 12.5, "d": "6 tequeños artesanales rellenos de queso blanco fundido, con nuestra salsita Cube.", "img": "d-teq3", "g": "tequeno", "veg": true, "k": "Tequeños", "tag": "Recomendado · Para compartir"},
      {"n": "Plátano frito con queso", "p": 14.5, "d": "Sol Dorado: plátano macho maduro frito, coronado con queso rallado fundido.", "img": "d-platano", "g": "platano", "veg": true, "k": "Plátanos"},
      {"n": "Platanitos mágicos", "p": 11.5, "d": "Láminas crujientes de plátano verde con guacamole casero.", "img": "carta/platanitos", "g": "platano", "veg": true, "k": "Plátanos"},
      {"n": "Patacón Reina", "p": 11.5, "d": "Patacón con pollo mechado, aguacate, mayonesa y queso rallado.", "img": "carta/patacones", "g": "patacon", "k": "Patacones", "was": "Reina", "ch": [{"t": "Extras", "o": [["Queso extra", 1], ["Huevo frito", 1], ["Bacon", 1], ["Guacamole", 2]]}]},
      {"n": "Patacón Carnívoros", "p": 13.5, "d": "Patacón con carne mechada guisada con pimientos, cebolla, cilantro y queso rallado.", "img": "carta/patacones", "g": "patacon", "k": "Patacones", "was": "Carnívoros", "ch": [{"t": "Extras", "o": [["Queso extra", 1], ["Huevo frito", 1], ["Bacon", 1], ["Guacamole", 2]]}]},
      {"n": "Patacón Tun Tun", "p": 12.5, "d": "Patacón con atún, tomate, cebolla picada y cilantro.", "img": "carta/patacones", "g": "patacon", "k": "Patacones", "was": "Tun Tun", "ch": [{"t": "Extras", "o": [["Queso extra", 1], ["Huevo frito", 1], ["Bacon", 1], ["Guacamole", 2]]}]},
      {"n": "Yuca selvática", "p": 11.5, "d": "Yuca frita con salteado de vegetales, cebolla y pimientos.", "img": "carta/yuca-plato", "g": "papas", "veg": true, "vegan": true, "k": "Yucas"},
      {"n": "Yuca llanera", "p": 13.5, "d": "Yuca frita con ternera salteada y salsa criolla especial.", "img": "carta/yuca", "g": "papas", "k": "Yucas"},
      {"n": "Gambas Puerto Píritu", "p": 11.5, "d": "", "img": "carta/gambas", "g": "papas", "k": "Gambas"}
    ]},
    {"name": "Entrantes del mundo", "title": "Entrantes para compartir del mundo", "sub": "Para el centro de la mesa", "items": [
      {"n": "Nachos queso y guacamole", "p": 12.5, "d": "Con queso fundido y guacamole fresco.", "img": "carta/nachos-guacamole", "g": "nachos", "veg": true, "k": "Nachos", "was": "Queso y guacamole"},
      {"n": "Nachos reina mestiza", "p": 13.5, "d": "Mezcla cremosa de pollo y aguacate, estilo Reina Pepiada.", "img": "carta/nachos-pico", "g": "nachos", "k": "Nachos", "was": "Reina mestiza"},
      {"n": "Nachos fuego sagrado", "p": 14.5, "d": "Con salsa boloñesa casera ligeramente especiada y queso.", "img": "carta/nachos-cargados", "g": "nachos", "k": "Nachos", "was": "Fuego sagrado"},
      {"n": "Nachos mexicanos", "p": 15.5, "d": "Queso, salsa de queso, boloñesa picante, judías negras y jalapeños.", "img": "carta/nachos-cargados", "g": "nachos", "k": "Nachos", "was": "Mexicanos"},
      {"n": "Bravas clásicas de fuego", "p": 10.5, "d": "Patatas con salsa brava casera aparte.", "img": "carta/bravas", "g": "papas", "veg": true, "k": "Bravas", "was": "Clásicas de fuego", "ch": [{"t": "Extras", "o": [["Bacon", 1], ["Queso", 1], ["Huevo", 1]]}]},
      {"n": "Bravas fiera nocturna", "p": 14.5, "d": "Patatas con huevo frito, queso fundido y la proteína que elijas.", "img": "d-bravas-bacon", "g": "papas", "k": "Bravas", "was": "Fiera nocturna", "ch": [{"t": "Proteína", "one": true, "req": true, "o": [["Pollo", 0], ["Ternera", 0]]}]},
      {"n": "Salchipapas clásicas del pueblo", "p": 10.5, "d": "Patatas y salchicha con ketchup y mayonesa casera.", "img": "carta/salchipapa", "g": "papas", "k": "Salchipapas", "was": "Clásicas del pueblo", "ch": [{"t": "Extras", "o": [["Bacon", 1], ["Queso", 1], ["Huevo", 1], ["Guacamole", 2], ["Plátano frito", 2]]}]},
      {"n": "Salchipapas dualidad perfecta", "p": 15.5, "d": "Queso, carne mechada y pollo Reina, huevo frito, ketchup y mayonesa.", "img": "salchi-bomba", "g": "papas", "k": "Salchipapas", "was": "Dualidad perfecta"}
    ]}
  ]},
  {"id": "arepas", "name": "Principales", "sub": "Arepas y platos con alma", "intro": {"t": "Platos principales de la casa", "d": "Todas nuestras arepas son de harina de maíz. Si eres celíaco, avísanos al pedir."}, "groups": [
    {"name": "¡Las más pedidas!", "note": "12,50 €", "arepas": true, "items": [
      {"n": "Reina Pepiada", "p": 12.5, "d": "Pollo mechado con aguacate, mayonesa suave y queso rallado. 100% venezolana.", "img": "reina", "g": "arepa"},
      {"n": "Cazador Nocturno", "p": 12.5, "d": "Carne mechada de ternera con pimientos, cebolla, cilantro y queso fundido.", "img": "d-carnivora", "g": "arepa"},
      {"n": "Sol Naciente", "p": 12.5, "d": "Huevo frito, queso rallado fundido y jamón dulce.", "img": "carta/arepa-budare", "g": "arepa"},
      {"n": "Corazón Verde", "p": 12.5, "d": "Aguacate molido, huevo frito campero y queso rallado.", "img": "carta/arepa-caraotas", "g": "arepa", "veg": true, "ch": [{"t": "Opcional", "o": [["Con tomate", 0]]}]},
      {"n": "Espíritu del Agua", "p": 12.5, "d": "Atún, tomate, lechuga, aguacate, cilantro y mayonesa de limón.", "img": "carta/arepa-ensalada", "g": "arepa"}
    ]},
    {"name": "Las creativas", "note": "14,50 €", "arepas": true, "build": true, "items": [
      {"n": "Silvestre", "p": 14.5, "d": "Ternera mechada, crema de queso de campo, salsa brava, queso rallado, cebolla frita y huevo.", "img": "carta/arepa-mechada", "g": "arepa"},
      {"n": "Piolín", "p": 14.5, "d": "Pollo con crema de queso, cebolla caramelizada y plátano frito.", "img": "carta/arepa-manos", "g": "arepa"},
      {"n": "Dualidad Tropical", "p": 14.5, "d": "Plátano maduro a la plancha, bacon ahumado, queso amarillo fundido y guacamole.", "img": "carta/arepa-caraotas", "g": "arepa"},
      {"n": "Espíritu del Rey", "p": 14.5, "d": "Ternera mechada, ensalada rallada, mayonesa y cebolla crujiente.", "img": "d-carne", "g": "arepa"},
      {"n": "Espíritu del Príncipe", "p": 14.5, "d": "Pollo mechado, aguacate, ensalada venezolana y cebolla caramelizada.", "img": "carta/arepa-ensalada", "g": "arepa"},
      {"n": "Alma Vegana", "p": 14.5, "d": "Plátano frito, Heura guisada con especias y queso rallado.", "img": "carta/arepa-budare", "g": "arepa", "veg": true, "ch": [{"t": "Queso", "one": true, "req": true, "o": [["Queso rallado", 0], ["Queso vegano", 0]]}]}
    ]},
    {"name": "Las más bombas", "note": "15,50 €", "arepas": true, "items": [
      {"n": "Cacique Guaicaipuro", "p": 15.5, "d": "Ternera mechada, plátano frito dulce, caraotas negras y queso blanco.", "img": "d-pabellon", "g": "arepa"},
      {"n": "Espíritu Jaguar", "p": 15.5, "d": "Carne mechada, queso rallado fundido, plátano frito y huevo frito.", "img": "carta/arepa-mechada", "g": "arepa"},
      {"n": "Espíritu Solar", "p": 15.5, "d": "Reina Pepiada con plátano frito dulce, huevo frito y queso rallado.", "img": "carta/arepa-manos", "g": "arepa"},
      {"n": "Jardín Sagrado", "p": 15.5, "d": "Arepa vegana con lechuga, tomate, aguacate, perejil y Heura salteada.", "img": "carta/arepa-caraotas", "g": "arepa", "veg": true, "vegan": true}
    ]},
    {"name": "Para los que saben comer", "note": "17,50 €", "arepas": true, "items": [
      {"n": "Caballero", "p": 17.5, "d": "Carne mechada, plátano frito, huevo frito, caraotas negras y queso blanco.", "img": "carta/arepa-mechada", "g": "arepa"},
      {"n": "Guerrero Indomable", "p": 17.5, "d": "Queso rallado, caraotas negras, bacon, guacamole y huevo frito.", "img": "carta/arepa-caraotas", "g": "arepa"}
    ]},
    {"name": "Mini arepas gourmet", "title": "Para probar de todo", "items": [
      {"n": "Mini arepas gourmet", "p": 18, "d": "Arepitas fritas para probar varias a la vez: elige 2 sabores.", "img": "carta/mini-arepas", "g": "arepa", "ch": [{"t": "Elige 2 sabores", "o": [["Reina Pepiada", 0], ["Cazador Nocturno", 0], ["Sol Naciente", 0], ["Corazón Verde", 0], ["Espíritu del Agua", 0], ["Silvestre", 0], ["Piolín", 0], ["Dualidad Tropical", 0], ["Espíritu del Rey", 0], ["Espíritu del Príncipe", 0], ["Alma Vegana", 0], ["Cacique Guaicaipuro", 0], ["Espíritu Jaguar", 0], ["Espíritu Solar", 0], ["Jardín Sagrado", 0], ["Caballero", 0], ["Guerrero Indomable", 0]], "max": 2, "req": 2}]}
    ]},
    {"name": "Ensaladas", "title": "Frescas y ligeras", "note": "10,50 €", "items": [
      {"n": "Pollo", "p": 10.5, "d": "Mezclum de lechugas, vegetales de temporada y pollo a la plancha marinado con hierbas.", "img": "carta/ensalada-pollo", "g": "ensalada"},
      {"n": "Oceánica", "p": 10.5, "d": "Hojas verdes, atún, cebolla morada, maíz y tomate cherry.", "img": "carta/ensalada-atun", "g": "ensalada"},
      {"n": "Vegetal", "p": 10.5, "d": "Hojas verdes, tomate, zanahoria, remolacha, aguacate y semillas tostadas.", "img": "carta/ensalada-vegetal", "g": "ensalada", "veg": true, "vegan": true}
    ]},
    {"name": "Sopa", "title": "Como en casa", "items": [
      {"n": "Sopa", "p": 15.5, "d": "Sopa con verduras y la carne que elijas.", "img": "carta/sopa", "g": "sopa", "ch": [{"t": "Con", "one": true, "req": true, "o": [["Ternera", 0], ["Pollo", 0]]}]}
    ]},
    {"name": "Empanadas", "title": "Recién fritas", "items": [
      {"n": "Empanadas", "p": null, "d": "Doradas y crujientes, recién salidas de la freidora.", "img": "carta/empanadas", "g": "empanada"}
    ]}
  ]},
  {"id": "postres", "name": "Postres", "sub": "El final dulce", "groups": [
    {"name": "Crepes o gofres", "items": [
      {"n": "Crepe o gofre", "p": null, "d": "Elige crepe o gofre y el sabor que más te guste.", "img": "carta/crepe", "g": "crep", "veg": true, "ch": [{"t": "Elige", "one": true, "req": true, "o": [["Crepe", 0], ["Gofre", 0]]}, {"t": "Sabor", "one": true, "req": true, "o": [["Nutella", 0], ["Chocolate blanco", 0], ["Nutella y plátano", 0], ["Miel y canela", 0], ["Dulce de leche", 0], ["KitKat", 0], ["Lotus", 0]]}]}
    ]}
  ]}
];

/* "Crea tu propia arepa": precio base y suplementos (o: [nombre, €, color de la capa en la vista 3D]) */
window.AREPA_BUILDER = {"base": 10, "steps": [{"t": "Proteína", "max": 2, "o": [["Pollo mechado", 2, "#e9b872"], ["Carne mechada", 2.5, "#7a3b22"], ["Atún", 2, "#c98e7a"], ["Jamón dulce", 1.5, "#f2a7a0"], ["Bacon", 1.5, "#b5462f"], ["Huevo frito", 1, "#ffd34d"], ["Heura", 2.5, "#a0522d"]]}, {"t": "Queso", "max": 2, "o": [["Queso rallado", 1, "#ffe08a"], ["Queso blanco", 1.5, "#fff7e6"], ["Crema de queso", 1.5, "#fff1c7"], ["Queso amarillo fundido", 1, "#ffc93c"]]}, {"t": "Extras", "o": [["Aguacate", 1.5, "#8bc34a"], ["Guacamole", 2, "#6b9e2e"], ["Plátano frito", 2, "#f4a62a"], ["Caraotas negras", 1.5, "#2b1d1a"], ["Tomate", 0.5, "#e53935"], ["Lechuga", 0.5, "#7cc242"], ["Cebolla caramelizada", 1, "#b5651d"], ["Cebolla crujiente", 1, "#d9a441"], ["Pimientos", 0.5, "#ef5350"]]}, {"t": "Salsa", "max": 2, "o": [["Salsita Cube", 0, "#ffb74d"], ["Mayonesa", 0, "#fff3c4"], ["Salsa brava", 0, "#e65100"], ["Guasacaca", 0, "#9ccc65"]]}]};

/* "Tu mesa" se guarda en localStorage (cube_mesa) como { clave: cantidad }, y la usan la web y la carta.
   Clave = id del plato ("categoría-grupo-plato", por posición en MENU) o "arepa" (la creada por el cliente),
   y si tiene opciones, "~" y los índices elegidos de cada grupo de opciones: "1-1-5~1" o "arepa~0-1-0.2-0".
   mesaItem(clave) devuelve { it: plato, sel: opciones elegidas, price: precio con suplementos } o null si ya no existe. */
window.mesaItem = function (key) {
  var parts = String(key).split('~');
  var it = null;
  if (parts[0] === 'arepa') {
    var b = window.AREPA_BUILDER;
    if (b) it = { id: 'arepa', n: 'Tu arepa', grp: 'Crea tu propia arepa', img: 'carta/arepa-budare', p: b.base, ch: b.steps, cat: 'arepas' };
  } else {
    var ix = parts[0].split('-').map(Number);
    var c = window.MENU[ix[0]];
    var g = c && c.groups[ix[1]];
    it = (g && g.items[ix[2]]) || null;
  }
  if (!it) return null;
  var ch = it.ch || [];
  var sel = parts[1] ? parts[1].split('-').map(function (s) { return s ? s.split('.').map(Number) : []; }) : [];
  for (var i = 0; i < sel.length; i++) {
    for (var j = 0; j < sel[i].length; j++) if (!ch[i] || !ch[i].o[sel[i][j]]) return null;
  }
  var price = it.p == null ? null : ch.reduce(function (a, c, i) {
    return a + (sel[i] || []).reduce(function (b, n) { return b + (c.o[n][1] || 0); }, 0);
  }, it.p);
  return { it: it, sel: sel, price: price };
};
