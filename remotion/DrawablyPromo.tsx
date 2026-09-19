import { Fragment, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Sequence, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { roughArrow, roughCheckmark, roughLine, scribbleFill } from "drawably";
import {
  CURSOR, Close, ERROR, Grain, HEADLINE_Y, HEIGHT, HeroToggle, INK, INK_2, INK_3, MONO, PAPER, PEN, PEN_FACE, ROUGH, Rise, Rough, SUCCESS, Svg, TOGGLE, TOGGLE_MID, TOGGLE_X, TOGGLE_Y, WIDTH,
  caption, clamp, headline, lerp, pen, ramp, rect,
} from "./lib";
export { FPS, HEIGHT, WIDTH } from "./lib";
// shots: [start, length]
const SHOT = {
  open: [0, 184],
  seeds: [184, 150],
  composites: [334, 252],
  theme: [586, 88],
  claim: [674, 72],
  close: [746, 130],
} as const;
export const DURATION = SHOT.close[0] + SHOT.close[1];

/* ---------- 1. open: macro on the pen, pull back to the button ---------- */

// the camera follows the pen tip, measured on the very path being drawn:
// dash offset is a fraction of the browser's path length, so the tip is that
// fraction along the same segments, not a point on the ideal rectangle
const HERO_SEED = 17;
const PEN_FROM = -52;
const PEN_TO = 116;
// the camera pushes out from 2x about the toggle's own centre and never goes
// tighter: at any closer scale the track crosses the headline band, and a
// macro chase hides the shape it is drawing
const PUSH_FROM = 2;
const PUSH_TO = 132;
const KNOB_AT = 124;
const FLIP_AT = 152;
const FLIP = { damping: 14, stiffness: 160 };

function Open() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [, len] = SHOT.open;
  const s = lerp(PUSH_FROM, 1, pen(frame, 0, PUSH_TO));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: `${WIDTH / 2}px ${TOGGLE_MID}px` }}>
        <div style={{ position: "absolute", left: TOGGLE_X, top: TOGGLE_Y, width: TOGGLE.w, height: TOGGLE.h }}>
          <HeroToggle
            seed={HERO_SEED}
            draw={pen(frame, PEN_FROM, PEN_TO)}
            knobDraw={pen(frame, KNOB_AT, KNOB_AT + 14)}
            on={spring({ frame: frame - FLIP_AT, fps, config: FLIP })}
            label="Boil"
            labelOpacity={ramp(frame, 126, 142)}
          />
        </div>
      </AbsoluteFill>
      <Rise from={-2} dur={2} out={len - 10} dy={0} style={{ ...headline, top: HEADLINE_Y }}>
        Same toggle.
      </Rise>
      <Rise from={134} out={len - 10} dy={12} style={{ ...caption, top: HEADLINE_Y + 136 }}>
        seed {HERO_SEED}
      </Rise>
    </AbsoluteFill>
  );
}

/* ---------- 2. seeds: re-sketch in rhythm, then hover and press ---------- */

const SEEDS = [17, 83, 149, 277];
const SEED_HOLD = 24;
const SEED_FADE = 6;
const HOVER_SEED = 331;
const FLIP_SEED = 397;
const CURSOR_FROM = 82;
const HOVER_AT = 106;
const FLIP_DOWN = 122;
// macOS arrow, 24px tall

function Seeds() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [, len] = SHOT.seeds;
  const out = ramp(frame, len - 16, len - 2);
  const glide = ramp(frame, CURSOR_FROM, HOVER_AT);
  const hovered = frame >= HOVER_AT;
  const flipped = frame >= FLIP_DOWN;
  const on = spring({ frame: frame - FLIP_DOWN, fps, config: FLIP });
  const press = interpolate(frame, [FLIP_DOWN, FLIP_DOWN + 3, FLIP_DOWN + 9, FLIP_DOWN + 16], [0, 0.03, 0.03, 0], clamp);
  const seed = flipped ? FLIP_SEED : hovered ? HOVER_SEED : SEEDS[Math.min(SEEDS.length - 1, Math.floor(frame / SEED_HOLD))];
  // cursor: enters from off-frame bottom-right, lands on the knob it flips
  const cx = lerp(WIDTH + 40, TOGGLE_X + TOGGLE.w * 0.28, glide);
  const cy = lerp(HEIGHT + 40, TOGGLE_Y + TOGGLE.h * 0.62, glide);

  return (
    <>
      <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 10}px)` }}>
        <div style={{ position: "absolute", left: TOGGLE_X, top: TOGGLE_Y, width: TOGGLE.w, height: TOGGLE.h, transform: `scale(${1 - press})` }}>
          {SEEDS.map((s, i) => {
            const enter = i === 0 ? 1 : ramp(frame, i * SEED_HOLD, i * SEED_HOLD + SEED_FADE);
            const exit = i === SEEDS.length - 1 ? (hovered ? 1 : 0) : ramp(frame, (i + 1) * SEED_HOLD, (i + 1) * SEED_HOLD + SEED_FADE);
            return <HeroToggle key={s} seed={s} label="Boil" opacity={enter * (1 - exit)} />;
          })}
          {hovered && !flipped && <HeroToggle seed={HOVER_SEED} label="Boil" />}
          {flipped && <HeroToggle seed={FLIP_SEED} label="Boil" on={on} />}
        </div>

        <svg width="16" height="25" viewBox="0 0 16 25" style={{ position: "absolute", left: cx, top: cy, overflow: "visible", transform: "scale(1.5)", transformOrigin: "0 0", opacity: glide > 0 ? 1 : 0 }}>
          <path d={CURSOR} fill={INK} stroke={PAPER} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>

        <Rise from={12} out={len - 16} style={{ ...headline, top: HEADLINE_Y }}>
          Never the same twice.
        </Rise>
        <Rise from={0} dur={1} out={len - 16} dy={0} style={{ ...caption, top: HEADLINE_Y + 136 }}>
          {flipped ? "on · " : hovered ? "hover · " : ""}seed {seed}
        </Rise>
      </AbsoluteFill>
    </>
  );
}

/* ---------- 3. composites: eight pieces, one beat each ---------- */

const CX = WIDTH / 2;
const CY = 420;
// a beat per piece: a static hold longer than ~0.7 s reads as dead
const PIECE_HOLD = 28;
const PIECE_FADE = 5;
const PIECE_DRAW = 11;
const draws = (f: number, from = 2, dur = PIECE_DRAW) => pen(f, from, from + dur);

const penText = (size: number, color = INK): CSSProperties => ({
  position: "absolute",
  color,
  fontFamily: PEN_FACE,
  fontSize: size,
  lineHeight: 1,
  whiteSpace: "nowrap",
});
// the label sits in the box the chrome is drawn around, as the real control does
const boxed = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: x,
  top: y,
  width: w,
  height: h,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});
const rowed = (x: number, y: number, h: number): CSSProperties => ({
  left: x,
  top: y,
  height: h,
  display: "flex",
  alignItems: "center",
});
// drawablyKbd draws keys with a steadier hand than prose (KBD_ROUGHNESS)
const KBD_ROUGH = { roughness: ROUGH.roughness * 0.6, boil: ROUGH.boil };

const TABS = ["Write", "Sketch", "Ship"];
const TAB_W = 240;
const TAB_UNDERLINE = 156;
const TAB_ACTIVE = 1;

const CHIPS = [
  { label: "pen", w: 250 },
  { label: "ink", w: 235, on: true },
  { label: "paper", w: 310 },
];
const CHIP_H = 88;
const CHIP_GAP = 26;
const CHIP_BOX = 44;
const CHIP_PAD = 20;

const TIP = { w: 300, h: 92 };
const TARGET = { w: 280, h: 92 };

const ALERT = { w: 1040, h: 116 };
const TAG = { w: 110, h: 48 };
const ALERT_PAD = 26;

const STEPS = ["Pick a seed", "Sketch the chrome", "Ship the page"];
const STEP_ROW = 92;

const KEYS = [
  { label: "Ctrl", w: 190 },
  { label: "K", w: 120 },
];
const KEY_H = 88;
const KEY_GAP = 22;

const QUOTE_W = 900;
const QUOTE_H = 76;

const PAGES = 5;
const PAGE_W = 116;
const PAGE_GAP = 18;
const PAGE_CURRENT = 1;

const PIECES: { api: string; scale?: number; render: (f: number) => ReactNode }[] = [
  {
    api: "drawablyTabs",
    scale: 1.35,
    render: (f) => {
      const x = CX - (TAB_W * TABS.length) / 2;
      return (
        <>
          {TABS.map((t, i) => (
            <div key={t} style={{ ...penText(58, i === TAB_ACTIVE ? INK : INK_3), ...boxed(x + i * TAB_W, CY, TAB_W, 82) }}>
              {t}
            </div>
          ))}
          <Svg x={x + TAB_ACTIVE * TAB_W + (TAB_W - TAB_UNDERLINE) / 2} y={CY + 88} w={TAB_UNDERLINE} h={12}>
            <Rough gen={(o) => roughLine(0, 6, TAB_UNDERLINE, 6, o)} seed={701} draw={draws(f)} width={4} />
          </Svg>
        </>
      );
    },
  },
  {
    api: "drawablyChip",
    scale: 1.15,
    render: (f) => {
      const total = CHIPS.reduce((w, c) => w + c.w, 0) + CHIP_GAP * (CHIPS.length - 1);
      let x = CX - total / 2;
      const boxY = (CHIP_H - CHIP_BOX) / 2;
      return (
        <>
          {CHIPS.map((c, i) => {
            const left = x;
            x += c.w + CHIP_GAP;
            return (
              <Fragment key={c.label}>
                <Svg x={left} y={CY} w={c.w} h={CHIP_H}>
                  <Rough gen={rect(c.w, CHIP_H, 2)} seed={710 + i} draw={draws(f, 2 + i * 3)} width={3} />
                  <g transform={`translate(${CHIP_PAD} ${boxY})`}>
                    <Rough gen={rect(CHIP_BOX, CHIP_BOX, 5)} seed={715 + i} draw={draws(f, 4 + i * 3)} width={3} />
                    {c.on && (
                      <Rough
                        gen={(o) => roughCheckmark(CHIP_BOX * 0.24, CHIP_BOX * 0.2, CHIP_BOX * 0.52, CHIP_BOX * 0.5, o)}
                        seed={719}
                        draw={pen(f, 15, 23)}
                        width={3.5}
                      />
                    )}
                  </g>
                </Svg>
                <div style={{ ...penText(42), ...rowed(left + CHIP_PAD + CHIP_BOX + 16, CY, CHIP_H) }}>{c.label}</div>
              </Fragment>
            );
          })}
        </>
      );
    },
  },
  {
    api: "drawablyTooltip",
    scale: 1.35,
    render: (f) => {
      const tipX = CX - TIP.w / 2 - 180;
      const tipY = CY - 70;
      const tgtX = CX - TARGET.w / 2 + 180;
      const tgtY = CY + 120;
      return (
        <>
          <Svg x={tipX} y={tipY} w={TIP.w} h={TIP.h}>
            <Rough gen={rect(TIP.w, TIP.h, 10)} seed={720} draw={draws(f)} width={3} />
          </Svg>
          <div style={{ ...penText(44), ...boxed(tipX, tipY, TIP.w, TIP.h) }}>undo</div>
          <Svg x={0} y={0} w={WIDTH} h={HEIGHT}>
            <Rough
              gen={(o) => roughArrow(tipX + TIP.w - 40, tipY + TIP.h + 6, tgtX + 50, tgtY - 12, o)}
              seed={721}
              draw={draws(f, 9, 10)}
              width={3}
            />
          </Svg>
          <Svg x={tgtX} y={tgtY} w={TARGET.w} h={TARGET.h}>
            <Rough gen={rect(TARGET.w, TARGET.h, 10)} seed={722} draw={draws(f, 5)} width={3.5} />
          </Svg>
          <div style={{ ...penText(42, PEN), ...boxed(tgtX, tgtY, TARGET.w, TARGET.h) }}>Delete</div>
        </>
      );
    },
  },
  {
    api: "drawablyAlert",
    render: (f) => {
      const x = CX - ALERT.w / 2;
      const tagY = (ALERT.h - TAG.h) / 2;
      return (
        <>
          <Svg x={x} y={CY} w={ALERT.w} h={ALERT.h}>
            <Rough gen={rect(ALERT.w, ALERT.h, 10)} seed={730} draw={draws(f)} width={3} />
            <g transform={`translate(${ALERT_PAD} ${tagY})`}>
              <Rough gen={rect(TAG.w, TAG.h, 2)} seed={731} draw={draws(f, 8)} width={2.5} />
            </g>
          </Svg>
          <div style={{ ...penText(32, PEN), ...boxed(x + ALERT_PAD, CY + tagY, TAG.w, TAG.h) }}>new</div>
          <div style={{ ...penText(44), ...rowed(x + ALERT_PAD + TAG.w + 24, CY, ALERT.h) }}>Eight composites landed in 0.4</div>
        </>
      );
    },
  },
  {
    api: "drawablySteps",
    scale: 1.5,
    render: (f) => {
      const x = CX - 260;
      const y = CY - STEP_ROW;
      return (
        <>
          {STEPS.map((s, i) => (
            <Fragment key={s}>
              <Svg x={x - 66} y={y + i * STEP_ROW + 12} w={38} h={38}>
                <Rough gen={(o) => roughCheckmark(0, 4, 30, 26, o)} seed={740 + i} draw={draws(f, 2 + i * 6, 10)} width={3.5} />
              </Svg>
              <div style={{ ...penText(56), left: x, top: y + i * STEP_ROW }}>{s}</div>
            </Fragment>
          ))}
        </>
      );
    },
  },
  {
    api: "drawablyKbd",
    render: (f) => {
      const keys = KEYS.reduce((w, k) => w + k.w, 0) + KEY_GAP * (KEYS.length - 1);
      const lead = 200;
      const tail = 330;
      let x = CX - (lead + keys + tail + 56) / 2;
      const leadX = x;
      x += lead + 28;
      const keyX = x;
      x += keys + 28;
      return (
        <>
          <div style={{ ...penText(48, INK_2), ...rowed(leadX, CY, KEY_H) }}>Press</div>
          {KEYS.map((k, i) => {
            const left = keyX + (i === 0 ? 0 : KEYS[0].w + KEY_GAP);
            return (
              <Fragment key={k.label}>
                <Svg x={left} y={CY} w={k.w} h={KEY_H}>
                  <Rough gen={rect(k.w, KEY_H, 2)} seed={750 + i} draw={draws(f, 2 + i * 4)} width={3} rough={KBD_ROUGH} />
                </Svg>
                <div style={{ position: "absolute", color: INK, fontFamily: MONO, fontSize: 40, ...boxed(left, CY, k.w, KEY_H) }}>
                  {k.label}
                </div>
              </Fragment>
            );
          })}
          <div style={{ ...penText(48, INK_2), ...rowed(x, CY, KEY_H) }}>to re-sketch</div>
        </>
      );
    },
  },
  {
    api: "drawablyQuote",
    render: (f) => {
      const x = CX - QUOTE_W / 2;
      return (
        <>
          <Svg x={x} y={CY} w={QUOTE_W} h={QUOTE_H}>
            <Rough gen={(o) => scribbleFill(0, 0, QUOTE_W, QUOTE_H, o)} seed={760} draw={draws(f, 2, 14)} width={9} opacity={0.28} />
          </Svg>
          <div style={{ ...penText(56), ...rowed(x + 12, CY, QUOTE_H) }}>Never the same sketch twice.</div>
          <Svg x={x} y={CY + QUOTE_H + 46} w={QUOTE_W} h={10}>
            <Rough gen={(o) => roughLine(0, 5, QUOTE_W, 5, o)} seed={761} draw={draws(f, 11, 10)} width={2.5} />
          </Svg>
          <div style={{ ...penText(34, INK_2), left: x, top: CY + QUOTE_H + 72 }}>drawably 0.4</div>
        </>
      );
    },
  },
  {
    api: "drawablyPager",
    scale: 1.4,
    render: (f) => {
      const total = PAGES * PAGE_W + PAGE_GAP * (PAGES - 1);
      const x0 = CX - total / 2;
      return (
        <>
          {Array.from({ length: PAGES }, (_, i) => {
            const left = x0 + i * (PAGE_W + PAGE_GAP);
            const current = i === PAGE_CURRENT;
            return (
              <Fragment key={i}>
                <Svg x={left} y={CY} w={PAGE_W} h={PAGE_W}>
                  {current && <Rough gen={rect(PAGE_W, PAGE_W, 8)} seed={770} draw={draws(f, 7, 10)} fill={PEN} width={4} />}
                  <Rough gen={rect(PAGE_W, PAGE_W, 8)} seed={771 + i} draw={draws(f, 2 + i * 2)} width={3} />
                </Svg>
                <div style={{ ...penText(46, current ? PAPER : INK), ...boxed(left, CY, PAGE_W, PAGE_W) }}>{i + 1}</div>
              </Fragment>
            );
          })}
        </>
      );
    },
  },
];

function Composites() {
  const frame = useCurrentFrame();
  const [, len] = SHOT.composites;
  const out = ramp(frame, len - 16, len - 2);
  const showing = Math.min(PIECES.length - 1, Math.floor(frame / PIECE_HOLD));
  return (
    <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 10}px)` }}>
      {PIECES.map((p, i) => {
        const start = i * PIECE_HOLD;
        const enter = ramp(frame, start, start + PIECE_FADE);
        const exit = i === PIECES.length - 1 ? 0 : ramp(frame, start + PIECE_HOLD, start + PIECE_HOLD + PIECE_FADE);
        const v = enter * (1 - exit);
        if (v <= 0) return null;
        return (
          <div
            key={p.api}
            style={{
              position: "absolute",
              inset: 0,
              opacity: v,
              filter: `blur(${(1 - v) * 8}px)`,
              transform: `scale(${p.scale ?? 1})`,
              transformOrigin: `${CX}px ${CY + 50}px`,
            }}
          >
            {p.render(frame - start)}
          </div>
        );
      })}
      <Rise from={4} out={len - 16} style={{ ...headline, top: HEADLINE_Y }}>
        Eight new composites.
      </Rise>
      <div style={{ ...caption, position: "absolute", top: HEADLINE_Y + 136, textTransform: "none", letterSpacing: "0.06em" }}>
        {PIECES.map((p, i) => (
          <span key={p.api} style={{ position: "absolute", left: 0, right: 0, opacity: i === showing ? 1 : 0 }}>
            {p.api}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
}

/* ---------- 4. theme: the same sketch, four inks ---------- */

const INKS: [string, string][] = [
  [PEN, "--drawably-stroke: #2724d1"],
  [ERROR, "--drawably-stroke: #d12724"],
  [SUCCESS, "--drawably-stroke: #188a42"],
  [INK, "--drawably-stroke: #18181b"],
];
const INK_AT = 18;
const INK_HOLD = 18;
const INK_FADE = 6;

function Theme() {
  const frame = useCurrentFrame();
  const [, len] = SHOT.theme;
  const enter = ramp(frame, 0, 14);
  const out = ramp(frame, len - 12, len - 2);
  const stops = INKS.flatMap((_, i) => (i === 0 ? [0] : [INK_AT + (i - 1) * INK_HOLD, INK_AT + (i - 1) * INK_HOLD + INK_FADE]));
  const colors = INKS.flatMap(([c], i) => (i === 0 ? [c] : [INKS[i - 1][0], c]));
  const color = interpolateColors(frame, stops, colors);
  const which = Math.min(INKS.length - 1, Math.max(0, Math.floor((frame - INK_AT + INK_HOLD - INK_FADE / 2) / INK_HOLD)));

  return (
    <>
      <AbsoluteFill style={{ opacity: enter * (1 - out), filter: `blur(${(1 - enter * (1 - out)) * 10}px)` }}>
        <div style={{ position: "absolute", left: TOGGLE_X, top: TOGGLE_Y, width: TOGGLE.w, height: TOGGLE.h, transform: `translateY(${(1 - enter) * 28}px)` }}>
          <HeroToggle seed={149} color={color} label="Boil" on={1} />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: TOGGLE_Y + TOGGLE.h + 22, textAlign: "center", color: INK_2, fontFamily: MONO, fontSize: 26, letterSpacing: "0.02em" }}>
          {INKS.map(([, text], i) => (
            <span key={text} style={{ position: "absolute", left: 0, right: 0, opacity: i === which ? 1 : 0 }}>
              {text}
            </span>
          ))}
        </div>
        <Rise from={6} out={len - 12} style={{ ...headline, top: HEADLINE_Y + 10 }}>
          Theme it in CSS.
        </Rise>
      </AbsoluteFill>
    </>
  );
}

/* ---------- 5. claim ---------- */

const CLAIMS = ["~9 KB gzipped.", "Zero dependencies.", "Real HTML."];

function Claim() {
  const [, len] = SHOT.claim;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: HEIGHT / 2 - 170, display: "grid", justifyItems: "center" }}>
        {CLAIMS.map((text, i) => (
          <Rise key={text} from={i * 8} out={len - 12 + i * 2} style={{ ...headline, position: "relative", fontSize: 108, lineHeight: 1.06, fontVariantNumeric: "tabular-nums" }}>
            {text}
          </Rise>
        ))}
      </div>
    </>
  );
}

export function DrawablyPromo() {
  return (
    <AbsoluteFill style={{ backgroundColor: PAPER, overflow: "hidden", WebkitFontSmoothing: "antialiased" }}>
      <Sequence from={SHOT.open[0]} durationInFrames={SHOT.open[1]} name="open">
        <Open />
      </Sequence>
      <Sequence from={SHOT.seeds[0]} durationInFrames={SHOT.seeds[1]} name="seeds">
        <Seeds />
      </Sequence>
      <Sequence from={SHOT.composites[0]} durationInFrames={SHOT.composites[1]} name="composites">
        <Composites />
      </Sequence>
      <Sequence from={SHOT.theme[0]} durationInFrames={SHOT.theme[1]} name="theme">
        <Theme />
      </Sequence>
      <Sequence from={SHOT.claim[0]} durationInFrames={SHOT.claim[1]} name="claim">
        <Claim />
      </Sequence>
      <Sequence from={SHOT.close[0]} durationInFrames={SHOT.close[1]} name="close">
        <Close />
      </Sequence>
      <Grain />
    </AbsoluteFill>
  );
}

