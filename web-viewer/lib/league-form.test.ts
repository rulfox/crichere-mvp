import { describe, expect, it } from "vitest";
import {
  amountInput,
  attentionLine,
  awardOps,
  digitsInput,
  discardBody,
  emptyForm,
  fromLeague,
  isDirty,
  leagueInitials,
  missingFields,
  newAward,
  plainNumber,
  previewLine,
  savedPath,
  startsOnLabel,
  toSaveRequest,
  type LeagueForm,
} from "./league-form";

const filled = (over: Partial<LeagueForm> = {}): LeagueForm => ({
  ...emptyForm(),
  name: "Kochi Premier League",
  state: "Kerala",
  district: "Ernakulam",
  groundId: "g1",
  groundName: "Kakkanad Turf",
  startsOn: "2027-01-12",
  ...over,
});

describe("emptyForm", () => {
  it("suggests the app's three awards", () => {
    expect(emptyForm().awards.map((a) => [a.id, a.name, a.cash, a.trophy])).toEqual([
      [null, "First Prize", "", false],
      [null, "Second Prize", "", false],
      [null, "Third Prize", "", false],
    ]);
  });
});

describe("missingFields", () => {
  it("lists every required field in form order with the app's messages", () => {
    const f = { ...emptyForm(), franchiseFee: "500" };
    expect(missingFields(f)).toEqual([
      ["name", "Enter a league name"],
      ["state", "Select a state"],
      ["district", "Select a district"],
      ["ground", "Select a ground or register a new one"],
      ["startsOn", "Pick a start date"],
      ["upiId", "Required when a fee is set"],
    ]);
  });
  it("needs the UPI ID only when a fee is set", () => {
    expect(missingFields(filled())).toEqual([]);
    expect(missingFields(filled({ playerFee: "100" }))).toEqual([["upiId", "Required when a fee is set"]]);
    expect(missingFields(filled({ playerFee: "100", upiId: "kpl@okaxis" }))).toEqual([]);
  });
  it("treats a blank name as missing", () => {
    expect(missingFields(filled({ name: "   " }))[0]).toEqual(["name", "Enter a league name"]);
  });
});

describe("attentionLine", () => {
  it("counts", () => {
    expect(attentionLine(1)).toBe("1 field needs attention");
    expect(attentionLine(3)).toBe("3 fields need attention");
  });
});

describe("isDirty", () => {
  it("is false for the untouched form and true after an edit", () => {
    const base = emptyForm();
    expect(isDirty(structuredClone(base), base)).toBe(false);
    expect(isDirty({ ...base, name: "K" }, base)).toBe(true);
    expect(isDirty({ ...base, pendingLogo: true }, base)).toBe(true);
    expect(isDirty({ ...base, awards: base.awards.slice(1) }, base)).toBe(true);
  });
  it("ignores award keys", () => {
    const base = emptyForm();
    expect(isDirty({ ...base, awards: base.awards.map((a) => ({ ...a, key: "x" + a.key })) }, base)).toBe(false);
  });
});

describe("inputs", () => {
  it("keeps digits for capacity and one decimal point for amounts", () => {
    expect(digitsInput("1a2.3")).toBe("123");
    expect(amountInput("1,500.5.0x")).toBe("1500.50");
    expect(amountInput("abc")).toBe("");
  });
});

describe("toSaveRequest", () => {
  it("maps the form like the app's buildSaveRequest", () => {
    const f = filled({
      description: "  ",
      format: "T20",
      franchises: "8",
      players: "96",
      franchiseFee: "5000",
      playerFee: "500.5",
      upiId: " kpl@okaxis ",
      awards: [{ ...newAward("Winner"), cash: "25000", trophy: true }, newAward("  "), newAward("Runner-up")],
    });
    expect(toSaveRequest(f, true)).toEqual({
      name: "Kochi Premier League",
      description: null,
      logoUrl: null,
      bannerUrl: null,
      state: "Kerala",
      district: "Ernakulam",
      groundId: "g1",
      startsOn: "2027-01-12",
      format: "T20",
      franchisesRequired: 8,
      playersRequired: 96,
      franchiseFee: 5000,
      playerFee: 500.5,
      organizerUpiId: "kpl@okaxis",
      awards: [
        { name: "Winner", cashAmount: 25000, hasTrophy: true },
        { name: "Runner-up", cashAmount: null, hasTrophy: false },
      ],
    });
  });
  it("leaves awards out on edit and blanks to null", () => {
    const r = toSaveRequest(filled({ format: " ", franchises: "", playerFee: "." }), false);
    expect(r.awards).toBeNull();
    expect(r.format).toBeNull();
    expect(r.franchisesRequired).toBeNull();
    expect(r.playerFee).toBeNull();
  });
  it("caps lengths to the backend's limits", () => {
    const r = toSaveRequest(filled({ name: "x".repeat(300), description: "d".repeat(5000) }), true);
    expect(r.name).toHaveLength(200);
    expect(r.description).toHaveLength(4000);
  });
});

describe("fromLeague", () => {
  it("loads a league for editing; an unlisted format is Other", () => {
    const f = fromLeague({
      name: "KPL",
      description: null,
      logoUrl: "https://m/l.jpg",
      bannerUrl: "https://m/b.jpg",
      bannerRemoved: true,
      state: "Kerala",
      district: "Ernakulam",
      groundId: "g1",
      groundName: "Kakkanad Turf",
      startsOn: "2027-01-12",
      format: "8 overs",
      franchisesRequired: 8,
      playersRequired: null,
      franchiseFee: 5000,
      playerFee: 12.5,
      organizerUpiId: "kpl@okaxis",
      awards: [
        { id: "b", name: "Runner-up", cashAmount: null, hasTrophy: false, displayOrder: 1 },
        { id: "a", name: "Winner", cashAmount: 25000, hasTrophy: true, displayOrder: 0 },
      ],
    });
    expect(f.formatOther).toBe(true);
    expect(f.format).toBe("8 overs");
    expect(f.bannerUrl).toBeNull();
    expect(f.logoUrl).toBe("https://m/l.jpg");
    expect(f.franchises).toBe("8");
    expect(f.players).toBe("");
    expect(f.franchiseFee).toBe("5000");
    expect(f.playerFee).toBe("12.5");
    expect(f.awards.map((a) => [a.id, a.name, a.cash, a.trophy])).toEqual([
      ["a", "Winner", "25000", true],
      ["b", "Runner-up", "", false],
    ]);
    expect(fromLeague({ format: "T20" }).formatOther).toBe(false);
    expect(fromLeague({ format: null }).formatOther).toBe(false);
  });
});

describe("awardOps", () => {
  const saved = (id: string, name: string, cash = "", trophy = false) => ({ ...newAward(name), id, cash, trophy });
  it("adds drafts with names, updates changed, deletes removed or blanked", () => {
    const loaded = [saved("a", "Winner", "100", true), saved("b", "Runner-up"), saved("c", "MoS"), saved("d", "Same")];
    const current = [
      { ...loaded[0], cash: "200" },
      { ...loaded[1], name: " " },
      loaded[3],
      newAward("Best bowler"),
      newAward(""),
    ];
    expect(awardOps(loaded, current)).toEqual([
      { op: "update", id: "a", body: { name: "Winner", cashAmount: 200, hasTrophy: true } },
      { op: "delete", id: "b" },
      { op: "add", body: { name: "Best bowler", cashAmount: null, hasTrophy: false } },
      { op: "delete", id: "c" },
    ]);
  });
  it("does nothing when nothing changed", () => {
    const loaded = [saved("a", "Winner")];
    expect(awardOps(loaded, loaded)).toEqual([]);
  });
});

describe("labels", () => {
  it("formats the start date like the boards", () => {
    expect(startsOnLabel("2027-01-12")).toBe("Tue, 12 Jan 2027");
    expect(startsOnLabel(null)).toBeNull();
    expect(startsOnLabel("2027-02-30")).toBe("2027-02-30");
  });
  it("builds the preview line from ground (or district) and date", () => {
    expect(previewLine({ groundName: null, district: null, startsOn: null })).toEqual({ text: "Ground name · start date", placeholder: true });
    expect(previewLine({ groundName: null, district: "Ernakulam", startsOn: null }).text).toBe("Ernakulam");
    expect(previewLine({ groundName: "Kakkanad Turf", district: "Ernakulam", startsOn: "2027-01-12" }).text).toBe("Kakkanad Turf · 12 Jan");
  });
  it("other helpers", () => {
    expect(leagueInitials(" Kochi  Premier League Cup ")).toBe("KPL");
    expect(plainNumber(5000)).toBe("5000");
    expect(plainNumber(null)).toBe("");
    expect(savedPath("a/b")).toBe("/leagues/a%2Fb");
    expect(discardBody(true)).toBe("Your edits won't be saved. The league stays as it was.");
    expect(discardBody(false)).toBe("This league won't be created.");
  });
});
