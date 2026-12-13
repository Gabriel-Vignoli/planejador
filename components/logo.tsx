import clsx from "clsx";

// Um "p" de pedra; girado meia-volta, ele vira o "d" de dia e os dois se encaixam.
// O mesmo contorno está em app/icon.svg e public/icon.svg.
const STONE =
  "M37 188C22 188 14 178 14 162V70C14 32 40 12 78 12C112 12 130 28 130 54C130 80 112 93 86 93C68 93 60 100 60 116V162C60 178 52 188 37 188Z";

/** Símbolo da Pedradia: a pedra usa a cor do texto, o dia usa o âmbar da marca. */
export function Logo({
  className,
  settle,
}: {
  className?: string;
  /** As duas peças se encaixam uma vez, quando a tela abre. */
  settle?: boolean;
}) {
  return (
    <svg viewBox="12 10 176 180" aria-hidden className={className}>
      <g className={clsx(settle && "logo-stone")}>
        <path d={STONE} fill="currentColor" />
      </g>
      <g className={clsx(settle && "logo-day")}>
        <path
          d={STONE}
          fill="var(--brand-day)"
          transform="rotate(180 100 100)"
        />
      </g>
    </svg>
  );
}
