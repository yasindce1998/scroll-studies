export type FieldFrame = {
  x: number;
  y: number;
  w: number;
  h: number;
  logitThreshold: number;
  time: number;
  intro: number;
};

export interface FieldRenderer {
  resize(width: number, height: number, scale: number): void;
  draw(frame: FieldFrame): void;
}
