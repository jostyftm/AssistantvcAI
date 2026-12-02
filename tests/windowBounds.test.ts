import { describe, expect, it } from 'vitest';
import {
  computeFloatingBounds,
  computeFullWindowBounds,
  FLOATING_BAR_SIZE,
  FLOATING_DRAWER_SIZE
} from '../src/main/utils/windowBounds';

describe('windowBounds', () => {
  const primaryWorkArea = { x: 0, y: 0, width: 1920, height: 1040 };

  it('places floating bar near top-right by default', () => {
    const bounds = computeFloatingBounds(primaryWorkArea, FLOATING_BAR_SIZE);
    expect(bounds).toEqual({
      x: 1920 - FLOATING_BAR_SIZE.width - 24,
      y: 24,
      width: FLOATING_BAR_SIZE.width,
      height: FLOATING_BAR_SIZE.height
    });
  });

  it('clamps expanded drawer when positioned near right or bottom edges', () => {
    const nearEdgePos = { x: 1700, y: 820 };
    const bounds = computeFloatingBounds(
      primaryWorkArea,
      FLOATING_DRAWER_SIZE,
      nearEdgePos
    );

    expect(bounds.x + bounds.width).toBeLessThanOrEqual(
      primaryWorkArea.x + primaryWorkArea.width
    );
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(
      primaryWorkArea.y + primaryWorkArea.height
    );
    expect(bounds.x).toBe(1920 - FLOATING_DRAWER_SIZE.width);
    expect(bounds.y).toBe(1040 - FLOATING_DRAWER_SIZE.height);
  });

  it('supports secondary and negative-origin monitors', () => {
    const leftMonitor = { x: -1920, y: 0, width: 1920, height: 1080 };
    const defaultLeft = computeFloatingBounds(leftMonitor, FLOATING_BAR_SIZE);
    expect(defaultLeft.x).toBe(-FLOATING_BAR_SIZE.width - 24);
    expect(defaultLeft.y).toBe(24);

    const clampedNegative = computeFloatingBounds(leftMonitor, FLOATING_DRAWER_SIZE, {
      x: -2100,
      y: -50
    });
    expect(clampedNegative.x).toBe(-1920);
    expect(clampedNegative.y).toBe(0);
  });

  it('centers full window and clamps on small screens', () => {
    const centered = computeFullWindowBounds(primaryWorkArea);
    expect(centered).toEqual({
      x: Math.round((1920 - 1180) / 2),
      y: Math.round((1040 - 780) / 2),
      width: 1180,
      height: 780
    });

    const smallScreen = { x: 0, y: 0, width: 800, height: 550 };
    const clamped = computeFullWindowBounds(smallScreen);
    expect(clamped.width).toBeLessThanOrEqual(800);
    expect(clamped.height).toBeLessThanOrEqual(550);
    expect(clamped.x).toBeGreaterThanOrEqual(0);
    expect(clamped.y).toBeGreaterThanOrEqual(0);
  });
});
