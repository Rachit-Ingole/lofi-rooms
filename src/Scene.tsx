import { memo } from "react";

// Placeholder art, drawn for this project so there is no licence to check. Swap in the real piece here.

const random = (() => {
  let s = 11;
  return () => ((s = (s * 48_271) % 2_147_483_647) / 2_147_483_647);
})();

const far = [120, 190, 268, 330, 420, 486, 560, 652, 716, 800, 872, 950, 1010].map((x) => ({
  x,
  w: 60 + random() * 46,
  h: 90 + random() * 120,
}));
const near = [90, 210, 316, 452, 566, 690, 836, 946, 1040].map((x) => ({ x, w: 96 + random() * 44, h: 40 + random() * 130 }));
const lights = near.flatMap((b) =>
  Array.from({ length: 24 }, (_, i) => ({
    x: b.x + 14 + (i % 4) * 22,
    y: 610 - b.h + 14 + Math.floor(i / 4) * 24,
    on: random() > 0.6 && (i % 4) * 22 + 26 < b.w,
  })).filter((l) => l.on && l.y < 590),
);
const drops = Array.from({ length: 46 }, () => ({
  x: 110 + random() * 1010,
  delay: -random() * 2,
  length: 16 + random() * 26,
  time: 0.9 + random() * 0.7,
}));
const books = [
  { x: 250, w: 170, y: 690, c: "#b4553f" },
  { x: 262, w: 150, y: 668, c: "#d9c7a0" },
  { x: 246, w: 164, y: 646, c: "#3f6f6a" },
];

export const Scene = memo(function Scene() {
  return (
    <svg className="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#23465a" />
          <stop offset="0.55" stopColor="#6b7f86" />
          <stop offset="1" stopColor="#dd9a78" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.62" />
          <stop offset="0.45" stopColor="#f2b257" stopOpacity="0.2" />
          <stop offset="1" stopColor="#f2b257" stopOpacity="0" />
        </radialGradient>
        <clipPath id="pane">
          <rect x="110" y="90" width="1010" height="520" />
        </clipPath>
      </defs>

      <rect width="1600" height="900" fill="#1d3539" />
      <rect y="560" width="1600" height="340" fill="#193034" />

      <g clipPath="url(#pane)">
        <rect x="110" y="90" width="1010" height="520" fill="url(#sky)" />
        <circle cx="850" cy="205" r="42" fill="#f6e3bd" />
        {far.map((b) => (
          <rect key={b.x} x={b.x} y={610 - b.h - 60} width={b.w} height={b.h + 60} fill="#547079" />
        ))}
        {near.map((b) => (
          <rect key={b.x} x={b.x} y={610 - b.h} width={b.w} height={b.h} fill="#263f4b" />
        ))}
        {lights.map((l) => (
          <rect key={`${l.x}-${l.y}`} x={l.x} y={l.y} width="10" height="13" fill="#f0bd62" />
        ))}
        {drops.map((d, i) => (
          <line
            key={i}
            className="rain"
            x1={d.x}
            x2={d.x - 4}
            y1="60"
            y2={60 + d.length}
            style={{ animationDelay: `${d.delay}s`, animationDuration: `${d.time}s` }}
          />
        ))}
      </g>

      <g fill="none" stroke="#10201f" strokeWidth="18">
        <rect x="110" y="90" width="1010" height="520" />
        <path d="M447 90v520M783 90v520" strokeWidth="12" />
      </g>
      <rect x="80" y="606" width="1070" height="24" fill="#10201f" />

      <rect y="712" width="1600" height="188" fill="#6d4630" />
      <rect y="712" width="1600" height="12" fill="#8a5c3f" />

      {books.map((b) => (
        <rect key={b.y} x={b.x} y={b.y} width={b.w} height="22" rx="3" fill={b.c} />
      ))}

      <g className="cat">
        <path d="M560 712c-8-64 44-104 116-104 78 0 122 46 118 104z" fill="#2b2a2e" />
        <path d="M556 712c-26-6-38-34-30-60l12-34 24 18h26l24-18 10 36c6 32-18 60-66 58z" fill="#2b2a2e" />
        <path d="M546 674q9 7 18 0M584 674q9 7 18 0" stroke="#e9d9b8" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M790 704c40 10 34 22-10 18-50-4-90-6-128 2" stroke="#2b2a2e" strokeWidth="17" fill="none" strokeLinecap="round" />
      </g>

      <circle cx="960" cy="560" r="430" fill="url(#glow)" />
      <g>
        <ellipse cx="1010" cy="718" rx="66" ry="11" fill="#22302f" />
        <path d="M1010 714 1040 560 966 470" stroke="#22302f" strokeWidth="11" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M982 440 1000 496 890 548 902 462z" fill="#e5ad45" strokeLinejoin="round" stroke="#e5ad45" strokeWidth="10" />
        <path d="m893 552 6-50 96-4z" fill="#ffe9b5" />
      </g>

      <g>
        <path d="M440 648h62v46a18 18 0 0 1-18 18h-26a18 18 0 0 1-18-18z" fill="#e8d8b6" />
        <path d="M502 660c26-2 26 34 0 32" stroke="#e8d8b6" strokeWidth="8" fill="none" />
        <path className="steam" d="M460 634c-10-16 10-24 0-42M482 634c-10-16 10-24 0-42" />
      </g>

      <g>
        <path d="M1226 612h96l-12 104h-72z" fill="#b4553f" />
        <g fill="#3f7a62">
          <path d="M1274 616c-70-20-92-86-84-136 48 22 82 70 84 136z" />
          <path d="M1274 616c70-20 98-80 92-132-50 20-88 66-92 132z" />
          <path d="M1274 616c-34-60-30-130 4-180 32 54 32 122-4 180z" fill="#4f9073" />
        </g>
      </g>
    </svg>
  );
});
