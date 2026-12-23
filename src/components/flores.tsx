const PETALAS = Array.from({ length: 16 }, (_, i) => i * 22.5);
export const PETALA =
  "M0 -12C-8 -22 -11 -40 -6 -49C-4 -53 4 -53 6 -49C11 -40 8 -22 0 -12Z";

function Margarida({ x, y, escala }: { x: number; y: number; escala: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`}>
      <g className="desabrochar">
        <g fill="var(--color-petala-sombra)" transform="rotate(11.25)">
          {PETALAS.map((a) => (
            <path key={a} d={PETALA} transform={`rotate(${a})`} />
          ))}
        </g>
        <circle r="24" fill="var(--color-petala)" />
        <g
          fill="var(--color-petala)"
          stroke="var(--color-petala-sombra)"
          strokeWidth=".7"
        >
          {PETALAS.map((a) => (
            <path key={a} d={PETALA} transform={`rotate(${a}) scale(.94)`} />
          ))}
        </g>
        <circle r="15" fill="var(--color-miolo-sombra)" />
        <circle cx="-1.2" cy="-1.5" r="13" fill="var(--color-miolo)" />
      </g>
    </g>
  );
}

export function CenaMargaridas({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 640"
      className={className}
      role="img"
      aria-label="Ilustração de três margaridas brancas crescendo em um campo verde"
    >
      <g fill="none" stroke="var(--color-caule)" strokeLinecap="round">
        <path d="M372 230C392 380 350 500 366 650" strokeWidth="13" />
        <path d="M132 390C150 480 178 560 172 650" strokeWidth="9" />
        <path d="M556 452C552 530 520 590 524 650" strokeWidth="8" />
        <path d="M250 520C252 570 244 610 250 650" strokeWidth="6" />
      </g>
      <g fill="var(--color-caule)">
        <path d="M364 520C300 500 262 450 256 396C318 410 362 456 364 520Z" />
        <path d="M362 580C420 566 456 522 462 474C404 486 364 526 362 580Z" />
        <path d="M172 610C128 602 98 572 88 534C134 540 168 568 172 610Z" />
        <path d="M250 528C232 516 230 488 250 466C270 488 268 516 250 528Z" />
      </g>
      <path
        d="M250 506C240 494 241 478 250 466C259 478 260 494 250 506Z"
        fill="var(--color-petala)"
      />
      <Margarida x={372} y={222} escala={4} />
      <Margarida x={126} y={384} escala={2.2} />
      <Margarida x={558} y={446} escala={1.55} />
    </svg>
  );
}

/** Topo da janela de confirmação, com a mesma cena dos e-mails. */
export function MargaridaFeliz({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 448 170" className={className} aria-hidden="true">
      <rect width="448" height="170" fill="var(--color-ceu)" />
      <path d="M0 148Q224 116 448 148V170H0Z" fill="var(--color-campo)" />
      <path
        d="M224 80C228 105 220 125 224 146"
        fill="none"
        stroke="var(--color-caule)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <g fill="var(--color-caule)">
        <path d="M224 148C190 150 166 136 156 110C188 108 214 122 224 148Z" />
        <path d="M224 148C258 150 282 136 292 110C260 108 234 122 224 148Z" />
      </g>
      <Margarida x={224} y={64} escala={1} />
      <g transform="translate(223 63) scale(.95)">
        <g fill="var(--color-tinta)">
          <circle cx="-4.5" cy="-2.5" r="1.8" />
          <circle cx="4.5" cy="-2.5" r="1.8" />
        </g>
        <path
          d="M-5.5 3Q0 9 5.5 3"
          fill="none"
          stroke="var(--color-tinta)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** Uma flor por sócio da meta; acima de 100, cada flor vale 1% da meta. */
export function Jardim({ total, abertas }: { total: number; abertas: number }) {
  return (
    <div aria-hidden="true">
      <svg width="0" height="0" className="absolute">
        <symbol id="flor-aberta" viewBox="0 0 40 64">
          <path d="M20 20V64" stroke="var(--color-caule)" strokeWidth="2.5" />
          <g transform="translate(20 20) scale(.38)">
            {PETALAS.filter((_, i) => i % 2 === 0).map((a) => (
              <path
                key={a}
                d={PETALA}
                fill="var(--color-petala)"
                transform={`rotate(${a}) scale(1.3 1)`}
              />
            ))}
            <circle r="15" fill="var(--color-miolo)" />
          </g>
        </symbol>
        <symbol id="flor-botao" viewBox="0 0 40 64">
          <path d="M20 32V64" stroke="var(--color-caule)" strokeWidth="2.5" />
          <path
            d="M20 52C12 51 8 46 7 40C14 41 19 45 20 52Z"
            fill="var(--color-caule)"
          />
          <path
            d="M20 20C15 25 15 31 20 35C25 31 25 25 20 20Z"
            fill="var(--color-petala)"
          />
          <path
            d="M13 27C13 35 16 38 20 38C24 38 27 35 27 27C24 28 22 30 20 33C18 30 16 28 13 27Z"
            fill="var(--color-caule)"
          />
        </symbol>
      </svg>
      <div className="grid grid-cols-10 sm:grid-cols-20">
        {Array.from({ length: total }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 40 64"
            className="w-full"
            style={{ transform: `translateY(${((i * 7) % 5) * 4 - 8}%)` }}
          >
            <use href={i < abertas ? "#flor-aberta" : "#flor-botao"} />
          </svg>
        ))}
      </div>
    </div>
  );
}
