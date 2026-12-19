import { open, test, expect } from "nsh/test";

test("renders Material 3 Rubik Solver screen, solves a scrambled cube in QuickJS, and opens Scanner with camera button", async () => {
  const app = await open("./App.tsx");
  await app.waitFor("Risolvi Cubo");
  await app.waitFor("Mescola");
  await app.waitFor("Scansiona");
  await app.waitFor("Reset");

  // 1. Trigger solve on already-solved cube -> fast-path shows Cubo già risolto
  await app.press("Risolvi Cubo");
  await app.waitFor("Cubo già risolto");

  // 2. Scramble 18 moves and run a real non-trivial QuickJS Kociemba solve
  await app.press("Mescola");
  await app.waitFor("Risolvi Cubo", { timeout: 10000 });
  await app.press("Risolvi Cubo");
  await app.waitFor("Prima mossa", { timeout: 45000 });

  // 3. Navigate to Scanner tab and confirm camera shutter/activate, gallery, and rotation buttons
  await app.press("Scansiona");
  await app.waitFor("Attiva Fotocamera");
  await app.waitFor("Galleria");
  await app.waitFor("Mostra freccia");
  await app.waitFor("Ruota foto -90°");
  await app.waitFor("Ruota foto +90°");

  expect(true).toBe(true);
});
