global.window = {};
require('./cartas/menu.js');
const all = window.MENU.flatMap(c=>c.groups.flatMap(g=>g.items.map(i=>({...i, cat:c.name, grp:g.name}))));
const keys=['arepas-reina-pepiada','arepas-cazador-nocturno','arepas-sol-naciente','arepas-corazon-verde','arepas-espiritu-de-agua','arepas-silvestre','arepas-cacique-guaicaipuro','arepas-espiritu-jaguar','aperitivos-tequenos','aperitivos-bravas-clasicas-de-fuego','aperitivos-nachos-pachamama','bebidas-refrescos','bebidas-maracuyito','postres-banoffee','postres-tarta-tres-leches','bebidas-cerveza-de-barril'];
for(const k of keys){const i=all.find(x=>x.k===k); console.log(JSON.stringify(i,null,1));}
console.log('\n--- nulls:', all.filter(i=>i.p==null).map(i=>i.k));
console.log('\n--- images sample:', all.slice(0,5).map(i=>i.img));
