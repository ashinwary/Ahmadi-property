import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import areaFacts from "@/data/area-facts.json";
import { areaPageSlugs, getArea } from "@/data/areas";
import { guideSlugs } from "@/data/communities";
import names from "@/data/places.json";
import { findLocation, locationSlugs, placeGroups, placesIn, regions } from "@/data/places";
import map from "@/data/region-map.json";

describe("the areas the website covers", () => {
  test("the eight areas the owner listed, Durham Region first", () => {
    expect(regions.map(({ name }) => name)).toEqual([
      "Durham Region", "City of Toronto", "York Region", "Peel Region", "Halton Region", "Niagara Region", "Waterloo Region", "Oxford County",
    ]);
  });

  test("every town has an outline or an official point, and every area a frame, an outline and census figures", () => {
    for (const place of names.places) {
      const shape = map.places.find((p) => p.slug === place.slug);
      expect(shape, place.slug).toBeTruthy();
      expect(Boolean(shape!.path) || Boolean(place.parent), place.slug).toBe(true);
    }
    for (const { slug } of regions) {
      expect(map.views[slug], slug).toHaveLength(4);
      expect(map.regions.find((r) => r.slug === slug)?.path, slug).toBeTruthy();
      expect((areaFacts.areas as Record<string, unknown>)[slug], slug).toBeTruthy();
      expect(placesIn(slug).length, slug).toBeGreaterThan(0);
    }
  });

  test("the 19 community guides are still there, each in the right area", () => {
    expect(guideSlugs()).toHaveLength(19);
    expect(findLocation("bowmanville")).toMatchObject({ region: "durham-region", parent: "clarington" });
    expect(findLocation("scarborough")).toMatchObject({ region: "toronto", parent: "toronto" });
    expect(findLocation("markham")).toMatchObject({ region: "york-region" });
    expect(findLocation("mississauga")).toMatchObject({ region: "peel-region" });
  });

  test("location menus: each area offers itself first, then its towns, and no choice appears twice", () => {
    for (const group of placeGroups) {
      const region = regions.find((r) => r.name === group.label)!;
      expect(group.places[0]!.slug, group.label).toBe(region.slug);
      expect(group.places[0]!.name, group.label).toMatch(/^All of /);
    }
    const values = placeGroups.flatMap((group) => group.places.map((place) => place.slug));
    expect(new Set(values).size).toBe(values.length);
    expect(new Set(values)).toEqual(new Set(locationSlugs));
  });

  test("an area page names its municipalities from the boundary data, and its figures add up", () => {
    const halton = getArea("halton-region")!;
    expect(halton.intro).toBe("Halton Region is made up of four municipalities: Burlington, Halton Hills, Milton and Oakville.");
    expect(getArea("toronto")).toBeNull(); // the City of Toronto's guide is its area page
    for (const slug of areaPageSlugs()) {
      const facts = (areaFacts.areas as Record<string, { homes: number; homeTypes: Record<string, number> }>)[slug]!;
      const sum = Object.values(facts.homeTypes).reduce((a, b) => a + b, 0);
      expect(sum, slug).toBeLessThanOrEqual(facts.homes);
      expect(sum, slug).toBeGreaterThan(facts.homes * 0.97);
    }
  });
});

describe("what reaches browsers", () => {
  test("the place list is small, and no browser code imports the outlines", () => {
    expect(JSON.stringify(names).length).toBeLessThan(8 * 1024);
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name)) files.push(path);
      }
    };
    walk(new URL("../../src", import.meta.url).pathname.replaceAll("%20", " "));
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (!/^["']use client["']/m.test(text) && !file.endsWith("/data/places.ts") && !file.endsWith("/features/properties/criteria.ts")) continue;
      expect(text, file).not.toMatch(/from ["'][^"']*(region-map\.json|\/data\/communities|\/data\/areas)["']/);
    }
  });
});
