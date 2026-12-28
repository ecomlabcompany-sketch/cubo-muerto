/** Pinturas con nombre. En el mapa se escriben por su nombre; también vale un color exacto, como `color=#c4473a`. */
const PAPERS: Readonly<Record<string, string>> = {
  ladrillo: '#b1573f', teja: '#c56a45', vino: '#8e4350', ocre: '#cf9b4a', mostaza: '#d9ab4a', crema: '#e3d2a8', arena: '#d3b98d', kraft: '#c99c6b',
  cafe: '#8f6444', canela: '#b5754c', gris: '#a5a39c', pizarra: '#65707c', plomo: '#858b92', azul: '#5a86b4', marino: '#3f5c88', cielo: '#8fbad0',
  turquesa: '#4fa39b', menta: '#93c2a4', verde: '#6a9a62', oliva: '#8a9156', bosque: '#4d7a55', lila: '#9f8cbc', morado: '#77609c', rosa: '#d98b98',
  coral: '#e07f62', fucsia: '#c8547c', blanco: '#ece6d8', negro: '#3d3c42', amarillo: '#e6bd4c', naranja: '#dd8a3c', rojo: '#c4473a', limon: '#c3c65a',
  acero: '#b9c1c7', humo: '#77808a', petroleo: '#37606b', salmon: '#e6a386',
};

export const paper = (name: string | undefined, fallback: string): string => {
  const wanted = name ?? fallback;
  const color = wanted.startsWith('#') ? wanted : PAPERS[wanted];
  if (!color) throw new Error(`No existe el color «${wanted}»`);
  return color;
};
