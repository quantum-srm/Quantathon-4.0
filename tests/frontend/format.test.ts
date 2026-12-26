import { describe, expect, it } from "vitest";

import { calendarLink, formatDay, formatRange, formatTime } from "@/frontend/format";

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

import { formatSpan, splitDayLabel } from "@/frontend/format";

describe("formatSpan: dates only, in India time", () => {
  it("joins days in one month with an en dash and names the month once", () => {
    expect(formatSpan("2027-03-16T22:00:00.000Z", "2027-03-18T12:30:00.000Z")).toBe("17–18 March 2027");
  });
  it("names both months when the event crosses one", () => {
    expect(formatSpan("2027-02-27T10:00:00.000Z", "2027-03-01T10:00:00.000Z")).toBe("27 February – 1 March 2027");
  });
  it("gives one date for a one-day event or no end", () => {
    expect(formatSpan("2027-03-16T22:00:00.000Z", "2027-03-17T18:27:00.000Z")).toBe("17 March 2027");
    expect(formatSpan("2027-03-16T22:00:00.000Z", null)).toBe("17 March 2027");
  });
});

describe("splitDayLabel", () => {
  it("splits a programme label into the day and a big date", () => {
    expect(splitDayLabel("Day 1 · 17 Mar")).toEqual({ label: "Day 1", num: "17", month: "Mar" });
  });
  it("returns null for a label that is not of that shape, so the page shows it plainly", () => {
    expect(splitDayLabel("9:00 am")).toBeNull();
  });
});

import { formatWeekdays } from "@/frontend/format";

describe("formatWeekdays", () => {
  it("names two consecutive days with 'and'", () => {
    expect(formatWeekdays("2027-03-16T22:00:00.000Z", "2027-03-18T12:30:00.000Z")).toBe("Wednesday and Thursday");
  });
  it("names one day, and a longer run with 'to'", () => {
    expect(formatWeekdays("2027-03-16T22:00:00.000Z", null)).toBe("Wednesday");
    expect(formatWeekdays("2027-03-16T22:00:00.000Z", "2027-03-19T12:30:00.000Z")).toBe("Wednesday to Friday");
  });
});

describe("calendarLink", () => {
  it("fills in the title and a half-hour slot in UTC", () => {
    const url = new URL(calendarLink("Quantathon 4.0: registration opens", "2027-01-14T18:30:00.000Z", "https://quantathon.sqcc.in"));
    expect(url.searchParams.get("dates")).toBe("20270114T183000Z/20270114T190000Z");
    expect(url.searchParams.get("text")).toBe("Quantathon 4.0: registration opens");
  });
});
