import { Children, type ComponentProps, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Callout } from "@electricademy/ui";
import { BackupEnergyExample, BackupTimeline, UpsTopologies } from "./articles/BackupPower";
import { AGL_COMPONENTS } from "./airfield";
import { MEP_COMPONENTS } from "./mep";
import { remarkNoCode } from "@/lib/edits/mdx";
import { rehypeHeadings, type Heading } from "@/lib/headings";
import { LessonSim } from "./LessonSim";
import { Media } from "./Media";
import { MiniQuiz } from "./MiniQuiz";
import { Cell, Row, Table } from "./RichTable";
import { FloatingSupplyPath, FloatingSupplyTable, InsulationMonitorPhoto } from "./articles/FloatingSupply";
import { VoltageDropCalculator } from "./calculators/VoltageDropCalculator";
import { FeederSim } from "./final-project/FeederSim";
import { Calc, Deliverable, ExampleLoads, ExamplePanels, ExampleSingleLine, N, ResistivityTable, Step, WorkedExample } from "./final-project/Lesson";
import { FindMistake, Predict, Quiz, Recall } from "./final-project/Practice";
import { ProjectCircuitCard } from "./final-project/CircuitCard";
import { ProjectLoadTable } from "./final-project/LoadTable";
import { LoadsChecklist, LoadsExaminerQuestion } from "./final-project/Project";
import { ProjectSheet } from "./final-project/ProjectSheet";
import { SheetExample } from "./final-project/SheetExample";
import { ConsistencyReport, ExaminerQuestions, UnitChecklist } from "./final-project/SheetUnit";
import { FaultPath, LadderDiagram, LightingLayout, SelectivityCurves } from "./final-project/Diagrams";
import { Mixed } from "./final-project/Mixed";
import { ExaminerReview } from "./final-project/ExaminerReview";
import { EarthingSection, FaultChain, GeneratorDecay, RoomAirflow, StarDeltaCurrent, SurgeLeads, TouchVoltage } from "./final-project/MoreDiagrams";
import { InterpretationQuote, RegQuote } from "./final-project/RegQuote";

/** Plain text of a table cell or a bold run, with its numbers and units kept left to right. */
const mixed = (children: ReactNode) => Children.map(children, (c) => (typeof c === "string" ? <Mixed text={c} /> : c));

const components = {
  th: ({ children, ...props }: ComponentProps<"th">) => <th {...props}>{mixed(children)}</th>,
  td: ({ children, ...props }: ComponentProps<"td">) => <td {...props}>{mixed(children)}</td>,
  strong: ({ children }: ComponentProps<"strong">) => <strong>{mixed(children)}</strong>,
  table: (props: ComponentProps<"table">) => (
    <div role="group" aria-label="טבלה" tabIndex={0} className="my-6 overflow-x-auto">
      <table {...props} />
    </div>
  ),
  Callout,
  MiniQuiz,
  VoltageDropDemo: () => <VoltageDropCalculator compact />,
  LessonSim,
  // Pictures, films and files the owner added from the media library
  Media,
  // Tables the owner styled in the visual editor
  Table,
  Row,
  Cell,
  // The airfield-lighting tracks
  ...AGL_COMPONENTS,
  // The MEP-supervision track
  ...MEP_COMPONENTS,
  // Articles
  BackupTimeline,
  UpsTopologies,
  BackupEnergyExample,
  FloatingSupplyPath,
  InsulationMonitorPhoto,
  FloatingSupplyTable,
  // The final-project course (פרויקט גמר להנדסאי חשמל)
  RegQuote,
  InterpretationQuote,
  WorkedExample,
  Step,
  Calc,
  N,
  Deliverable,
  ExampleLoads,
  ExamplePanels,
  ExampleSingleLine,
  ResistivityTable,
  FeederSim,
  Predict,
  Quiz,
  Recall,
  FindMistake,
  ProjectLoadTable,
  ProjectCircuitCard,
  LoadsExaminerQuestion,
  LoadsChecklist,
  ProjectSheet,
  SheetExample,
  UnitChecklist,
  ExaminerQuestions,
  ConsistencyReport,
  LightingLayout,
  FaultPath,
  SelectivityCurves,
  LadderDiagram,
  ExaminerReview,
  EarthingSection,
  FaultChain,
  GeneratorDecay,
  RoomAirflow,
  StarDeltaCurrent,
  SurgeLeads,
  TouchVoltage,
};

interface Compiled {
  Body: Awaited<ReturnType<typeof evaluate>>["default"];
  headings: Heading[];
}

/** Compiled texts, by their source: a lesson is compiled once and not on every visit. */
const compiled = new Map<string, Promise<Compiled>>();
const MAX_COMPILED = 300;

function compile(source: string): Promise<Compiled> {
  const known = compiled.get(source);
  if (known) return known;
  if (compiled.size >= MAX_COMPILED) compiled.delete(compiled.keys().next().value!);
  const headings: Heading[] = [];
  const made = evaluate(source, {
    ...jsxRuntime,
    // Components and literal values such as choices={[...]} only; anything that would run as code is refused.
    remarkPlugins: [remarkMath, remarkGfm, remarkNoCode],
    rehypePlugins: [rehypeHeadings(headings), rehypeKatex],
  }).then((m) => ({ Body: m.default, headings }));
  compiled.set(source, made);
  made.catch(() => compiled.delete(source));
  return made;
}

/** The main headings of a text, for the contents list beside it. */
export const mdxHeadings = async (source: string): Promise<Heading[]> => (await compile(source)).headings;

/** Renders a text of a lesson or an article: from /content, or as the owner edited it (lib/edits). */
export async function Mdx({ source }: { source: string }) {
  const { Body } = await compile(source);
  return (
    <div className="prose-content">
      <Body components={components} />
    </div>
  );
}

/** One component or formula of a text, for the visual editor, which shows it as it looks and does not edit it. */
export async function MdxPiece({ source, inline }: { source: string; inline: boolean }) {
  const { Body } = await compile(source);
  return <Body components={inline ? { ...components, p: ({ children }: ComponentProps<"p">) => <>{children}</> } : components} />;
}
