import { BUBBLE_RADIUS, ROW_HEIGHT, type BubbleColor } from "./constants.ts";

export interface Cell {
  row: number;
  col: number;
}

export interface Bubble {
  color: BubbleColor;
}

/** Rows alternate width: even rows are flush left, odd rows are indented by a radius. */
export function colsInRow(row: number, cols: number): number {
  return row % 2 === 0 ? cols : cols - 1;
}

export function isInside(row: number, col: number, rows: number, cols: number): boolean {
  return row >= 0 && row < rows && col >= 0 && col < colsInRow(row, cols);
}

export function cellCenter(row: number, col: number): { x: number; y: number } {
  const indent = row % 2 === 0 ? 0 : BUBBLE_RADIUS;
  return {
    x: col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS + indent,
    y: row * ROW_HEIGHT + BUBBLE_RADIUS,
  };
}

/** Six neighbours in an odd-r offset hex layout. */
export function neighbors(row: number, col: number): Cell[] {
  const shift = row % 2 === 0 ? -1 : 0;
  return [
    { row, col: col - 1 },
    { row, col: col + 1 },
    { row: row - 1, col: col + shift },
    { row: row - 1, col: col + shift + 1 },
    { row: row + 1, col: col + shift },
    { row: row + 1, col: col + shift + 1 },
  ];
}

export type Grid = (Bubble | null)[][];

export function createGrid(rows: number, cols: number): Grid {
  return Array.from({ length: rows }, (_, row) =>
    Array<Bubble | null>(colsInRow(row, cols)).fill(null),
  );
}

export function bubbleAt(grid: Grid, row: number, col: number): Bubble | null {
  return grid[row]?.[col] ?? null;
}

const key = (cell: Cell) => `${cell.row},${cell.col}`;

/** Flood fill from a cell, optionally restricted to bubbles sharing its colour. */
export function findCluster(grid: Grid, start: Cell, matchColor: boolean): Cell[] {
  const origin = bubbleAt(grid, start.row, start.col);
  if (!origin) return [];

  const seen = new Set<string>([key(start)]);
  const cluster: Cell[] = [start];
  const queue: Cell[] = [start];

  while (queue.length > 0) {
    const cell = queue.pop()!;
    for (const next of neighbors(cell.row, cell.col)) {
      if (seen.has(key(next))) continue;
      const bubble = bubbleAt(grid, next.row, next.col);
      if (!bubble) continue;
      if (matchColor && bubble.color !== origin.color) continue;
      seen.add(key(next));
      cluster.push(next);
      queue.push(next);
    }
  }
  return cluster;
}

/** Bubbles with no path back to the ceiling — they fall once their anchor pops. */
export function findFloating(grid: Grid): Cell[] {
  const anchored = new Set<string>();
  const queue: Cell[] = [];

  const topRow = grid[0] ?? [];
  for (let col = 0; col < topRow.length; col++) {
    if (topRow[col]) {
      const cell = { row: 0, col };
      anchored.add(key(cell));
      queue.push(cell);
    }
  }

  while (queue.length > 0) {
    const cell = queue.pop()!;
    for (const next of neighbors(cell.row, cell.col)) {
      if (anchored.has(key(next))) continue;
      if (!bubbleAt(grid, next.row, next.col)) continue;
      anchored.add(key(next));
      queue.push(next);
    }
  }

  const floating: Cell[] = [];
  for (let row = 0; row < grid.length; row++) {
    const cells = grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      if (cells[col] && !anchored.has(key({ row, col }))) floating.push({ row, col });
    }
  }
  return floating;
}

/** Nearest free cell to a point that would rest against the ceiling or another bubble. */
export function snapTarget(grid: Grid, x: number, y: number): Cell | null {
  let best: Cell | null = null;
  let bestDistance = Infinity;

  for (let row = 0; row < grid.length; row++) {
    const cells = grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      if (cells[col]) continue;
      const supported =
        row === 0 || neighbors(row, col).some((n) => bubbleAt(grid, n.row, n.col) !== null);
      if (!supported) continue;

      const center = cellCenter(row, col);
      const distance = (center.x - x) ** 2 + (center.y - y) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { row, col };
      }
    }
  }
  return best;
}

export function colorsInPlay(grid: Grid): BubbleColor[] {
  const colors = new Set<BubbleColor>();
  for (const cells of grid) for (const bubble of cells) if (bubble) colors.add(bubble.color);
  return [...colors];
}

export function lowestBubbleY(grid: Grid): number {
  for (let row = grid.length - 1; row >= 0; row--) {
    if (grid[row]!.some((bubble) => bubble !== null)) return cellCenter(row, 0).y + BUBBLE_RADIUS;
  }
  return 0;
}
