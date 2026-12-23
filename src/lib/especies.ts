/** Ordem em que a flor de um sócio renasce; depois da última, volta à primeira. */
const ESPECIES = [
  { nome: "margarida", sua: "sua margarida", uma: "uma margarida" },
  { nome: "girassol", sua: "seu girassol", uma: "um girassol" },
  { nome: "tulipa", sua: "sua tulipa", uma: "uma tulipa" },
  { nome: "gerbera", sua: "sua gérbera", uma: "uma gérbera" },
] as const;

export type Especie = (typeof ESPECIES)[number]["nome"];

/** `murchas`: quantas vezes a flor do sócio já murchou. */
export const especie = (murchas: number) => ESPECIES[murchas % ESPECIES.length];
