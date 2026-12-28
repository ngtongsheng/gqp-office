import { describe, expect, it } from "vitest";
import { mainProducts } from "./summary-data";

const of = (...products: string[]) =>
  products.map((product) => ({ product, supplier: null }));

describe("mainProducts", () => {
  it("leaves out adhesive and accessories", () => {
    expect(mainProducts(of(...["Carpet Tile", "Adhesive", "Accessory"]))).toBe(
      "Carpet Tile",
    );
  });
  it("shortens a product with brand and colour to its type, once", () => {
    expect(
      mainProducts(
        of(...["Halcyon Carpet Tile 50x50 Graphite", "Carpet Tile"]),
      ),
    ).toBe("Carpet Tile");
  });
  it("reads planks as vinyl tile and broadloom as carpet roll", () => {
    expect(
      mainProducts(
        of(
          ...[
            "Orbis Vinyl Plank Oak Natural",
            "Halcyon Broadloom Axminster Garnet",
          ],
        ),
      ),
    ).toBe("Vinyl Tile, Carpet Roll");
  });
  it("keeps a product that names no listed type", () => {
    expect(mainProducts(of(...["Vinyl Sheet", "Carpet Roll"]))).toBe(
      "Vinyl Sheet, Carpet Roll",
    );
  });
  it("marks a type as Unijoy when any of its lines is", () => {
    expect(
      mainProducts([
        { product: "Carpet Tile", supplier: null },
        { product: "Carpet Tile", supplier: "unijoy" },
        { product: "Vinyl Tile", supplier: "Orbis" },
      ]),
    ).toBe("Carpet Tile (Unijoy), Vinyl Tile");
  });
});
