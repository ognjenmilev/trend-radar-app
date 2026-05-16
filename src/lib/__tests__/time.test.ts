import { describe, it, expect } from "vitest";
import { isInQuietWindow } from "../time";

// April 23 2026 is DST in Europe/Berlin (UTC+2) and America/New_York (UTC-4).

describe("isInQuietWindow", () => {
  describe("null inputs", () => {
    const now = new Date("2026-04-23T12:00:00Z");

    it("returns false when from is null", () => {
      expect(isInQuietWindow(now, "UTC", null, "06:00")).toBe(false);
    });

    it("returns false when to is null", () => {
      expect(isInQuietWindow(now, "UTC", "18:00", null)).toBe(false);
    });

    it("returns false when both are null", () => {
      expect(isInQuietWindow(now, "UTC", null, null)).toBe(false);
    });
  });

  describe("non-crossing window 09:00-17:00 (UTC)", () => {
    const tz = "UTC";
    const from = "09:00";
    const to = "17:00";

    it("08:59 → outside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T08:59:00Z"), tz, from, to)).toBe(false);
    });

    it("09:00 → inside (boundary inclusive)", () => {
      expect(isInQuietWindow(new Date("2026-04-23T09:00:00Z"), tz, from, to)).toBe(true);
    });

    it("12:30 → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T12:30:00Z"), tz, from, to)).toBe(true);
    });

    it("16:59 → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T16:59:00Z"), tz, from, to)).toBe(true);
    });

    it("17:00 → outside (boundary exclusive)", () => {
      expect(isInQuietWindow(new Date("2026-04-23T17:00:00Z"), tz, from, to)).toBe(false);
    });
  });

  describe("midnight-crossing window 18:00-06:00 (Europe/Berlin, DST = UTC+2)", () => {
    const tz = "Europe/Berlin";
    const from = "18:00";
    const to = "06:00";

    it("17:59 Berlin → outside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T15:59:00Z"), tz, from, to)).toBe(false);
    });

    it("18:00 Berlin → inside (boundary inclusive)", () => {
      expect(isInQuietWindow(new Date("2026-04-23T16:00:00Z"), tz, from, to)).toBe(true);
    });

    it("23:59 Berlin → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T21:59:00Z"), tz, from, to)).toBe(true);
    });

    it("00:00 Berlin (next day) → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T22:00:00Z"), tz, from, to)).toBe(true);
    });

    it("05:59 Berlin → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T03:59:00Z"), tz, from, to)).toBe(true);
    });

    it("06:00 Berlin → outside (boundary exclusive)", () => {
      expect(isInQuietWindow(new Date("2026-04-23T04:00:00Z"), tz, from, to)).toBe(false);
    });
  });

  describe("same Date, different timezones with window 18:00-06:00", () => {
    // 2026-04-23T16:30:00Z = 16:30 UTC = 18:30 Berlin = 12:30 New York
    const instant = new Date("2026-04-23T16:30:00Z");
    const from = "18:00";
    const to = "06:00";

    it("UTC (16:30) → outside", () => {
      expect(isInQuietWindow(instant, "UTC", from, to)).toBe(false);
    });

    it("Europe/Berlin (18:30) → inside", () => {
      expect(isInQuietWindow(instant, "Europe/Berlin", from, to)).toBe(true);
    });

    it("America/New_York (12:30) → outside", () => {
      expect(isInQuietWindow(instant, "America/New_York", from, to)).toBe(false);
    });
  });

  describe("almost-all-day window 00:00-23:59 (manual test config)", () => {
    const tz = "UTC";
    const from = "00:00";
    const to = "23:59";

    it("00:00 → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T00:00:00Z"), tz, from, to)).toBe(true);
    });

    it("12:00 → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T12:00:00Z"), tz, from, to)).toBe(true);
    });

    it("23:58 → inside", () => {
      expect(isInQuietWindow(new Date("2026-04-23T23:58:00Z"), tz, from, to)).toBe(true);
    });

    it("23:59 → outside (boundary exclusive)", () => {
      expect(isInQuietWindow(new Date("2026-04-23T23:59:00Z"), tz, from, to)).toBe(false);
    });
  });
});
