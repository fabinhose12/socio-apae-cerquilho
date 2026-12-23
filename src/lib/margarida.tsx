import { ImageResponse } from "next/og";
import { PETALA } from "@/components/flores";

export type Humor = "feliz" | "sede" | "seca";

/** Traços fixos da margarida de cada sócio, tirados do id do cadastro. */
export function tracos(id: string) {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return {
    petalas: 12 + (h % 7),
    petala: ["#ffffff", "#fff3d1", "#fde6ee", "#e3eeff"][(h >>> 4) % 4],
    miolo: ["#ffc83d", "#ffb02e", "#ffd95c"][(h >>> 8) % 3],
    giro: (h >>> 12) % 20,
  };
}

function flor(id: string, humor: Humor) {
  const t = tracos(id);
  const seca = humor === "seca";
  const petala = seca ? "#d9c39a" : t.petala;
  const escala = seca ? 0.8 : 1;
  const petalas = Array.from({ length: t.petalas }, (_, i) => {
    // Com sede, algumas pétalas murcham; a flor seca perde uma a cada três.
    if (seca && i % 3 === 0) return "";
    const murcha = humor === "sede" && i % 4 === 1 ? 0.78 : 1;
    const giro = t.giro + (i * 360) / t.petalas;
    return `<path d="${PETALA}" fill="${petala}" stroke="#b9c9e6" stroke-width=".8" transform="rotate(${giro}) scale(1.05 ${escala * murcha})"/>`;
  }).join("");
  const boca =
    humor === "feliz"
      ? `<path d="M-6 3Q0 10 6 3" />`
      : `<path d="M-5 7Q0 2 5 7" />`;
  return `${petalas}
    <circle r="16.5" fill="#e39a12"/>
    <circle cx="-.8" cy="-1" r="15" fill="${seca ? "#a9803f" : t.miolo}"/>
    <g fill="none" stroke="#14213d" stroke-width="1.8" stroke-linecap="round">${boca}</g>
    <circle cx="-5" cy="-3" r="1.9" fill="#14213d"/><circle cx="5" cy="-3" r="1.9" fill="#14213d"/>
    ${humor === "feliz" ? `<circle cx="-9.5" cy="2.5" r="2.3" fill="#f58b6c"/><circle cx="9.5" cy="2.5" r="2.3" fill="#f58b6c"/>` : ""}`;
}

const FOLHA = "M0 0C-46 -6 -74 -34 -80 -72C-36 -66 -4 -38 0 0Z";
const GOTA = "M0 -11C6 -3 8 1 8 5A8 8 0 0 1 -8 5C-8 1 -6 -3 0 -11Z";

/** Cena 600x340 do topo dos e-mails. */
function cena(id: string, humor: "feliz" | "sede") {
  const chao = `<rect width="600" height="340" fill="#1e3a8a"/><path d="M0 300Q300 262 600 300V340H0Z" fill="#1b6640"/>`;
  if (humor === "feliz") {
    return `${chao}
      <path d="M300 150C308 210 294 250 300 300" fill="none" stroke="#6cc08b" stroke-width="9" stroke-linecap="round"/>
      <path d="${FOLHA}" fill="#6cc08b" transform="translate(300 292) scale(.8)"/>
      <path d="${FOLHA}" fill="#6cc08b" transform="translate(300 272) scale(-.8 .8)"/>
      <g transform="translate(300 134) scale(2.35)">${flor(id, humor)}</g>`;
  }
  const { petala } = tracos(id);
  return `${chao}
    <path d="M236 302C240 220 240 150 292 146" fill="none" stroke="#6cc08b" stroke-width="9" stroke-linecap="round"/>
    <path d="${FOLHA}" fill="#6cc08b" transform="translate(238 292) rotate(-38) scale(.7)"/>
    <g transform="translate(312 168) rotate(24) scale(2.05)">${flor(id, humor)}</g>
    <path d="${PETALA}" fill="${petala}" transform="translate(196 306) rotate(82)"/>
    <g transform="translate(496 84) rotate(-20)">
      <path d="M44 -20C86 -34 90 34 44 26" fill="none" stroke="#e39a12" stroke-width="9"/>
      <path d="M-38 22L-92 -18" stroke="#e39a12" stroke-width="13" stroke-linecap="round"/>
      <path d="M-104 -6L-84 -34" stroke="#ffc83d" stroke-width="11" stroke-linecap="round"/>
      <path d="M-42 -34H46L40 40H-36Z" fill="#ffc83d"/>
      <ellipse cx="2" cy="-34" rx="44" ry="8" fill="#e39a12"/>
    </g>
    <g fill="#8fc7ff"><path d="${GOTA}" transform="translate(396 146)"/><path d="${GOTA}" transform="translate(412 178) scale(.8)"/><path d="${GOTA}" transform="translate(388 196) scale(.7)"/></g>`;
}

async function png(svg: string, largura: number, altura: number) {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const imagem = new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={largura} height={altura} alt="" />,
    { width: largura, height: altura },
  );
  return Buffer.from(await imagem.arrayBuffer());
}

export function cenaPng(id: string, humor: "feliz" | "sede") {
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340" width="1200" height="680">${cena(id, humor)}</svg>`,
    1200,
    680,
  );
}

/** Margarida pequena, para as linhas do relatório. */
export function florPng(id: string, humor: Humor) {
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="120" height="120"><circle r="60" fill="#1e3a8a"/>${flor(id, humor)}</svg>`,
    120,
    120,
  );
}
