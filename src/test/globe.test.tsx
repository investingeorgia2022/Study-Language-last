import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Hero3D from "@/components/lv/Hero3D";
import {
  buildGreatCircleArcPoints,
  CONTINENT_POLYGONS,
  latLonToVector3,
  LINGUISTIC_HUBS,
} from "@/components/lv/globe/geoData";

afterEach(() => {
  cleanup();
});

describe("3D Globe geo utilities", () => {
  it("projects geographic coordinates onto a sphere of exact radius", () => {
    const r = 1.62;
    for (const hub of LINGUISTIC_HUBS) {
      const p = latLonToVector3(hub.lat, hub.lon, r);
      expect(p.length()).toBeCloseTo(r, 4);
    }
    const northPole = latLonToVector3(90, 0, r);
    expect(northPole.y).toBeCloseTo(r, 5);
    expect(Math.hypot(northPole.x, northPole.z)).toBeCloseTo(0, 5);
  });

  it("builds elevated great-circle arcs between Georgia and Israel", () => {
    const georgia = LINGUISTIC_HUBS.find((h) => h.id === "georgia")!;
    const israel = LINGUISTIC_HUBS.find((h) => h.id === "israel")!;
    const radius = 1.62;
    const pts = buildGreatCircleArcPoints(georgia, israel, radius, 24, 0.22);

    expect(pts).toHaveLength(25);
    expect(pts[0]!.length()).toBeCloseTo(radius, 3);
    expect(pts[24]!.length()).toBeCloseTo(radius, 3);
    expect(pts[12]!.length()).toBeGreaterThan(radius + 0.04);
  });

  it("includes closed recognizable continent polygons", () => {
    expect(CONTINENT_POLYGONS.length).toBeGreaterThanOrEqual(15);
    for (const poly of CONTINENT_POLYGONS) {
      expect(poly.length).toBeGreaterThanOrEqual(4);
      expect(poly[0]).toEqual(poly[poly.length - 1]);
    }
  });
});

describe("Hero3D component", () => {
  it("renders gracefully with WebGL fallback and both Hebrew & Georgian badges", () => {
    render(<Hero3D />);

    expect(screen.getByText("עברית")).toBeTruthy();
    expect(screen.getByText("ქართული")).toBeTruthy();
    expect(
      screen.getByLabelText("LinguaVision interactive 3D language globe connecting Hebrew and Georgian"),
    ).toBeTruthy();
  });
});
