// Opaque pins exercise the browser contract only. They cannot resolve in an archive.
export const capture = (page, residentId) =>
  page.evaluate((id) => {
    const ref = {
      id: "test",
      version: "1.0.0",
      sha256: "1".repeat(64),
      manifestHash: "2".repeat(64),
    };
    return window.eterna.createRecipe({
      residentId: id,
      geometry: ref,
      revision: 1,
      seed: 47,
      layers: [{ channel: "mask", source: ref, mask: ref, opacity: 1 }],
      overrides: [],
      baked: [],
      corrections: {},
      generator: { id: "contract", version: "1.0.0", deterministic: true },
    });
  }, residentId);
