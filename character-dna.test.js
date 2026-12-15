const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  sharp = require("sharp");
const dna = require("./character-dna"),
  bench = require("./identity-test"),
  { geometry, overlap } = require("./character-geometry");
test("Description study isolates the original and reviews only candidate images", async () => {
  const cwd = process.cwd(),
    tmp = fs.mkdtempSync(
      path.join(require("node:os").tmpdir(), "artcreator-test-"),
    );
  try {
    process.chdir(tmp);
    const key = "game-test",
      base = "research-games/" + key + "/research/design",
      item = { name: "secret", file: "uploads/abcd.png" },
      dir = "requests/" + require("node:crypto").randomUUID();
    for (const f of [base, "uploads", dir])
      fs.mkdirSync(f, { recursive: true });
    fs.writeFileSync(
      base + "/catalog.json",
      JSON.stringify({ profiles: [item] }),
    );
    assert.throws(() => dna.safe({ file: "uploads/../a.png" }));
    const shape = Buffer.from(
      '<svg width="100" height="100"><path fill="red" d="M10 10H40V65H90V90H10Z"/></svg>',
    );
    await sharp(shape).png().toFile(item.file);
    await sharp(shape).flop().png().toFile("mirror.png");
    await sharp(shape).resize(200).png().toFile("large.png");
    const m = await geometry(item.file);
    assert.ok(overlap(m, await geometry("large.png")) > 96);
    assert.ok(overlap(m, await geometry("mirror.png")) < 75);
    let n = 0;
    const analyze = async (t, files) => {
      n++;
      assert.deepEqual(files, [item.file]);
      return JSON.stringify({
        ...Object.fromEntries(
          [
            "family",
            "construction",
            "face",
            "pose",
            "layers",
            "absent",
            "finish",
          ].map((k) => [k, "description"]),
        ),
        landmarks: [1, 2, 3].map((x) => ({
          part: "part",
          box: [x, x, 15, 15],
        })),
      });
    };
    for (let i = 0; i < 2; i++)
      await bench.read({ key, file: item.file, deep: true }, analyze);
    assert.equal(n, 1);
    const prompt = { profileKey: key, sourceFile: item.file };
    await assert.rejects(
      bench.generate(null, prompt, [item.file], dir),
      /Text-only/,
    );
    let tries = 0,
      reviews = 0;
    const output = await bench.generate(
      async (t, files, review) => {
        assert.ok(
          !t.includes(item.file) &&
            !t.includes("secret") &&
            !t.includes(m.mask),
        );
        if (review) {
          reviews++;
          assert.ok(!files.includes(item.file));
          return JSON.stringify({
            best: reviews,
            pass: reviews === 2,
            evidence: "checked",
            correction: "change pose",
          });
        }
        assert.deepEqual(files, []);
        if (tries++) {
          assert.match(t, /change pose/);
          return "large.png";
        }
        return "mirror.png";
      },
      prompt,
      [],
      dir,
      () => {},
    );
    assert.equal(output, "large.png");
    assert.equal(reviews, 2);
  } finally {
    process.chdir(cwd);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a matching silhouette cannot hide a thin or recolored border", () => {
  const m = {
    mask: Buffer.from([255]).toString("base64"),
    aspect: 1,
    bands: [],
    contour: { outerWidthPctHeight: 4, exposedEdges: { crest: "#6465e6" } },
  };
  const result = bench.diff(m, {
    ...m,
    contour: { outerWidthPctHeight: 2, exposedEdges: { crest: "#010101" } },
  });
  assert.equal(result.score, 100);
  assert.equal(result.strokeMiss, true);
  assert.match(result.correction, /crest border should be #6465e6/);
  assert.equal(bench.diff(m, m).strokeMiss, false);
});
test("colored border width scales with subject height", async () => {
  for (const scale of [1, 2]) {
    const png = await sharp(
      Buffer.from(
        '<svg width="200" height="200"><rect width="200" height="200" fill="white"/><rect x="20" y="20" width="160" height="160" fill="#ffeeaa" stroke="#995200" stroke-width="8"/></svg>',
      ),
    )
      .resize(200 * scale)
      .png()
      .toBuffer();
    const m = await geometry(png, [{ part: "frame", box: [0, 0, 100, 100] }]);
    assert.ok(Math.abs(m.contour.outerWidthPctHeight - 4.76) < 0.5);
    assert.equal(m.contour.exposedEdges.frame, "#995200");
  }
});

test("variant names are excluded as same-family references", () => {
  const { family } = require("./structure");
  for (const [a, b] of [
    ["Knight", "Knight2 OpponentD"],
    ["Assassin3", "Assassin3 Minion"],
    ["Hero_Corn 3", "Soldier_Corn_Diamond"],
    ["Hero_Potato 1", "Hero_Potato 3"],
  ])
    assert.equal(family(a), family(b));
  assert.notEqual(family("Hero_Tomato 3"), family("Hero_Potato 3"));
});

test("slider targets override conflicting prose while preserving unrelated traits", () => {
  const { sliderGuide } = require("./public/rubric");
  const g = sliderGuide([{ trait: "outline", target: 56 }]);
  assert.equal(
    g.clean("Draw thick black outer contours. Use warm orange."),
    "Use warm orange.",
  );
  assert.equal(g.style({ ink: "Keep a strong outer contour." }).ink, "");
  assert.match(g.instructions[0].instruction, /2.52%/);
});
test("review retries a 96 estimate against 56 and retains the closer attempt", async () => {
  const { render } = require("./slider-review");
  for (const [scores, expected] of [
    [[96, 57], 2],
    [[78, 96], 1],
    [[56], 1],
  ]) {
    let calls = 0;
    const result = await render(
      async (text, files, review) => {
        if (review) {
          assert(!text.includes("56"));
          assert.deepEqual(files, ["image" + calls]);
          return JSON.stringify({
            scores: { outline: scores[calls - 1] },
            subjectsPass: true,
          });
        }
        if (calls) assert.match(text, /Decrease Outlines/);
        return "image" + ++calls;
      },
      { visualTargets: [{ trait: "outline", target: 56 }] },
      [],
      () => {},
      () => {},
    );
    assert.equal(calls, scores.length);
    assert.equal(result.image, "image" + expected);
  }
});

test("handmade variation 94 flags 74 and keeps all mismatches", async () => {
  const { render } = require("./slider-review");
  const targets = [
    "regularity",
    "dimension",
    "shading",
    "detail",
    "outline",
    "contrast",
    "brightness",
  ].map((trait) => ({ trait, target: trait === "regularity" ? 94 : 0 }));
  let attempts = 0;
  const result = await render(
    async (text, files, review) => {
      if (review)
        return JSON.stringify({
          subjectsPass: true,
          scores: Object.fromEntries(
            targets.map((a) => [a.trait, a.trait === "regularity" ? 74 : 70]),
          ),
        });
      if (attempts)
        assert.match(
          text,
          /Increase Handmade variation from estimated 74 to 94/,
        );
      return "image" + ++attempts;
    },
    { visualTargets: targets },
    [],
    () => {},
    () => {},
  );
  assert.equal(attempts, 2);
  assert.match(result.warning, /74\/94/);
  assert.match(result.warning, /Overall brightness/);
  assert.equal(result.scores.regularity, 74);
});
test("review sees composition before retry and prioritizes valid lineup", async () => {
  const { render } = require("./slider-review");
  let attempts = 0;
  const result = await render(
    async (text, files, review) => {
      if (review) {
        assert.match(text, /southeast/);
        return JSON.stringify({
          subjectsPass: attempts === 2,
          reason: "Show mount",
          scores: { dimension: attempts === 1 ? 36 : 51 },
        });
      }
      if (attempts) assert.match(text, /Show mount/);
      return "image" + ++attempts;
    },
    {
      characters: ["horseman"],
      style: { camera: "southeast" },
      visualTargets: [{ trait: "dimension", target: 36 }],
    },
    [],
    () => {},
    () => {},
  );
  assert.equal(result.image, "image2");
});
