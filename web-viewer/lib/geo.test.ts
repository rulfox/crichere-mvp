import { describe, expect, it } from "vitest";
import { areaName, inIndia, matchDistrict, matchState, pinLine, searchQueries, toPlace, type AddressComponent } from "./geo";

// Shapes as Google's reverse geocoder returns them for points in Kochi and Bengaluru.
const kochi: AddressComponent[] = [
  { long_name: "Kakkanad", short_name: "Kakkanad", types: ["sublocality_level_1", "sublocality", "political"] },
  { long_name: "Kochi", short_name: "Kochi", types: ["locality", "political"] },
  { long_name: "Ernakulam", short_name: "Ernakulam", types: ["administrative_area_level_3", "political"] },
  { long_name: "Kerala", short_name: "KL", types: ["administrative_area_level_1", "political"] },
  { long_name: "India", short_name: "IN", types: ["country", "political"] },
];
const bengaluru: AddressComponent[] = [
  { long_name: "Bengaluru", short_name: "Bengaluru", types: ["locality", "political"] },
  { long_name: "Bangalore Division", short_name: "Bangalore Division", types: ["administrative_area_level_2", "political"] },
  { long_name: "Bengaluru Urban", short_name: "Bengaluru Urban", types: ["administrative_area_level_3", "political"] },
  { long_name: "Karnataka", short_name: "KA", types: ["administrative_area_level_1", "political"] },
];
const states = [{ name: "Kerala", code: "KL" }, { name: "Karnataka", code: "KA" }];

describe("matchState / matchDistrict", () => {
  it("matches level 1 to a state, case-insensitively", () => {
    expect(matchState(kochi, states)?.code).toBe("KL");
    expect(matchState(kochi, [{ name: "KERALA" }])?.name).toBe("KERALA");
    expect(matchState([], states)).toBeNull();
  });
  it("matches level 3, then level 2, then the locality to a district", () => {
    expect(matchDistrict(kochi, [{ name: "Ernakulam" }, { name: "Idukki" }])?.name).toBe("Ernakulam");
    expect(matchDistrict(bengaluru, [{ name: "Bengaluru Urban" }])?.name).toBe("Bengaluru Urban");
    expect(matchDistrict(bengaluru, [{ name: "Bangalore" }])?.name).toBe("Bangalore");
    expect(matchDistrict(kochi, [{ name: "Thrissur" }])).toBeNull();
  });
});

describe("search", () => {
  it("adds the league's area first, then the bare query", () => {
    expect(searchQueries(" infopark ", "Ernakulam", "Kerala")).toEqual(["infopark, Ernakulam, Kerala", "infopark"]);
    expect(searchQueries("infopark", null, null)).toEqual(["infopark"]);
    expect(searchQueries("  ", "Ernakulam", "Kerala")).toEqual([]);
    expect(areaName(null, "Kerala")).toBe("Kerala");
    expect(areaName(null, null)).toBeNull();
  });
  it("splits a formatted address into title and subtitle", () => {
    expect(toPlace("Rajaram College, Vidyanagar, Kolhapur, Maharashtra 416004, India", 16.6, 74.2)).toEqual({
      title: "Rajaram College",
      subtitle: "Vidyanagar, Kolhapur, Maharashtra 416004",
      lat: 16.6,
      lng: 74.2,
    });
  });
  it("knows India's box", () => {
    expect(inIndia(10.0, 76.3)).toBe(true);
    expect(inIndia(51.5, -0.1)).toBe(false);
  });
  it("describes the pin", () => {
    expect(pinLine(false, "Ernakulam", "Kerala")).toBe("Pin not placed yet");
    expect(pinLine(true, "Ernakulam", "Kerala")).toBe("Ernakulam, Kerala · pin placed");
  });
});
