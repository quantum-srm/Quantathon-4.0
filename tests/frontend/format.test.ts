import { describe, expect, it } from "vitest";

import { formatDay, formatRange, formatTime } from "@/frontend/format";

describe("formatting in India time", () => {
  it("reads a UTC instant as IST, across midnight", () => {
    // 22:00 UTC on the 16th is 03:30 on the 17th in India.
    expect(formatDay("2027-03-16T22:00:00.000Z")).toBe("17 March 2027");
    expect(formatTime("2027-03-16T22:00:00.000Z")).toBe("3:30 am");
  });

  it("writes a one-day range once, with both times", () => {
    expect(formatRange("2027-03-16T22:00:00.000Z", "2027-03-17T18:27:00.000Z")).toBe("17 March 2027, 3:30 am to 11:57 pm IST");
  });

  it("writes both days for a range that crosses days in IST", () => {
    expect(formatRange("2027-03-16T22:00:00.000Z", "2027-03-18T12:30:00.000Z")).toBe(
      "17 March 2027, 3:30 am to 18 March 2027, 6:00 pm IST",
    );
  });

  it("copes with no end time", () => {
    expect(formatRange("2027-03-16T22:00:00.000Z", null)).toBe("17 March 2027, 3:30 am IST");
  });
});
