import { Drawing, En, He } from "../final-project/Diagrams";

/** Single-line sketches of the article on generator paralleling (content/articles/generator-paralleling-configurations.mdx). */

const wire = "fill-none stroke-slate-500 dark:stroke-slate-400";
const ink = "stroke-slate-800 dark:stroke-slate-200";
const hi = "stroke-brand-600 dark:stroke-brand-400";

const V = ({ x, y0, y1 }: { x: number; y0: number; y1: number }) => <line x1={x} x2={x} y1={y0} y2={y1} className={wire} strokeWidth="1.5" />;
const Bus = ({ x0, x1, y, accent }: { x0: number; x1: number; y: number; accent?: boolean }) => (
  <line x1={x0} x2={x1} y1={y} y2={y} className={accent ? hi : ink} strokeWidth="4" />
);
const Cb = ({ x, y, closed, accent }: { x: number; y: number; closed?: boolean; accent?: boolean }) => (
  <rect x={x - 5} y={y - 5} width="10" height="10" className={`${closed ? "fill-slate-800 dark:fill-slate-200" : "fill-white dark:fill-slate-900"} ${accent ? hi : ink}`} strokeWidth={accent ? 2.5 : 1.5} />
);
const Arrow = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 4} ${y - 6}h8l-4 6z`} className="fill-slate-500 dark:fill-slate-400" />;
const Gen = ({ x, n, to, cb = 58 }: { x: number; n: number; to: number; cb?: number }) => (
  <g>
    <V x={x} y0={39} y1={to} />
    <circle cx={x} cy="26" r="13" className={`fill-none ${ink}`} strokeWidth="1.5" />
    <En x={x} y={30}>{`G${n}`}</En>
    <Cb x={x} y={cb} />
  </g>
);
const Grid = ({ x, to, cb, label, side = 1 }: { x: number; to: number; cb: number; label: string; side?: 1 | -1 }) => (
  <g>
    <V x={x} y0={39} y1={to} />
    <circle cx={x} cy="26" r="13" className={`fill-none ${ink}`} strokeWidth="1.5" />
    <path d={`M${x - 8} 26q4 -8 8 0t8 0`} className={`fill-none ${ink}`} strokeWidth="1.5" />
    <Cb x={x} y={cb} closed />
    <He x={x + side * 33} y={30}>{label}</He>
  </g>
);
const Feeder = ({ x, y, label }: { x: number; y: number; label?: string }) => (
  <g>
    <V x={x} y0={y} y1={y + 42} />
    <Cb x={x} y={y + 22} closed />
    <Arrow x={x} y={y + 46} />
    {label && <He x={x} y={y + 60}>{label}</He>}
  </g>
);
const Pair = ({ x, w, y }: { x: number; w: number; y: number }) => (
  <rect x={x} y={y - 14} width={w} height="28" rx="6" className="fill-brand-100 stroke-brand-600 dark:fill-brand-950 dark:stroke-brand-400" strokeWidth="1.25" />
);
const Ats = ({ y, n }: { y: number; n: number }) => (
  <g>
    <rect x="157" y={y - 12} width="52" height="24" rx="5" className={`fill-slate-100 dark:fill-slate-800 ${ink}`} strokeWidth="1.5" />
    <En x={183} y={y + 4}>{`ATS ${n}`}</En>
    <V x={183} y0={y + 12} y1={y + 24} />
    <Arrow x={183} y={y + 28} />
    <He x={211} y={y + 28}>{`עומס ${n}`}</He>
  </g>
);

/** Mains and generator bus side by side, each load with its own transfer switch. */
function Isolated({ main }: { main?: boolean }) {
  const bus = main ? 130 : 84;
  return (
    <>
      {[34, 86, 138].map((x, i) => <Gen key={x} x={x} n={i + 1} to={84} />)}
      <Grid x={300} to={bus} cb={58} label="רשת" side={-1} />
      <path d={`M146 ${bus}v38h11M118 ${bus}v96h39M222 ${bus}v38h-13M250 ${bus}v96h-41`} className={wire} strokeWidth="1.5" />
      {main && (
        <g>
          <V x={86} y0={84} y1={130} />
          <Cb x={86} y={107} accent />
          <En x={98} y={111} anchor="start">52-GM</En>
          <Bus x0={14} x1={166} y={130} />
          <He x={56} y={148}>פס חלוקה</He>
        </g>
      )}
      <Bus x0={14} x1={166} y={84} />
      <He x={main ? 206 : 56} y={main ? 88 : 102}>פס גנרטורים</He>
      <Bus x0={200} x1={346} y={bus} />
      <He x={306} y={bus + 18}>פס רשת</He>
      <Ats y={bus + 38} n={1} />
      <Ats y={bus + 96} n={2} />
    </>
  );
}

function CommonBus() {
  return (
    <>
      {[50, 110, 170].map((x, i) => <Gen key={x} x={x} n={i + 1} to={92} cb={64} />)}
      <Grid x={300} to={92} cb={64} label="רשת" side={-1} />
      {[80, 180, 280].map((x, i) => <Feeder key={x} x={x} y={92} label={`עדיפות ${i + 1}`} />)}
      <Bus x0={14} x1={346} y={92} accent />
      <He x={236} y={84} bold>פס משותף</He>
    </>
  );
}

function TransferPair() {
  return (
    <>
      <Pair x={86} w={228} y={112} />
      {[40, 100, 160].map((x, i) => <Gen key={x} x={x} n={i + 1} to={84} />)}
      <Grid x={300} to={142} cb={112} label="רשת" side={-1} />
      <V x={100} y0={84} y1={142} />
      <Cb x={100} y={112} />
      <En x={110} y={116} anchor="start">52-GM</En>
      <En x={290} y={116} anchor="end">52-U</En>
      <He x={204} y={116} bold>זוג העברה</He>
      <Bus x0={14} x1={186} y={84} />
      <He x={226} y={88}>פס גנרטורים</He>
      {[80, 180, 280].map((x, i) => <Feeder key={x} x={x} y={142} label={`עדיפות ${i + 1}`} />)}
      <Bus x0={14} x1={346} y={142} />
    </>
  );
}

/** Two mains, two load buses, one generator bus; with a tie it becomes the seventh configuration. */
function SharedGenerators({ tie }: { tie?: boolean }) {
  return (
    <>
      {!tie && <Pair x={22} w={124} y={112} />}
      {!tie && <Pair x={214} w={124} y={112} />}
      {[140, 180, 220].map((x, i) => <Gen key={x} x={x} n={i + 1} to={84} />)}
      <Grid x={36} to={142} cb={112} label="רשת א׳" />
      <Grid x={324} to={142} cb={112} label="רשת ב׳" side={-1} />
      {[132, 228].map((x) => (
        <g key={x}>
          <V x={x} y0={84} y1={142} />
          <Cb x={x} y={112} />
        </g>
      ))}
      {!tie && <He x={84} y={116} bold>זוג א׳</He>}
      {!tie && <He x={276} y={116} bold>זוג ב׳</He>}
      <Bus x0={120} x1={240} y={84} />
      <He x={180} y={102}>פס גנרטורים</He>
      <TwoBuses y={142} tie={tie} />
    </>
  );
}

function TwoBuses({ y, tie }: { y: number; tie?: boolean }) {
  return (
    <>
      {[50, 124, 236, 310].map((x) => <Feeder key={x} x={x} y={y} />)}
      <Bus x0={14} x1={158} y={y} />
      <Bus x0={202} x1={346} y={y} />
      <He x={87} y={y + 60}>עומסים א׳</He>
      <He x={273} y={y + 60}>עומסים ב׳</He>
      {tie && (
        <g>
          <line x1="158" x2="202" y1={y} y2={y} className={wire} strokeWidth="1.5" />
          <Cb x={180} y={y} accent />
          <En x={180} y={y - 11}>52-T</En>
          <He x={180} y={y + 20}>מקשר</He>
        </g>
      )}
    </>
  );
}

function MainTieMain() {
  return (
    <>
      <Grid x={30} to={92} cb={64} label="רשת א׳" />
      <Grid x={330} to={92} cb={64} label="רשת ב׳" side={-1} />
      {[104, 142, 218, 256].map((x, i) => <Gen key={x} x={x} n={i + 1} to={92} cb={64} />)}
      <TwoBuses y={92} tie />
    </>
  );
}

const KINDS = {
  isolated: { title: "פס מבודד (Isolated Bus)", height: 246, draw: <Isolated />, label: "שלושה גנרטורים מחוברים דרך מפסקים לפס גנרטורים. הרשת מחוברת לפס נפרד. שני מחליפים, אחד לכל עומס, בוחרים בין שני הפסים." },
  "isolated-main": { title: "פס מבודד עם מפסק גנרטורים ראשי (Generator Main)", height: 292, draw: <Isolated main />, label: "כמו פס מבודד, ובין פס הגנרטורים לפס החלוקה מותקן מפסק ראשי 52-GM." },
  common: { title: "פס משותף (Common Bus)", height: 188, draw: <CommonBus />, label: "שלושה גנרטורים והרשת מחוברים דרך מפסקים לאותו פס, וממנו יוצאות שלוש הזנות לפי עדיפות." },
  pair: { title: "זוג העברה (Transfer Pair)", height: 238, draw: <TransferPair />, label: "שלושה גנרטורים על פס גנרטורים. מפסק הגנרטורים הראשי 52-GM ומפסק הרשת 52-U מזינים פס עומס אחד." },
  "multi-pair": { title: "זוגות העברה מרובים (Multiple Transfer Pair)", height: 238, draw: <SharedGenerators />, label: "שתי הזנות רשת ושני פסי עומס. לכל פס זוג העברה משלו, ושני הזוגות ניזונים מפס גנרטורים אחד." },
  mtm: { title: "ראשי-מקשר-ראשי (Main-Tie-Main)", height: 188, draw: <MainTieMain />, label: "שתי הזנות רשת, כל אחת לפס משלה, שני גנרטורים על כל פס, ומפסק מקשר 52-T פתוח בין הפסים." },
  "mtm-common": { title: "ראשי-מקשר-ראשי עם פס גנרטורים משותף", height: 238, draw: <SharedGenerators tie />, label: "שתי הזנות רשת ושני פסי עומס, מפסק מקשר 52-T ביניהם, ופס גנרטורים אחד שמזין את שני הפסים דרך שני מפסקים." },
} as const;

export function ParallelingSld({ kind }: { kind: keyof typeof KINDS }) {
  const { title, height, draw, label } = KINDS[kind];
  return (
    <Drawing title={title} width={360} height={height} label={`${label} במצב רגיל מפסקי הרשת וההזנות סגורים, ומפסקי הגנרטורים פתוחים.`}>
      {draw}
      <Cb x={300} y={height - 9} closed />
      <He x={278} y={height - 5}>סגור</He>
      <Cb x={236} y={height - 9} />
      <He x={214} y={height - 5}>פתוח</He>
      <He x={90} y={height - 5}>מצב רגיל: הרשת תקינה</He>
    </Drawing>
  );
}
