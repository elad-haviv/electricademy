import { Children, type ComponentProps, type ReactNode } from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Callout } from "@electricademy/ui";
import { BackupEnergyExample, BackupTimeline, UpsTopologies } from "./articles/BackupPower";
import { AGL_COMPONENTS } from "./airfield";
import { LessonSim } from "./LessonSim";
import { MiniQuiz } from "./MiniQuiz";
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
  // The airfield-lighting tracks
  ...AGL_COMPONENTS,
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

/** Renders trusted MDX from the /content directory (not user input). */
export function Mdx({ source }: { source: string }) {
  return (
    <div className="prose-content">
      <MDXRemote
        source={source}
        components={components}
        options={{
          // Content is trusted (from the repo). Allow JSX expressions such as choices={[...]},
          // while next-mdx-remote still blocks dangerous JS (eval, require, etc.).
          blockJS: false,
          mdxOptions: { remarkPlugins: [remarkMath, remarkGfm], rehypePlugins: [rehypeKatex] } }}
      />
    </div>
  );
}
