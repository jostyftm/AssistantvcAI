export interface WorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const FLOATING_BAR_SIZE = { width: 444, height: 58 } as const;
export const FLOATING_DRAWER_SIZE = { width: 520, height: 600 } as const;
export const FLOATING_DRAWER_MIN_SIZE = { width: 444, height: 440 } as const;
export const FULL_WINDOW_SIZE = { width: 1180, height: 780 } as const;
export const FULL_WINDOW_MIN_SIZE = { width: 880, height: 600 } as const;

const FLOATING_EDGE_MARGIN = 24;
const SMALL_SCREEN_MARGIN = 16;

/**
 * Computes floating widget bounds inside the given work area.
 * Places near top-right by default, or clamps currentPos so expanded drawers
 * never overflow off any display edge.
 */
export function computeFloatingBounds(
  workArea: WorkArea,
  size: { width: number; height: number },
  currentPos?: { x: number; y: number }
): WindowBounds {
  const maxWidth = Math.max(200, workArea.width - SMALL_SCREEN_MARGIN);
  const maxHeight = Math.max(48, workArea.height - SMALL_SCREEN_MARGIN);

  const width = Math.min(size.width, maxWidth);
  const height = Math.min(size.height, maxHeight);

  const minX = workArea.x;
  const maxX = workArea.x + Math.max(0, workArea.width - width);
  const minY = workArea.y;
  const maxY = workArea.y + Math.max(0, workArea.height - height);

  const rawX = currentPos
    ? currentPos.x
    : workArea.x + workArea.width - width - FLOATING_EDGE_MARGIN;
  const rawY = currentPos ? currentPos.y : workArea.y + FLOATING_EDGE_MARGIN;

  return {
    x: Math.round(Math.min(maxX, Math.max(minX, rawX))),
    y: Math.round(Math.min(maxY, Math.max(minY, rawY))),
    width: Math.round(width),
    height: Math.round(height)
  };
}

/**
 * Computes centered bounds for the full workspace window inside the work area.
 */
export function computeFullWindowBounds(workArea: WorkArea): WindowBounds {
  const width = Math.max(
    Math.min(FULL_WINDOW_MIN_SIZE.width, workArea.width),
    Math.min(FULL_WINDOW_SIZE.width, Math.max(320, workArea.width - 40))
  );
  const height = Math.max(
    Math.min(FULL_WINDOW_MIN_SIZE.height, workArea.height),
    Math.min(FULL_WINDOW_SIZE.height, Math.max(240, workArea.height - 40))
  );

  return {
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    width: Math.round(width),
    height: Math.round(height)
  };
}
