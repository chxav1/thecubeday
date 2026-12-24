/*
 * OJO: la carta que ve la gente se edita en el panel (/admin → Carta). Esto es el respaldo por si la base de datos no responde:
 * cambiar un plato aquí NO lo cambia en la web. Las 4 secciones (nombre, frase y nota) sí salen de este archivo.
 *
 * Carta de The Cube del Alma: categorías -> grupos -> platos. La usan la carta (/carta), la carta del QR y la portada.
 * Un dato por línea para que dos personas puedan editar platos distintos sin conflictos de merge.
 * Plato: { k: id, n: nombre, p: precio en euros (null = sin precio), d: descripción, img: foto en assets/img/ sin .webp,
 *          veg, vegan, opts?: [...] }
 * Opciones: { type:'one', t, req, choices:[{ n, p? }] }  p = precio final del plato con esa opción
 *           { type:'many', t, req?, max?, choices:[{ n, add }] }  add = suplemento
 *           { type:'pick', t, n, choices:[{ n }] }  elegir exactamente n
 * Si renombras un plato destacado en la portada, cámbialo también en main/app.js.
 */
window.MENU = [
  {
    "id": "bebidas",
    "name": "Bebidas",
    "sub": "Para refrescarte",
    "groups": [
      {
        "name": "Vinos",
        "title": "Vinos",
        "items": [
          {
            "n": "Vino tinto",
            "p": 3.5,
            "d": "Elige el vino y si lo quieres en copa o en botella.",
            "img": "carta/p/vino-beronia-crianza",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu vino",
                "req": true,
                "choices": [
                  {
                    "n": "Clos del Pinell Terra Alta",
                    "img": "carta/p/vino-clos-pinell-tinto",
                    "pk": 1
                  },
                  {
                    "n": "Laurentia Montsant",
                    "img": "carta/vino-tinto-copa"
                  },
                  {
                    "n": "Beronia Crianza",
                    "img": "carta/p/vino-beronia-crianza",
                    "pk": 1
                  }
                ]
              },
              {
                "type": "one",
                "t": "¿Copa o botella?",
                "req": true,
                "choices": [
                  {
                    "n": "Copa",
                    "p": 3.5
                  },
                  {
                    "n": "Botella",
                    "p": 17.5
                  }
                ]
              }
            ],
            "k": "bebidas-vino-tinto"
          },
          {
            "n": "Vino blanco",
            "p": 3.5,
            "d": "Elige el vino y si lo quieres en copa o en botella.",
            "img": "carta/p/vino-clos-pinell-blanco",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu vino",
                "req": true,
                "choices": [
                  {
                    "n": "Clos del Pinell Blanco",
                    "img": "carta/p/vino-clos-pinell-blanco",
                    "pk": 1
                  },
                  {
                    "n": "Embrunas Verdejo",
                    "img": "carta/p/vino-embrunas-verdejo"
                  }
                ]
              },
              {
                "type": "one",
                "t": "¿Copa o botella?",
                "req": true,
                "choices": [
                  {
                    "n": "Copa",
                    "p": 3.5
                  },
                  {
                    "n": "Botella",
                    "p": 17.5
                  }
                ]
              }
            ],
            "k": "bebidas-vino-blanco"
          }
        ],
        "banner": "carta/vino-tinto"
      },
      {
        "name": "Cervezas",
        "title": "Cervezas",
        "items": [
          {
            "n": "Cerveza de barril",
            "p": 2.2,
            "d": "Águila o Radler, bien fría.",
            "img": "carta/u/bebidas-jarra",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tamaño",
                "req": true,
                "choices": [
                  {
                    "n": "Caña",
                    "p": 2.2,
                    "img": "carta/p/cerveza-cana"
                  },
                  {
                    "n": "Jarra",
                    "p": 3.2,
                    "img": "carta/u/bebidas-jarra"
                  }
                ]
              }
            ],
            "k": "bebidas-cerveza-de-barril"
          },
          {
            "n": "Cervezas de botella",
            "p": 2.5,
            "d": "",
            "img": "carta/p/cerveza-aguila",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu cerveza",
                "req": true,
                "choices": [
                  {
                    "n": "Águila",
                    "img": "carta/p/cerveza-aguila",
                    "pk": 1,
                    "p": 2.5
                  },
                  {
                    "n": "Amstel 0,0 Tostada",
                    "img": "carta/p/cerveza-amstel-00-tostada",
                    "pk": 1,
                    "p": 2.5
                  },
                  {
                    "n": "Cerveza sin gluten",
                    "img": "carta/p/cerveza-sin-gluten",
                    "pk": 1,
                    "p": 2.8
                  },
                  {
                    "n": "Alcázar",
                    "img": "carta/p/cerveza-alcazar",
                    "pk": 1,
                    "p": 3.2
                  },
                  {
                    "n": "Águila sin filtrar",
                    "img": "carta/p/cerveza-aguila-sin-filtrar",
                    "pk": 1,
                    "p": 3.25
                  },
                  {
                    "n": "18/70 'La Rubia'",
                    "img": "carta/p/cerveza-1870-la-rubia",
                    "pk": 1,
                    "p": 3.25
                  },
                  {
                    "n": "Desperados",
                    "img": "carta/p/cerveza-desperados",
                    "pk": 1,
                    "p": 3.5
                  },
                  {
                    "n": "Sol",
                    "img": "carta/p/cerveza-sol",
                    "pk": 1,
                    "p": 3.5
                  },
                  {
                    "n": "IPA Lagunitas",
                    "p": 4.5,
                    "img": "carta/p/cerveza-ipa-lagunitas"
                  }
                ]
              }
            ],
            "k": "bebidas-cervezas-de-botella"
          }
        ],
        "banner": "carta/cerveza-pinta"
      },
      {
        "name": "Refrescos y zumos",
        "title": "Refrescos y zumos",
        "items": [
          {
            "n": "Refrescos",
            "p": 2.5,
            "d": "",
            "img": "carta/p/coca-cola",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu refresco",
                "req": true,
                "choices": [
                  {
                    "n": "Coca-Cola",
                    "img": "carta/p/coca-cola",
                    "pk": 1
                  },
                  {
                    "n": "Coca-Cola Zero",
                    "img": "carta/p/coca-cola-zero",
                    "pk": 1
                  },
                  {
                    "n": "Fanta Naranja",
                    "img": "carta/p/fanta-naranja",
                    "pk": 1
                  },
                  {
                    "n": "Fanta Limón",
                    "img": "carta/p/fanta-limon",
                    "pk": 1
                  },
                  {
                    "n": "Sprite",
                    "img": "carta/p/sprite",
                    "pk": 1
                  },
                  {
                    "n": "Aquarius Limón",
                    "img": "carta/p/aquarius-limon",
                    "pk": 1
                  },
                  {
                    "n": "Aquarius Naranja",
                    "img": "carta/p/aquarius-naranja",
                    "pk": 1
                  },
                  {
                    "n": "Aquarius Melocotón Rojo",
                    "img": "carta/p/aquarius-melocoton-rojo",
                    "pk": 1
                  },
                  {
                    "n": "Nestea",
                    "img": "carta/p/nestea",
                    "pk": 1
                  },
                  {
                    "n": "Fuze Tea",
                    "img": "carta/p/fuze-tea",
                    "pk": 1
                  },
                  {
                    "n": "Fuze Tea Maracuyá",
                    "img": "carta/p/fuze-tea-maracuya",
                    "pk": 1
                  }
                ]
              }
            ],
            "k": "bebidas-refrescos"
          },
          {
            "n": "Zumos",
            "p": 2.2,
            "d": "",
            "img": "carta/p/zumo-naranja",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu zumo",
                "req": true,
                "choices": [
                  {
                    "n": "Zumo de naranja",
                    "img": "carta/p/zumo-naranja"
                  },
                  {
                    "n": "Zumo de piña",
                    "img": "carta/p/zumo-pina"
                  },
                  {
                    "n": "Zumo de melocotón",
                    "img": "carta/p/zumo-melocoton"
                  }
                ]
              }
            ],
            "k": "bebidas-zumos"
          },
          {
            "n": "Aguas",
            "p": 2.5,
            "d": "",
            "img": "carta/p/vichy-catalan",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu agua",
                "req": true,
                "choices": [
                  {
                    "n": "Agua Sant Aniol 50 cl",
                    "img": "carta/p/agua-sant-aniol",
                    "pk": 1
                  },
                  {
                    "n": "Vichy Catalan",
                    "img": "carta/p/vichy-catalan",
                    "pk": 1
                  },
                  {
                    "n": "Perrier",
                    "img": "carta/p/perrier",
                    "pk": 1
                  }
                ]
              }
            ],
            "k": "bebidas-aguas"
          },
          {
            "n": "Tónica o Bitter Kas",
            "p": 2.2,
            "d": "",
            "img": "carta/p/tonica-nordic",
            "pk": 1,
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige",
                "req": true,
                "choices": [
                  {
                    "n": "Tónica Nordic",
                    "img": "carta/p/tonica-nordic",
                    "pk": 1
                  },
                  {
                    "n": "Bitter Kas",
                    "img": "carta/p/bitter-kas",
                    "pk": 1
                  }
                ]
              }
            ],
            "k": "bebidas-tonica-o-bitter-kas"
          },
          {
            "k": "bebidas-red-bull",
            "n": "Red Bull",
            "p": 2.8,
            "d": "",
            "img": "carta/p/red-bull",
            "veg": false,
            "vegan": false,
            "pk": 1
          }
        ],
        "banner": "carta/refresco"
      },
      {
        "name": "Bebidas venezolanas",
        "title": "Bebidas venezolanas",
        "items": [
          {
            "k": "bebidas-papelon-con-limon",
            "n": "Papelón con limón",
            "p": 3.5,
            "d": "Panela y limón recién exprimido, bien frío, como en Venezuela.",
            "img": "carta/papelon-limon",
            "veg": true,
            "vegan": true
          },
          {
            "k": "bebidas-malta-polar",
            "n": "Malta Polar",
            "p": 3.5,
            "d": "La malta venezolana de toda la vida.",
            "img": "carta/p/malta-polar",
            "veg": false,
            "vegan": false,
            "pk": 1
          }
        ],
        "banner": "carta/papelon-limon"
      },
      {
        "name": "Cócteles",
        "title": "Cócteles",
        "items": [
          {
            "k": "bebidas-maracuyito",
            "n": "Maracuyito",
            "p": 7.5,
            "d": "El cóctel típico de Venezuela: zumo de naranja, ron y maracuyá. ¡Recomendado!",
            "img": "d-maracuyito",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-pina-colada",
            "n": "Piña colada",
            "p": 7.5,
            "d": "Ron, coco, Malibú y zumo de piña.",
            "img": "carta/pina-colada",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-rosana",
            "n": "Rosana",
            "p": 7.5,
            "d": "Ron, cerveza y zumo de limón.",
            "img": "carta/rosana",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-blue-lagoon",
            "n": "Blue Lagoon",
            "p": 7.5,
            "d": "Fanta limón, vodka, blue curaçao y maracuyá.",
            "img": "carta/blue-lagoon",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-tinto-de-verano",
            "n": "Tinto de verano",
            "p": 7.5,
            "d": "Vino tinto, Fanta y un toque de vermut negro. Con naranja o con limón.",
            "img": "carta/tinto-verano",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige",
                "req": true,
                "choices": [
                  {
                    "n": "Con naranja"
                  },
                  {
                    "n": "Con limón"
                  }
                ]
              }
            ]
          },
          {
            "k": "bebidas-calimocho",
            "n": "Calimocho",
            "p": 6.5,
            "d": "Vino tinto y Coca-Cola.",
            "img": "carta/calimocho",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-daiquiri",
            "n": "Daiquiri",
            "p": 7.5,
            "d": "Pregúntanos por los sabores que tenemos hoy.",
            "img": "carta/daiquiri",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-michelada",
            "n": "Michelada",
            "p": 6,
            "d": "Zumo de limón exprimido, cerveza y sal en el borde.",
            "img": "carta/michelada",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-agua-maldita",
            "n": "Agua maldita",
            "p": 6.5,
            "d": "Nuestro papelón con limón con ron y mucho hielo. Entra solo: por algo se llama así.",
            "img": "carta/p/agua-maldita",
            "veg": true,
            "vegan": true
          }
        ],
        "banner": "d-maracuyito"
      },
      {
        "name": "Cafetería",
        "title": "Cafetería",
        "items": [
          {
            "n": "Cafés",
            "p": 1.6,
            "d": "",
            "img": "carta/p/capuccino",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu café",
                "req": true,
                "choices": [
                  {
                    "n": "Café solo",
                    "img": "carta/p/cafe-solo",
                    "p": 1.6
                  },
                  {
                    "n": "Cortado",
                    "img": "carta/p/cortado",
                    "p": 1.7
                  },
                  {
                    "n": "Café americano",
                    "img": "carta/p/cafe-americano",
                    "p": 1.8
                  },
                  {
                    "n": "Café con leche",
                    "img": "carta/p/cafe-con-leche",
                    "p": 1.9
                  },
                  {
                    "n": "Carajillo",
                    "img": "carta/p/carajillo",
                    "p": 2.2
                  },
                  {
                    "n": "Capuchino",
                    "img": "carta/p/capuccino",
                    "p": 2.3
                  },
                  {
                    "n": "Café Quimneitor",
                    "img": "carta/p/cafe-especial",
                    "p": 2.4
                  }
                ]
              },
              {
                "type": "one",
                "t": "Tipo de leche (con leche, cortado o capuchino)",
                "req": false,
                "choices": [
                  {
                    "n": "Leche entera"
                  },
                  {
                    "n": "Bebida de soja"
                  },
                  {
                    "n": "Sin lactosa"
                  },
                  {
                    "n": "Bebida de avena"
                  }
                ]
              },
              {
                "type": "many",
                "t": "Extras (hasta 3)",
                "max": 3,
                "choices": [
                  {
                    "n": "Azúcar blanco",
                    "add": 0
                  },
                  {
                    "n": "Azúcar moreno",
                    "add": 0
                  },
                  {
                    "n": "Sacarina",
                    "add": 0
                  },
                  {
                    "n": "En vaso",
                    "add": 0
                  },
                  {
                    "n": "Con hielo",
                    "add": 0.1
                  },
                  {
                    "n": "Descafeinado",
                    "add": 0
                  }
                ]
              }
            ],
            "k": "bebidas-cafes"
          },
          {
            "k": "bebidas-te",
            "n": "Té",
            "p": 2.4,
            "d": "",
            "img": "carta/p/te",
            "veg": false,
            "vegan": false
          },
          {
            "k": "bebidas-cacaolat",
            "n": "Cacaolat",
            "p": 2.5,
            "d": "",
            "img": "carta/p/cacaolat",
            "veg": false,
            "vegan": false,
            "pk": 1
          },
          {
            "k": "bebidas-golfeado",
            "n": "Golfeado",
            "p": 3,
            "d": "Bollo dulce venezolano de panela y anís con queso.",
            "img": "carta/p/golfeado",
            "veg": true,
            "vegan": false
          },
          {
            "k": "bebidas-palito-de-queso",
            "n": "Palito de queso",
            "p": 2.4,
            "d": "Palito crujiente relleno de queso.",
            "img": "carta/p/palitos-de-queso",
            "veg": true,
            "vegan": false
          }
        ],
        "banner": "carta/p/capuccino"
      }
    ]
  },
  {
    "id": "aperitivos",
    "name": "Entrantes",
    "sub": "Para picar y compartir",
    "groups": [
      {
        "name": "Entrantes venezolanos",
        "title": "Entrantes venezolanos",
        "kind": "Entrantes",
        "tip": "Recomendados para compartir mientras llega el principal",
        "items": [
          {
            "k": "aperitivos-tequenos",
            "n": "Tequeños",
            "p": 12.5,
            "d": "Bastones de Luz: masa crujiente rellena de queso blanco fundido, con nuestra salsita Cube.",
            "img": "d-teq3",
            "veg": true,
            "vegan": false
          },
          {
            "k": "aperitivos-platano-frito-con-queso",
            "n": "Plátano frito con queso",
            "p": 14.5,
            "d": "Rayos de Sol Dorados: plátano macho maduro frito, coronado con queso rallado fundido.",
            "img": "d-platano",
            "veg": true,
            "vegan": false
          },
          {
            "k": "aperitivos-platanitos-magicos",
            "n": "Platanitos mágicos",
            "p": 11.5,
            "d": "Láminas crujientes de plátano verde con guacamole casero.",
            "img": "carta/platanitos",
            "veg": true,
            "vegan": false
          },
          {
            "k": "aperitivos-patacones",
            "n": "Patacones",
            "p": 11.5,
            "d": "Monedas de Abundancia: patacones crujientes de plátano verde con la cobertura que elijas.",
            "img": "carta/patacones",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige cobertura",
                "req": true,
                "choices": [
                  {
                    "n": "Reina",
                    "p": 11.5
                  },
                  {
                    "n": "Tun Tun",
                    "p": 12.5
                  },
                  {
                    "n": "Carnívoros",
                    "p": 13.5
                  }
                ]
              }
            ]
          },
          {
            "k": "aperitivos-yuca-venezolana",
            "n": "Yuca venezolana",
            "p": 11.5,
            "d": "Yuca frita crujiente. Selvática: con salteado de vegetales. Llanera: con ternera salteada y salsa criolla.",
            "img": "carta/yuca-plato",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige tu yuca",
                "req": true,
                "nopre": 1,
                "choices": [
                  {
                    "n": "Selvática",
                    "p": 11.5,
                    "img": "carta/yuca-plato"
                  },
                  {
                    "n": "Llanera",
                    "p": 13.5,
                    "img": "carta/yuca"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Nachos",
        "title": "Nachos",
        "kind": "Entrantes del mundo",
        "tip": "Para compartir en el centro de la mesa",
        "items": [
          {
            "k": "aperitivos-nachos-pachamama",
            "n": "Nachos Pachamama",
            "p": 12.5,
            "d": "Con queso fundido y guacamole fresco.",
            "img": "carta/nachos-guacamole",
            "veg": true,
            "vegan": false
          },
          {
            "k": "aperitivos-nachos-reina-mestiza",
            "n": "Nachos Reina Mestiza",
            "p": 13.5,
            "d": "Con nuestra mezcla cremosa de pollo y aguacate, estilo Reina Pepiada.",
            "img": "carta/nachos-pico",
            "veg": false,
            "vegan": false
          },
          {
            "k": "aperitivos-nachos-fuego-sagrado",
            "n": "Nachos Fuego Sagrado",
            "p": 14.5,
            "d": "Con salsa boloñesa casera ligeramente especiada y queso.",
            "img": "carta/nachos-cargados",
            "veg": false,
            "vegan": false
          },
          {
            "k": "aperitivos-nachos-jaguar-nocturno",
            "n": "Nachos Jaguar Nocturno",
            "p": 15.5,
            "d": "Carne guisada picante, frijoles negros, jalapeños y guacamole.",
            "img": "carta/u/aperitivos-nachos-jaguar-nocturno",
            "veg": false,
            "vegan": false
          }
        ]
      },
      {
        "name": "Bravas",
        "title": "Bravas",
        "kind": "Entrantes del mundo",
        "items": [
          {
            "k": "aperitivos-bravas-clasicas-de-fuego",
            "n": "Bravas Clásicas de Fuego",
            "p": 10.5,
            "d": "Patatas con nuestra salsa brava casera aparte.",
            "img": "carta/bravas",
            "veg": true,
            "vegan": false,
            "opts": [
              {
                "type": "many",
                "t": "Extras",
                "choices": [
                  {
                    "n": "Bacon",
                    "add": 1
                  },
                  {
                    "n": "Queso",
                    "add": 1
                  },
                  {
                    "n": "Huevo",
                    "add": 1
                  }
                ]
              }
            ]
          },
          {
            "k": "aperitivos-bravas-fiera-nocturna",
            "n": "Bravas Fiera Nocturna",
            "p": 14.5,
            "d": "Con huevo frito, queso fundido y la proteína que elijas.",
            "img": "carta/u/aperitivos-bravas-fiera-nocturna",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige proteína",
                "req": true,
                "choices": [
                  {
                    "n": "Ternera"
                  },
                  {
                    "n": "Pollo"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Salchipapas",
        "title": "Salchipapas",
        "kind": "Entrantes del mundo",
        "items": [
          {
            "k": "aperitivos-salchipapa-clasica-del-pueblo",
            "n": "Salchipapa Clásica del Pueblo",
            "p": 10.5,
            "d": "Patatas y salchicha con ketchup y mayonesa casera.",
            "img": "carta/salchipapa",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "many",
                "t": "Extras",
                "choices": [
                  {
                    "n": "Bacon",
                    "add": 1
                  },
                  {
                    "n": "Queso",
                    "add": 1
                  },
                  {
                    "n": "Huevo",
                    "add": 1
                  },
                  {
                    "n": "Guacamole",
                    "add": 2
                  },
                  {
                    "n": "Plátano frito",
                    "add": 2
                  }
                ]
              }
            ]
          },
          {
            "k": "aperitivos-salchipapa-dualidad-perfecta",
            "n": "Salchipapa Dualidad Perfecta",
            "p": 15.5,
            "d": "Con queso, carne mechada y pollo Reina, huevo frito, ketchup y mayonesa.",
            "img": "carta/u/aperitivos-salchipapa-dualidad-perfecta",
            "veg": false,
            "vegan": false
          }
        ]
      },
      {
        "name": "Un toque de mar",
        "title": "Un toque de mar",
        "items": [
          {
            "k": "aperitivos-gambas-puerto-piritu",
            "n": "Gambas Puerto Píritu",
            "p": 11.5,
            "d": "",
            "img": "carta/gambas",
            "veg": false,
            "vegan": false
          }
        ]
      }
    ]
  },
  {
    "id": "arepas",
    "name": "Principales",
    "sub": "Arepas y platos con alma",
    "note": "Recuerda: la masa de nuestras arepas es de maíz, sin gluten.",
    "groups": [
      {
        "name": "¡Las más pedidas!",
        "title": "Platos principales de la casa",
        "kind": "",
        "items": [
          {
            "k": "arepas-reina-pepiada",
            "n": "Reina Pepiada",
            "p": 12.5,
            "d": "Pollo mechado con aguacate, mayonesa suave y queso rallado. La clásica venezolana.",
            "img": "reina",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-cazador-nocturno",
            "n": "Cazador Nocturno",
            "p": 12.5,
            "d": "Carne mechada de ternera guisada con pimientos, cebolla, cilantro y queso fundido.",
            "img": "d-carnivora",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-sol-naciente",
            "n": "Sol Naciente",
            "p": 12.5,
            "d": "Huevo frito, queso rallado fundido y jamón dulce.",
            "img": "carta/arepa-budare",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-corazon-verde",
            "n": "Corazón Verde",
            "p": 12.5,
            "d": "Aguacate molido, huevo frito campero y queso rallado fundido.",
            "img": "carta/arepa-caraotas",
            "veg": true,
            "vegan": false,
            "opts": [
              {
                "type": "many",
                "t": "Opcional",
                "choices": [
                  {
                    "n": "Tomate en rodajas",
                    "add": 0
                  }
                ]
              }
            ]
          },
          {
            "k": "arepas-espiritu-de-agua",
            "n": "Espíritu del Agua",
            "p": 12.5,
            "d": "Atún, tomate, lechuga, aguacate, cilantro y mayonesa de limón.",
            "img": "carta/arepa-ensalada",
            "veg": false,
            "vegan": false
          }
        ]
      },
      {
        "name": "Las creativas",
        "title": "Las creativas",
        "kind": "Platos principales de la casa",
        "builder": true,
        "items": [
          {
            "k": "arepas-silvestre",
            "n": "Silvestre",
            "p": 14.5,
            "d": "Ternera mechada en crema de queso de campo, salsa brava, queso rallado, cebolla frita y huevo.",
            "img": "carta/arepa-mechada",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-colibri-dorado",
            "n": "Piolín",
            "p": 14.5,
            "d": "Pollo mechado en crema de queso, cebolla caramelizada y tostones de plátano.",
            "img": "carta/u/arepas-colibri-dorado",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-dualidad-tropical",
            "n": "Dualidad Tropical",
            "p": 14.5,
            "d": "Plátano maduro a la plancha, bacon ahumado, queso amarillo y guacamole.",
            "img": "carta/u/arepas-dualidad-tropical",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-espiritu-del-rey",
            "n": "Espíritu del Rey",
            "p": 14.5,
            "d": "Ternera mechada, ensalada rallada, mayonesa y cebolla crujiente.",
            "img": "d-carne",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-espiritu-del-principe",
            "n": "Espíritu del Príncipe",
            "p": 14.5,
            "d": "Pollo mechado, aguacate, ensalada venezolana y cebolla caramelizada.",
            "img": "carta/u/arepas-espiritu-del-principe",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-alma-vegana",
            "n": "Alma Vegana",
            "p": 14.5,
            "d": "Plátano frito, Heura guisada con especias y queso rallado.",
            "img": "carta/u/arepas-alma-vegana",
            "veg": true,
            "vegan": false,
            "opts": [
              {
                "type": "many",
                "t": "Opcional",
                "choices": [
                  {
                    "n": "Queso vegano",
                    "add": 0
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Las más bombas",
        "title": "Las más bombas",
        "kind": "Platos principales de la casa",
        "items": [
          {
            "k": "arepas-cacique-guaicaipuro",
            "n": "Cacique Guaicaipuro",
            "p": 15.5,
            "d": "Ternera mechada, plátano frito dulce, caraotas negras y queso blanco.",
            "img": "d-pabellon",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-espiritu-jaguar",
            "n": "Espíritu Jaguar",
            "p": 15.5,
            "d": "Carne mechada, queso rallado fundido, plátano frito y huevo frito.",
            "img": "carta/u/arepas-espiritu-jaguar",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-solar",
            "n": "Espíritu Solar",
            "p": 15.5,
            "d": "Reina Pepiada con plátano frito dulce y huevo frito.",
            "img": "carta/u/arepas-solar",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-jardin-sagrado",
            "n": "Jardín Sagrado",
            "p": 15.5,
            "d": "Lechuga, tomate, aguacate, perejil y Heura salteada con especias. 100% vegana.",
            "img": "carta/u/arepas-jardin-sagrado",
            "veg": true,
            "vegan": true
          }
        ]
      },
      {
        "name": "Para los que saben comer",
        "title": "Para los que saben comer",
        "kind": "Platos principales de la casa",
        "items": [
          {
            "k": "arepas-caballero",
            "n": "Caballero",
            "p": 17.5,
            "d": "Carne mechada, plátano frito, huevo frito, caraotas negras y queso blanco.",
            "img": "carta/u/arepas-caballero",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-guerrero-indomable",
            "n": "Guerrero Indomable",
            "p": 17.5,
            "d": "Queso rallado, caraotas negras, bacon, guacamole y huevo frito.",
            "img": "carta/u/arepas-guerrero-indomable",
            "veg": false,
            "vegan": false
          }
        ]
      },
      {
        "name": "Mini arepas gourmet",
        "title": "Para probar de todo",
        "kind": "Platos principales de la casa",
        "items": [
          {
            "k": "arepas-mini-arepas-gourmet",
            "n": "Mini arepas gourmet",
            "p": 18,
            "d": "Arepitas fritas para probar varias a la vez. Elige 2 sabores de la carta.",
            "img": "carta/mini-arepas",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "pick",
                "t": "Elige 2 sabores",
                "n": 2,
                "req": true,
                "choices": [
                  {
                    "n": "Reina Pepiada"
                  },
                  {
                    "n": "Cazador Nocturno"
                  },
                  {
                    "n": "Sol Naciente"
                  },
                  {
                    "n": "Corazón Verde"
                  },
                  {
                    "n": "Espíritu del Agua"
                  },
                  {
                    "n": "Silvestre"
                  },
                  {
                    "n": "Piolín"
                  },
                  {
                    "n": "Dualidad Tropical"
                  },
                  {
                    "n": "Espíritu del Rey"
                  },
                  {
                    "n": "Espíritu del Príncipe"
                  },
                  {
                    "n": "Alma Vegana"
                  },
                  {
                    "n": "Cacique Guaicaipuro"
                  },
                  {
                    "n": "Espíritu Jaguar"
                  },
                  {
                    "n": "Espíritu Solar"
                  },
                  {
                    "n": "Jardín Sagrado"
                  },
                  {
                    "n": "Caballero"
                  },
                  {
                    "n": "Guerrero Indomable"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Crepe salado",
        "title": "Crepe salado",
        "kind": "Platos principales de la casa",
        "tip": "Con el relleno de tu arepa favorita",
        "items": [
          {
            "k": "arepas-crepe-salado",
            "n": "Crepe salado",
            "p": 4.5,
            "d": "Nuestro crepe salado relleno con el sabor de la arepa que prefieras.",
            "img": "carta/p/crepe-salado",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige el sabor",
                "req": true,
                "nopre": 1,
                "choices": [
                  {
                    "n": "Reina Pepiada"
                  },
                  {
                    "n": "Cazador Nocturno"
                  },
                  {
                    "n": "Sol Naciente"
                  },
                  {
                    "n": "Corazón Verde"
                  },
                  {
                    "n": "Espíritu del Agua"
                  },
                  {
                    "n": "Silvestre"
                  },
                  {
                    "n": "Piolín"
                  },
                  {
                    "n": "Dualidad Tropical"
                  },
                  {
                    "n": "Espíritu del Rey"
                  },
                  {
                    "n": "Espíritu del Príncipe"
                  },
                  {
                    "n": "Alma Vegana"
                  },
                  {
                    "n": "Cacique Guaicaipuro"
                  },
                  {
                    "n": "Espíritu Jaguar"
                  },
                  {
                    "n": "Espíritu Solar"
                  },
                  {
                    "n": "Jardín Sagrado"
                  },
                  {
                    "n": "Caballero"
                  },
                  {
                    "n": "Guerrero Indomable"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Empanadas",
        "title": "Recién fritas",
        "kind": "Empanadas venezolanas",
        "items": [
          {
            "k": "arepas-empanadas",
            "n": "Empanadas",
            "p": 6,
            "d": "Doradas y crujientes, recién salidas de la freidora. Elige tu relleno.",
            "img": "carta/empanadas",
            "veg": false,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "Elige relleno",
                "req": true,
                "choices": [
                  {
                    "n": "Queso",
                    "p": 6
                  },
                  {
                    "n": "Bolognesa",
                    "p": 6
                  },
                  {
                    "n": "Dominó (caraotas y queso)",
                    "p": 6
                  },
                  {
                    "n": "Jamón y queso",
                    "p": 6
                  },
                  {
                    "n": "Plátano frito y queso",
                    "p": 6
                  },
                  {
                    "n": "Pollo",
                    "p": 6.5
                  },
                  {
                    "n": "Pollo guisado",
                    "p": 6.5
                  },
                  {
                    "n": "Carne mechada",
                    "p": 7
                  },
                  {
                    "n": "Pollo y queso",
                    "p": 7
                  },
                  {
                    "n": "Carne mechada y queso",
                    "p": 7.5
                  },
                  {
                    "n": "Queso, plátano y queso",
                    "p": 7.5
                  },
                  {
                    "n": "Pizza (jamón y queso)",
                    "p": 7.5
                  },
                  {
                    "n": "Pizza (salchicha)",
                    "p": 7.5
                  },
                  {
                    "n": "Pizza (jamón salado)",
                    "p": 7.5
                  },
                  {
                    "n": "Salchicha y queso",
                    "p": 7.5
                  },
                  {
                    "n": "Pabellón",
                    "p": 8
                  }
                ]
              },
              {
                "type": "one",
                "t": "Elige salsa",
                "req": true,
                "nopre": 1,
                "choices": [
                  {
                    "n": "Tártara"
                  },
                  {
                    "n": "Perejil"
                  },
                  {
                    "n": "Cilantro"
                  },
                  {
                    "n": "Ajo"
                  },
                  {
                    "n": "Ají"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Ensaladas",
        "title": "Frescas y ligeras",
        "kind": "Ensaladas",
        "items": [
          {
            "k": "arepas-ensalada-de-pollo",
            "n": "Ensalada de pollo",
            "p": 10.5,
            "d": "Mezclum, vegetales de temporada y pollo a la plancha marinado con hierbas.",
            "img": "carta/ensalada-pollo",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-ensalada-oceanica",
            "n": "Ensalada oceánica",
            "p": 10.5,
            "d": "Hojas verdes y vegetales de temporada con lo mejor del mar.",
            "img": "carta/ensalada-atun",
            "veg": false,
            "vegan": false
          },
          {
            "k": "arepas-ensalada-vegetal",
            "n": "Ensalada vegetal",
            "p": 10.5,
            "d": "Hojas verdes, tomate, zanahoria, remolacha, aguacate y semillas tostadas.",
            "img": "carta/ensalada-vegetal",
            "veg": true,
            "vegan": true
          }
        ]
      },
      {
        "name": "Sopa",
        "title": "Como en casa",
        "kind": "Sopa",
        "items": [
          {
            "k": "arepas-sopa-venezolana",
            "n": "Sopa venezolana",
            "p": 15.5,
            "d": "Hecha con mucho cariño, con verduras y ternera o pollo según el día.",
            "img": "carta/sopa",
            "veg": false,
            "vegan": false
          }
        ]
      }
    ]
  },
  {
    "id": "postres",
    "name": "Postres",
    "sub": "El final dulce",
    "groups": [
      {
        "name": "Crepes y gofres",
        "title": "Crepes y gofres",
        "items": [
          {
            "k": "postres-crepe-o-gofre",
            "n": "Crepe o gofre",
            "p": 6.5,
            "d": "Recién hecho, con el sabor que más te guste.",
            "img": "carta/crepe",
            "veg": true,
            "vegan": false,
            "opts": [
              {
                "type": "one",
                "t": "¿Crepe o gofre?",
                "req": true,
                "choices": [
                  {
                    "n": "Crepe"
                  },
                  {
                    "n": "Gofre"
                  }
                ]
              },
              {
                "type": "one",
                "t": "Elige sabor",
                "req": true,
                "choices": [
                  {
                    "n": "Nutella"
                  },
                  {
                    "n": "Nutella y plátano"
                  },
                  {
                    "n": "Dulce de leche"
                  },
                  {
                    "n": "Chocolate blanco"
                  },
                  {
                    "n": "Miel y canela"
                  },
                  {
                    "n": "Kit Kat"
                  },
                  {
                    "n": "Lotus"
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        "name": "Más dulces",
        "title": "Más dulces",
        "items": [
          {
            "k": "postres-tarta-tres-leches",
            "n": "Tarta tres leches",
            "p": 6.5,
            "d": "Bizcocho esponjoso empapado en tres leches y cubierto de merengue suave. Un clásico venezolano.",
            "img": "carta/u/postres-tarta-tres-leches",
            "veg": true,
            "vegan": false
          },
          {
            "k": "postres-banoffee",
            "n": "Banoffee",
            "p": 6.5,
            "d": "Base crujiente, dulce de leche, plátano y nata.",
            "img": "carta/p/banoffee",
            "veg": true,
            "vegan": false
          }
        ]
      }
    ]
  }
];
