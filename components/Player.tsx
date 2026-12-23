// A flat, jointed player in the same style as the practice clip. Drawn, so nobody real is shown.
// Origin is the floor under the player; one unit is one centimetre; up is negative.
const L = ({ p, w, c }: { p: string; w: number; c: string }) => <polyline points={p} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

export function Player({ pose = 'hit', shirt = '#D6FF3F' }: { pose?: 'ready' | 'hit' | 'after'; shirt?: string }) {
  const skin = '#C98F66', dark = '#31425A';
  const arm = { ready: ['-6,-140 -30,-165 -22,-192', '-22,-192 -52,-168', [-66, -156, -50]], hit: ['-4,-142 6,-172 14,-200', '14,-200 28,-238', [35, -256, 20]], after: ['-4,-142 24,-160 48,-156', '48,-156 82,-138', [98, -130, 62]] }[pose] as [string, string, [number, number, number]];
  return (
    <g>
      <L p="-4,-88 -24,-50 -44,-6" w={14} c={skin} /><L p="4,-88 26,-52 34,-6" w={14} c={skin} />
      <L p="-3,-92 -18,-62" w={21} c={dark} /><L p="3,-92 19,-63" w={21} c={dark} />
      <L p="-50,-4 -36,-4" w={9} c="#F2F6F4" /><L p="30,-4 46,-4" w={9} c="#F2F6F4" />
      <L p="6,-138 34,-150 56,-170" w={11} c={skin} />
      <L p="0,-96 0,-136" w={34} c={shirt} />
      <circle cx="4" cy="-171" r="13" fill={skin} /><path d="M-9-173a13 13 0 0 1 26-2q-12-7-26 2z" fill="#1A2330" />
      <L p={arm[0]} w={11} c={skin} />
      <L p={arm[1]} w={3} c="#F2F6F4" />
      <ellipse cx={arm[2][0]} cy={arm[2][1]} rx="12" ry="16" transform={`rotate(${arm[2][2]} ${arm[2][0]} ${arm[2][1]})`} fill="rgba(242,246,244,.16)" stroke="#F2F6F4" strokeWidth="3" />
    </g>
  );
}

export function Shuttle({ x, y, r = 0, s = 1 }: { x: number; y: number; r?: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M3-4-15-10-17 0-15 10 3 4z" fill="#F2F6F4" /><path d="M-13-8 2-2M-15 0H2M-13 8 2 2" stroke="#A9B7C6" strokeWidth="1.200" /><path d="M2-5h3a5 5 0 0 1 0 10H2z" fill="#D6FF3F" /></g>;
}
