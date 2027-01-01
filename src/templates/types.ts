export type Point = { x: number; y: number };
export type ViewBox = [x: number, y: number, width: number, height: number];
export type Label = { de: string };
export type Category = { id: string; label: Label };
export type Celebration = {
  preset: 'rock' | 'bounce' | 'sway';
  targetId: string;
  pivot: [number, number];
  durationMs: number;
  sound: 'water' | 'chime';
};
export type Metadata = {
  schemaVersion: 1;
  id: string;
  revision: number;
  title: Label;
  category: Category;
  order?: number;
  difficulty?: 1 | 2 | 3;
  regions: { pathId: string; label: Label }[];
  tracing?: { pathId: string }[];
  celebration?: Celebration;
};
export type Shape = {
  id: string;
  groups: string[];
  d: string;
  fill: string;
  fillRule: CanvasFillRule;
  stroke: string;
  strokeWidth: number;
  cap: CanvasLineCap;
  join: CanvasLineJoin;
};
export type Template = Metadata & { viewBox: ViewBox; paths: Shape[] };
export type Entry = Pick<Metadata, 'id' | 'title' | 'category' | 'revision' | 'difficulty'> & {
  tracing: boolean;
  asset: string;
  preview: string;
};
export type Catalog = { version: string; entries: Entry[]; diagnostics: string[] };
