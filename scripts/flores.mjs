// Gera as ilustrações dos e-mails: node flores.mjs <pasta> [nome...]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
const SS = 2,
  OW = 1200,
  OH = 680,
  W = OW * SS,
  H = OH * SS;
// ---------- vetores
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1)),
  mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
const hex = (h) =>
  [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// ---------- malha
let tris;
const grade = (nu, nv, f, cor, m = {}) => {
  const P = [],
    N = [];
  for (let i = 0; i <= nu; i++)
    for (let k = 0; k <= nv; k++) P.push(f(i / nu, (k / nv) * 2 - 1));
  const at = (i, k) => P[clamp(i, 0, nu) * (nv + 1) + clamp(k, 0, nv)];
  for (let i = 0; i <= nu; i++)
    for (let k = 0; k <= nv; k++)
      N.push(
        norm(
          cross(
            sub(at(i + 1, k), at(i - 1, k)),
            sub(at(i, k + 1), at(i, k - 1)),
          ),
        ),
      );
  const vert = (i, k) => {
    const q = i * (nv + 1) + k;
    return { p: P[q], n: N[q], c: cor(i / nu, (k / nv) * 2 - 1) };
  };
  const V = [];
  for (let i = 0; i <= nu; i++)
    for (let k = 0; k <= nv; k++) V.push(vert(i, k));
  for (let i = 0; i < nu; i++)
    for (let k = 0; k < nv; k++) {
      const a = i * (nv + 1) + k,
        b = a + nv + 1;
      tris.push([V[a], V[b], V[a + 1], m], [V[a + 1], V[b], V[b + 1], m]);
    }
};
const esfera = (c, r, cor, m, eixo = [0, 1, 0], alonga = 1) => {
  const a = norm(eixo),
    e1 = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
    e2 = cross(a, e1);
  grade(
    5,
    8,
    (u, v) => {
      const t = u * Math.PI,
        p = v * Math.PI,
        s = Math.sin(t) * r;
      return add(
        c,
        add(
          mul(a, Math.cos(t) * r * alonga),
          add(mul(e1, s * Math.cos(p)), mul(e2, s * Math.sin(p))),
        ),
      );
    },
    () => cor,
    { ...m, fora: c },
  );
};
const bez = (P, t) => {
  let q = P;
  while (q.length > 1) q = q.slice(1).map((b, i) => mix(q[i], b, t));
  return q[0];
};
const tubo = (P, r0, r1, cor) => {
  const n = 40,
    pts = Array.from({ length: n + 1 }, (_, i) => bez(P, i / n));
  grade(
    n,
    12,
    (u, v) => {
      const i = Math.round(u * n),
        d = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])),
        e1 = norm(cross(d, [0, 0, 1])),
        e2 = cross(d, e1),
        r = r0 + (r1 - r0) * u,
        a = v * Math.PI;
      return add(
        pts[i],
        add(mul(e1, Math.cos(a) * r), mul(e2, Math.sin(a) * r)),
      );
    },
    (u, v) => mul(cor(u), 1 + 0.05 * Math.sin(v * 20)),
    { tr: 0.1, spec: 0.12, linha: pts },
  );
};
// ---------- lâmina: pétala ou folha, com curvatura própria e peso
const PERFIL = {
  redonda: (u) =>
    (0.34 + 0.66 * sm(0, 0.62, u)) *
    Math.sqrt(clamp(1 - Math.pow(clamp((u - 0.78) / 0.22), 2.3))),
  ponta: (u) =>
    Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0.02, 1), 0.72)), 0.75) +
    0.02,
  folha: (u) =>
    Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0.01, 1), 0.62)), 0.9) + 0.03,
};
const lamina = (o, R) => {
  const {
    p,
    dir,
    cima,
    L,
    larg,
    perfil = "redonda",
    curva = 0,
    peso = 0,
    concha = 0.2,
    sulco = 0.05,
    torce = 0,
    amassa = 0,
    cor,
    m,
  } = o;
  const n = 32,
    lado0 = norm(cross(cima, dir)),
    linha = [],
    fase = R() * 9;
  let q = p;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const d = norm(
      add(add(dir, mul(cima, -curva * t * t)), [
        0,
        -peso * 2.4 * Math.pow(t, 1.3),
        0,
      ]),
    );
    let lado = norm(sub(lado0, mul(d, dot(lado0, d)))),
      nn = cross(d, lado);
    const a = torce * t;
    const l2 = add(mul(lado, Math.cos(a)), mul(nn, Math.sin(a))),
      n2 = add(mul(nn, Math.cos(a)), mul(lado, -Math.sin(a)));
    linha.push([q, l2, n2]);
    q = add(q, mul(d, L / n));
  }
  grade(
    n,
    12,
    (g, v) => {
      const u = 1 - (1 - g) ** 1.6,
        q0 = u * n,
        i0 = Math.min(n - 1, Math.floor(q0)),
        [c, l, nn] = [0, 1, 2].map((k) =>
          mix(linha[i0][k], linha[i0 + 1][k], q0 - i0),
        ),
        w = larg * PERFIL[perfil](u);
      const enrola = concha + amassa * 0.9 * u,
        ondula =
          amassa *
          0.5 *
          Math.sin(u * 11 + fase + v * 2) *
          (0.3 + Math.abs(v)) *
          u;
      const x = v * (1 - 0.35 * enrola * enrola * v * v);
      return add(
        c,
        add(
          mul(l, x * w),
          mul(nn, w * (enrola * v * v + sulco * Math.cos(v * 9.4) + ondula)),
        ),
      );
    },
    (g, v) => cor(1 - (1 - g) ** 1.6, v),
    m,
  );
  return linha[n][0];
};
// ---------- espécies
const V1 = hex("#6f9f45"),
  V2 = hex("#3f7a35"),
  SECO = [hex("#c9a878"), hex("#8a5f37"), hex("#e2cfa8")];
const ESP = {
  margarida: {
    camadas: [
      { n: 19, L: 1.12, w: 0.165, el: 0.02, curva: 0.18 },
      { n: 19, L: 1.03, w: 0.155, el: 0.2, curva: 0.3 },
    ],
    perfil: "redonda",
    base: hex("#dfe3cf"),
    meio: hex("#fbfaf4"),
    ponta: hex("#ffffff"),
    r: 0.36,
    domo: 0.17,
    flor: 330,
    fc: [hex("#d99a12"), hex("#f7b916"), hex("#ffd23f")],
    tam: 0.027,
    folha: [0.95, 0.16],
  },
  girassol: {
    camadas: [
      { n: 21, L: 0.92, w: 0.19, el: 0.0, curva: 0.12 },
      { n: 21, L: 0.86, w: 0.175, el: 0.18, curva: 0.22 },
      { n: 17, L: 0.66, w: 0.14, el: 0.42, curva: 0.3 },
    ],
    perfil: "ponta",
    base: hex("#e88a08"),
    meio: hex("#fbb511"),
    ponta: hex("#ffd034"),
    r: 0.55,
    domo: 0.13,
    flor: 620,
    fc: [hex("#2e1a0e"), hex("#5b3417"), hex("#b87420")],
    tam: 0.03,
    folha: [1.15, 0.36],
  },
  gerbera: {
    camadas: [
      { n: 27, L: 1.06, w: 0.115, el: 0.0, curva: 0.16 },
      { n: 27, L: 0.98, w: 0.11, el: 0.16, curva: 0.26 },
      { n: 30, L: 0.42, w: 0.05, el: 0.55, curva: 0.4 },
    ],
    perfil: "redonda",
    base: hex("#d63b57"),
    meio: hex("#f2607a"),
    ponta: hex("#ff93a2"),
    r: 0.27,
    domo: 0.1,
    flor: 210,
    fc: [hex("#4a1c22"), hex("#8c3a35"), hex("#f0c069")],
    tam: 0.024,
    folha: [0.95, 0.24],
  },
};
const base3 = (a) => {
  const e1 = norm(cross(Math.abs(a[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], a));
  return [e1, cross(a, e1)];
};
const corPetala = (e, seca, R) => {
  const tom = 0.94 + R() * 0.1,
    f = R() * 9,
    s = seca * (0.8 + R() * 0.3);
  return (u, v) => {
    let c =
      u < 0.45
        ? mix(e.base, e.meio, sm(0, 0.45, u))
        : mix(e.meio, e.ponta, sm(0.45, 1, u));
    c = mul(
      c,
      tom *
        (1 - 0.055 * (0.5 + 0.5 * Math.sin(v * 17))) *
        (0.62 + 0.38 * sm(0, 0.3, u)),
    );
    if (s > 0) {
      const q = mix(
        mix(SECO[2], SECO[0], sm(0.1, 0.8, u)),
        SECO[1],
        clamp(
          sm(0.72, 1, u + 0.07 * Math.sin(v * 5 + f)) * 0.85 + 0.35 * v * v * u,
        ),
      );
      c = mix(
        c,
        mul(
          mix(q, e.meio, 0.16),
          tom * (1 - 0.1 * (0.5 + 0.5 * Math.sin(v * 21 + f))),
        ),
        clamp(s),
      );
    }
    return c;
  };
};
function cabeca(nome, C, a, { peso = 0, seca = 0, falta = 0, esc = 1 }, R) {
  if (nome === "tulipa") return tulipa(C, a, { peso, seca, esc }, R);
  const e = ESP[nome],
    [e1, e2] = base3(a);
  e.camadas.forEach((k, ci) => {
    for (let i = 0; i < k.n; i++) {
      if (R() < falta) continue;
      const f = ((i + ci * 0.5) / k.n) * 2 * Math.PI + (R() - 0.5) * 0.09,
        r = add(mul(e1, Math.cos(f)), mul(e2, Math.sin(f))),
        el = k.el + (R() - 0.5) * 0.13;
      lamina(
        {
          p: add(
            C,
            mul(add(mul(r, e.r * 0.8), mul(a, -0.03 + ci * 0.035)), esc),
          ),
          dir: norm(add(mul(r, Math.cos(el)), mul(a, Math.sin(el)))),
          cima: a,
          L: k.L * esc * (0.94 + R() * 0.12) * (1 - 0.1 * seca),
          larg: k.w * esc * (1 - 0.18 * seca),
          perfil: e.perfil,
          curva: k.curva * (0.7 + R() * 0.8),
          peso: peso * (0.75 + R() * 0.5),
          concha: 0.16 + 0.3 * seca,
          torce: (R() - 0.5) * (0.25 + 1.5 * seca),
          amassa: seca * 0.75,
          cor: corPetala(e, seca, R),
          m: { tr: 0.42 - 0.15 * seca, spec: 0.05 },
        },
        R,
      );
    }
  });
  // miolo em espiral áurea
  for (let i = 0; i < e.flor; i++) {
    const t = Math.sqrt((i + 0.5) / e.flor),
      f = i * 2.39996,
      r = e.r * t,
      h =
        e.domo * (1 - t * t) +
        (nome === "girassol" ? 0.05 * sm(0.45, 0.85, t) : 0);
    const c =
      t < 0.55
        ? mix(e.fc[0], e.fc[1], t / 0.55)
        : mix(e.fc[1], e.fc[2], (t - 0.55) / 0.45);
    esfera(
      add(
        C,
        mul(
          add(
            mul(a, h),
            add(mul(e1, Math.cos(f) * r), mul(e2, Math.sin(f) * r)),
          ),
          esc,
        ),
      ),
      e.tam * esc * (0.8 + 0.35 * t),
      mul(mix(c, SECO[1], seca * 0.65), 0.85 + R() * 0.3),
      { tr: 0.05, spec: 0.12 },
      a,
      1.7,
    );
  }
  grade(
    8,
    24,
    (u, v) => {
      const r = e.r * 0.99 * u,
        f = v * Math.PI;
      return add(
        C,
        mul(
          add(
            mul(a, e.domo * (1 - u * u) - 0.02),
            add(mul(e1, Math.cos(f) * r), mul(e2, Math.sin(f) * r)),
          ),
          esc,
        ),
      );
    },
    () => mul(mix(e.fc[0], SECO[1], seca * 0.6), 0.5),
    { tr: 0 },
  );
  // cálice
  for (let i = 0; i < 26; i++) {
    const f = (i / 26) * 2 * Math.PI,
      r = add(mul(e1, Math.cos(f)), mul(e2, Math.sin(f)));
    lamina(
      {
        p: add(C, mul(a, -0.2 * esc)),
        dir: norm(add(r, mul(a, 0.28 + (i % 2) * 0.12))),
        cima: a,
        L: e.r * 1.25 * esc,
        larg: 0.085 * esc,
        perfil: "folha",
        curva: -0.3,
        concha: 0.2,
        cor: () => mix(V2, SECO[1], seca * 0.55),
        m: { tr: 0.15 },
      },
      R,
    );
  }
}
function tulipa(C, a, { peso, seca, esc }, R) {
  const [e1, e2] = base3(a),
    abre = seca * 0.2 + peso * 0.1;
  const base = hex("#f2b26b"),
    meio = hex("#e8433f"),
    ponta = hex("#ff7d63");
  for (const [camada, k0] of [
    [0, 0],
    [1, 0.5],
  ])
    for (let i = 0; i < 3; i++) {
      const f0 = ((i + k0) / 3) * 2 * Math.PI + 0.35,
        tom = 0.94 + R() * 0.12,
        fase = R() * 9,
        solta = abre * (0.6 + R() * 0.9),
        raio = camada ? 0.64 : 0.57;
      grade(
        30,
        22,
        (u, v) => {
          const r =
              raio *
                Math.pow(
                  Math.sin(Math.PI * clamp(0.03 + 0.8 * Math.pow(u, 0.62))),
                  0.75,
                ) *
                (1 - 0.12 * u) +
              solta * u * u * 0.9 +
              0.02,
            h = 1.55 * u - solta * u * u * 0.75;
          const larg =
            1.12 *
              Math.pow(
                clamp(1 - Math.pow(clamp((u - 0.42) / 0.58), 2.1)),
                0.62,
              ) +
            0.02;
          const f = f0 + v * larg;
          const rr =
            r * (1 + 0.05 * v * v * (camada ? 1 : -1)) +
            0.02 * Math.cos(v * 3) * u +
            seca * 0.05 * Math.sin(u * 9 + v * 4 + fase) * u;
          return add(
            C,
            mul(
              add(
                mul(a, h - 0.02),
                add(mul(e1, Math.cos(f) * rr), mul(e2, Math.sin(f) * rr)),
              ),
              esc,
            ),
          );
        },
        (u, v) => {
          let c = mix(
            mix(base, meio, sm(0.02, 0.28, u)),
            ponta,
            sm(0.55, 1, u) * 0.75 + 0.3 * sm(0.6, 1, Math.abs(v)) * u,
          );
          c = mul(
            c,
            tom *
              (1 - 0.07 * (0.5 + 0.5 * Math.sin(v * 26 + 4 * u))) *
              (camada ? 1 : 0.86),
          );
          if (seca)
            c = mix(
              c,
              mix(
                mix(SECO[0], meio, 0.3),
                SECO[1],
                sm(0.6, 1, u + 0.12 * Math.sin(v * 7 + fase)),
              ),
              seca * 0.6,
            );
          return c;
        },
        { tr: 0.35, spec: 0.16 },
      );
    }
}
// ---------- cena
function relva(R, seca) {
  grade(
    60,
    60,
    (u, v) => {
      const z = 6 - u * 27,
        x = v * (6 + u * 26);
      return [
        x,
        -2.02 +
          0.09 * Math.sin(x * 0.9 + z) +
          0.05 * Math.sin(x * 2.3 - z * 1.7),
        z,
      ];
    },
    () => mul(mix(hex("#2f5a2a"), hex("#5a4a2c"), seca * 0.55), 0.55),
    { tr: 0 },
  );
  for (let i = 0; i < 6800; i++) {
    const z = 3.1 - Math.pow(R(), 1.5) * 15,
      x = (R() * 2 - 1) * (4.6 + (3.1 - z) * 0.62),
      h = (0.16 + R() * 0.3) * (z > 0.6 ? 0.62 : 1),
      t = R(),
      c = mix(
        mix(hex("#3d7a34"), hex("#8fbf55"), t),
        mix(hex("#8d8a4a"), hex("#b9a467"), t),
        seca * (R() < 0.6 ? 0.75 : 0.25),
      );
    const y =
        -2.02 +
        0.09 * Math.sin(x * 0.9 + z) +
        0.05 * Math.sin(x * 2.3 - z * 1.7),
      dx = (R() - 0.5) * 0.3,
      dz = (R() - 0.5) * 0.2,
      w = 0.014 + R() * 0.012;
    grade(
      4,
      1,
      (u, v) => [
        x + dx * u * u + v * w * (1 - u * 0.95),
        y - 0.02 + h * u,
        z + dz * u * u,
      ],
      (u) => mul(c, 0.3 + 0.75 * u),
      { tr: 0.35, grama: 1 },
    );
  }
}
function planta(nome, humor, x, z, esc, R, viva = 1) {
  const seca = humor === "seca" ? 1 : 0,
    sede = humor === "sede" ? 1 : 0,
    tul = nome === "tulipa",
    P0 = [x + (seca ? -0.75 : sede ? -0.35 : -0.18) * esc, -2.06, z];
  let C, a;
  if (seca) {
    C = [x + 0.5 * esc, -2.06 + 2.3 * esc, z + 0.15];
    a = norm([0.42, -0.86, 0.32]);
  } else if (sede) {
    C = [x + 0.42 * esc, -2.06 + (tul ? 2.35 : 2.3) * esc, z + 0.1];
    a = norm(tul ? [0.93, -0.12, 0.35] : [0.46, -0.12, 0.88]);
  } else {
    C = [x + (tul ? 0.02 : 0.05) * esc, -2.06 + (tul ? 1.75 : 2.6) * esc, z];
    a = norm(tul ? [0.1, 0.97, 0.2] : [0.16, 0.36, 0.92]);
  }
  const trás = add(C, mul(a, tul ? 0 : -0.16 * esc)),
    pts = seca
      ? [
          P0,
          add(P0, [-0.12 * esc, 2.0 * esc, 0]),
          add(P0, [0.2 * esc, 3.75 * esc, 0]),
          add(trás, mul(a, -1.05 * esc)),
          trás,
        ]
      : [
          P0,
          add(P0, [sede ? -0.1 * esc : 0, (sede ? 1.7 : 1.2) * esc, 0]),
          add(trás, mul(a, (sede ? -1.05 : tul ? -0.6 : -0.75) * esc)),
          trás,
        ];
  const vc = (u) =>
    mix(
      mix(V2, V1, u),
      mix(hex("#7d7a3c"), hex("#a08a4e"), u),
      seca * 0.85 + sede * 0.2,
    );
  tubo(pts, 0.062 * esc, 0.047 * esc, vc);
  const [fl, fw] = tul ? [1.75, 0.2] : ESP[nome].folha,
    nf = tul ? 3 : 4;
  for (let i = 0; i < nf; i++) {
    const t = tul ? 0.02 : 0.12 + i * 0.13,
      p = bez(pts, t),
      s = i % 2 ? 1 : -1;
    lamina(
      {
        p,
        dir: norm(
          tul
            ? [s * (0.3 + i * 0.12), 1, 0.35 - i * 0.3]
            : [s, 0.75, 0.35 + (i % 3) * 0.12],
        ),
        cima: norm([-s * 0.7, 0.8, 0.35]),
        L: fl * esc * (1 - i * 0.12),
        larg: fw * esc,
        perfil: "folha",
        curva: 0.25,
        peso: 0.12 + 0.2 * sede + 0.75 * seca,
        concha: 0.3 + 0.3 * seca,
        sulco: 0.04,
        torce: s * (0.2 + seca),
        amassa: seca * 0.7,
        cor: (u, v) =>
          mul(
            mix(
              mix(V2, V1, 0.25 + 0.6 * u),
              mix(SECO[0], SECO[1], u),
              seca * 0.75,
            ),
            (1 - 0.18 * Math.exp(-v * v * 160)) *
              (0.92 + 0.08 * Math.sin(v * 14 + u * 22)),
          ),
        m: { tr: 0.3, spec: 0.1 },
      },
      R,
    );
  }
  cabeca(
    nome,
    C,
    a,
    {
      peso: seca ? 1.05 : sede ? 0.4 : 0.02,
      seca: seca * 1.15 + sede * 0.14,
      falta: seca ? 0.2 : 0,
      esc,
    },
    R,
  );
  if (seca && viva) {
    for (const [px, pz, g] of [
      [1.55, 0.6, 0.4],
      [2.15, 0.1, 2.2],
      [1.05, 1.0, 1.2],
      [-1.9, 0.5, 2.9],
    ]) {
      const e = tul
        ? {
            base: hex("#f2b26b"),
            meio: hex("#e8433f"),
            ponta: hex("#ff7d63"),
            camadas: [{ L: 1.0, w: 0.36 }],
          }
        : ESP[nome];
      lamina(
        {
          p: [x + px, -1.78, z + pz],
          dir: norm([Math.cos(g), 0.12, Math.sin(g) * 0.5]),
          cima: [0, 0.8, 0.6],
          L: e.camadas[0].L * 0.62,
          larg: e.camadas[0].w * 0.72,
          perfil: tul ? "folha" : "redonda",
          curva: 0.5,
          concha: 0.25,
          torce: 0.3,
          amassa: 0.35,
          cor: corPetala(e, 0.9, R),
          m: { tr: 0.3 },
        },
        R,
      );
    }
    // broto novo: a raiz continua viva
    const B = [P0[0] - 0.42, -2.05, z + 0.55],
      T = add(B, [0.05, 0.62, 0.05]);
    tubo([B, add(B, [-0.05, 0.35, 0]), T], 0.034, 0.026, () => hex("#8fce4a"));
    for (const [s, l] of [
      [-1, 0.52],
      [1, 0.46],
    ])
      lamina(
        {
          p: T,
          dir: norm([s, 0.75, 0.3]),
          cima: norm([-s * 0.5, 0.8, 0.5]),
          L: l,
          larg: 0.14,
          perfil: "folha",
          curva: 0.45,
          concha: 0.3,
          cor: (u, v) =>
            mul(
              mix(hex("#79c23d"), hex("#b6e56a"), u),
              1 - 0.15 * Math.exp(-v * v * 120),
            ),
          m: { tr: 0.45, spec: 0.2 },
        },
        R,
      );
  }
}
// ---------- render
const LUZ = norm([-0.55, 0.8, 0.72]),
  D = 11,
  CY = -1.35,
  ESCALA = H / 4.4;
const proj = (p) => {
  const k = D / (D - p[2]);
  return [
    W / 2 + p[0] * k * ESCALA,
    H / 2 - ((p[1] - CY) * k + CY) * ESCALA,
    p[2],
  ];
};
function raster(w, h, f, pixel) {
  for (const t of tris) {
    const A = f(t[0]),
      B = f(t[1]),
      C = f(t[2]);
    if (!A || !B || !C) continue;
    const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (Math.abs(ar) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))),
      x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0]))),
      y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))),
      y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5,
          py = y + 0.5,
          wb = ((px - A[0]) * (C[1] - A[1]) - (py - A[1]) * (C[0] - A[0])) / ar,
          wc = ((B[0] - A[0]) * (py - A[1]) - (B[1] - A[1]) * (px - A[0])) / ar,
          wa = 1 - wb - wc;
        if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
        pixel(x, y, wa * A[2] + wb * B[2] + wc * C[2], t, wa, wb, wc);
      }
  }
}
function render(humor) {
  const SM = 3000,
    SE = 5.2,
    l1 = norm(cross([0, 1, 0], LUZ)),
    l2 = cross(LUZ, l1),
    smap = new Float32Array(SM * SM).fill(-1e9);
  const lp = (p) => [
    ((dot(p, l1) / SE) * 0.5 + 0.5) * SM,
    ((dot(p, l2) / SE) * 0.5 + 0.5) * SM,
    dot(p, LUZ),
  ];
  raster(
    SM,
    SM,
    (v) => lp(v.p),
    (x, y, z, t) => {
      if (!t[3].grama && z > smap[y * SM + x]) smap[y * SM + x] = z;
    },
  );
  const zb = new Float32Array(W * H).fill(-1e9),
    img = new Float32Array(W * H * 3),
    R = rng(5);
  const frio = humor === "seca" ? 0.4 : humor === "sede" ? 0.15 : 0,
    alto = mix(hex("#2459b0"), hex("#3b5680"), frio * 1.6),
    baixo = mix(hex("#a5d6ee"), hex("#cfd0c4"), frio * 1.6),
    sol = mix(hex("#fff3cf"), hex("#f3dfb4"), frio);
  const bok = Array.from({ length: 26 }, () => [
    R() * W,
    H * (0.42 + R() * 0.42),
    (18 + R() * 60) * SS,
    R() * 0.09,
  ]);
  const fundo = (x, y) => {
    let c = mix(alto, baixo, sm(0.05, 0.86, y / H) * 0.85);
    const g = Math.exp(
      -(((x - W * 0.16) / (W * 0.4)) ** 2 + ((y - H * 0.42) / (H * 0.5)) ** 2),
    );
    c = add(c, mul(sol, g * 0.24));
    for (const [bx, by, br, bi] of bok) {
      const d = Math.hypot(x - bx, y - by) / br;
      if (d < 1)
        c = add(
          c,
          mul(bi > 0.045 ? sol : hex("#9fd08a"), bi * (1 - sm(0.82, 1, d))),
        );
    }
    return c;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = fundo(x, y),
        q = (y * W + x) * 3;
      img[q] = c[0];
      img[q + 1] = c[1];
      img[q + 2] = c[2];
    }
  const taps = Array.from({ length: 14 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 14) * 20,
      f = i * 2.4;
    return [Math.cos(f) * r, Math.sin(f) * r];
  });
  const prof = new Float32Array(W * H).fill(-1e9);
  raster(
    W,
    H,
    (v) => proj(v.p),
    (x, y, z) => {
      if (z > prof[y * W + x]) prof[y * W + x] = z;
    },
  );
  raster(
    W,
    H,
    (v) => proj(v.p),
    (x, y, z, t, a, b, c) => {
      const i = y * W + x;
      if (z < prof[i] - 1e-5 || zb[i] >= z) return;
      zb[i] = z;
      const [A, B, C, m] = t,
        f = (k, n) => a * A[k][n] + b * B[k][n] + c * C[k][n];
      const p = [f("p", 0), f("p", 1), f("p", 2)],
        cor = [f("c", 0), f("c", 1), f("c", 2)],
        ver = norm(sub([0, CY, D], p));
      let n = norm([f("n", 0), f("n", 1), f("n", 2)]);
      if (dot(n, ver) < 0) n = mul(n, -1);
      const L = lp(add(p, mul(n, 0.012)));
      let luz = 0;
      const gi = R() * 6.28,
        cg = Math.cos(gi),
        sg = Math.sin(gi);
      if (Math.abs(p[0]) < 5 && p[2] > -4) {
        for (const [u, v] of taps) {
          const q =
            Math.round(L[1] + u * sg + v * cg) * SM +
            Math.round(L[0] + u * cg - v * sg);
          if (!(smap[q] > L[2] + 0.02)) luz++;
        }
        luz /= taps.length;
        if (m.grama) luz = 0.45 + 0.55 * luz;
      } else luz = 0.85;
      const nl = dot(n, LUZ),
        dif = m.grama ? 0.7 : clamp(nl * 0.88 + 0.12),
        tr = (m.tr || 0) * clamp(-nl * 0.8 + 0.25),
        hv = norm(add(LUZ, ver)),
        esp = (m.spec || 0) * Math.pow(clamp(dot(n, hv)), 28),
        borda = Math.pow(1 - clamp(dot(n, ver)), 3) * 0.16;
      const amb = mix([0.13, 0.15, 0.14], [0.36, 0.44, 0.6], n[1] * 0.5 + 0.5);
      const sl = [1.72, 1.56, 1.3];
      let o = cor.map(
        (k, q) =>
          k *
            (sl[q] * (dif * luz + tr * (0.35 + 0.65 * luz)) +
              amb[q] * (0.72 + 0.28 * luz)) +
          sl[q] * esp * luz +
          borda * amb[q],
      );
      const nev = sm(-0.8, -13, z) * 0.9;
      if (nev > 0) o = mix(o, mix(baixo, sol, 0.12), nev);
      const q = i * 3;
      img[q] = o[0];
      img[q + 1] = o[1];
      img[q + 2] = o[2];
    },
  );
  // desfoque do fundo distante + brilho suave
  const out = Buffer.alloc((OW * 3 + 1) * OH),
    tm = (v) => {
      v *= 0.92;
      v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
      return Math.pow(clamp(v), 1 / 2.2);
    };
  const longe = new Float32Array(OW * OH),
    px = new Float32Array(OW * OH * 3);
  for (let y = 0; y < OH; y++)
    for (let x = 0; x < OW; x++) {
      const q = y * OW + x;
      for (let j = 0; j < SS; j++)
        for (let i = 0; i < SS; i++) {
          const s = (y * SS + j) * W + x * SS + i;
          longe[q] += (zb[s] < -1.6 ? 1 : 0) / (SS * SS);
          for (let k = 0; k < 3; k++)
            px[q * 3 + k] += img[s * 3 + k] / (SS * SS);
        }
    }
  const gx = Array.from({ length: 36 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 36) * 9,
      f = i * 2.4;
    return [Math.round(Math.cos(f) * r), Math.round(Math.sin(f) * r)];
  });
  for (let y = 0; y < OH; y++) {
    out[y * (OW * 3 + 1)] = 0;
    for (let x = 0; x < OW; x++) {
      const q = y * OW + x,
        c = [px[q * 3], px[q * 3 + 1], px[q * 3 + 2]];
      if (longe[q] > 0) {
        let s = [0, 0, 0],
          w = 0;
        for (const [dx, dy] of gx) {
          const X = clamp(x + dx, 0, OW - 1),
            Y = clamp(y + dy, 0, OH - 1),
            r = Y * OW + X,
            k = longe[r];
          w += k;
          for (let j = 0; j < 3; j++) s[j] += px[r * 3 + j] * k;
        }
        if (w > 0)
          for (let j = 0; j < 3; j++)
            c[j] = c[j] * (1 - longe[q]) + (s[j] / w) * longe[q];
      }
      const vin =
          1 -
          0.2 * Math.pow(Math.hypot(x / OW - 0.5, y / OH - 0.5) * 1.35, 2.4),
        g = (R() - 0.5) * 0.012;
      for (let j = 0; j < 3; j++)
        out[y * (OW * 3 + 1) + 1 + x * 3 + j] = Math.round(
          clamp(tm(c[j] * vin) + g) * 255,
        );
    }
  }
  const T = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    }),
    crc = (b) => {
      let c = ~0;
      for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8);
      return ~c >>> 0;
    };
  const bl = (t, d) => {
      const b = Buffer.concat([Buffer.from(t), d]),
        l = Buffer.alloc(4),
        e = Buffer.alloc(4);
      l.writeUInt32BE(d.length);
      e.writeUInt32BE(crc(b));
      return Buffer.concat([l, b, e]);
    },
    ih = Buffer.alloc(13);
  ih.writeUInt32BE(OW, 0);
  ih.writeUInt32BE(OH, 4);
  ih[8] = 8;
  ih[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bl("IHDR", ih),
    bl("IDAT", zlib.deflateSync(out)),
    bl("IEND", Buffer.alloc(0)),
  ]);
}
const [pasta, ...nomes] = process.argv.slice(2);
for (const nome of nomes) {
  const [esp, humor] = nome.split("-"),
    R = rng(42),
    t = Date.now();
  tris = [];
  relva(R, humor === "seca" ? 1 : humor === "sede" ? 0.3 : 0);
  if (humor === "feliz")
    for (const [x, z, e] of [
      [-4.6, -5.5, 0.95],
      [4.9, -6.5, 1.0],
      [3.3, -9, 1.0],
      [-7.2, -9, 1.05],
    ])
      planta(esp, "feliz", x, z, e, R, 0);
  planta(esp, humor, 0, 0, 1, R);
  fs.writeFileSync(path.join(pasta, nome + ".png"), render(humor));
  console.log(nome, tris.length, Date.now() - t, "ms");
}
