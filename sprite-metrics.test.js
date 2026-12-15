const test = require("node:test");
const assert = require("node:assert/strict");
const { measure, compile, assess } = require("./sprite-metrics");
const sharp = require("sharp");
test("a grounded stance cannot pass a mismatched lower silhouette", async t => {
  const fs = require("node:fs");
  const dir = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "stance-"));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const parts = {head:"Round",body:"Compact",arms:"Hidden",hands:"Implied",equipment:"Overlapping",legs:"Hidden",feet:"Hem covers all but two dark slivers",rendering:"Flat"};
  const checks = Object.fromEntries(Object.keys(parts).map(k=>[k,true]));
  const plan = {keep:[2],parts,handMode:"implied",construction:"Standing",finish:"Flat"};
  const calls = [];
  const replies = [
    JSON.stringify({references:[],construction:"Standing",finish:"Flat"}),
    JSON.stringify(plan), "one.png",
    JSON.stringify({best:1,pass:true,handMode:"implied",checks:{...checks,feet:false}}),
    "two.png",
    JSON.stringify({best:2,pass:true,handMode:"implied",checks})
  ];
  const selected = await require("./design").generate(async (task,refs) => {
    calls.push({task,refs});
    return replies.shift();
  }, {profileKey:"game-stance-fixture",subjects:"Archer"}, ["promo.png","cast.png"], dir, ()=>{});
  assert.equal(selected,"two.png");
  assert.match(calls[4].task,/feet: Hem covers/);
  assert.deepEqual(calls[2].refs,["cast.png"]);
  assert.deepEqual(calls[5].refs,["cast.png","one.png","two.png"]);
  const outputs = [JSON.stringify({references:[]}),JSON.stringify(plan)];
  for (const i of [1,2]) outputs.push(i+".png",JSON.stringify({best:i,pass:true,handMode:"articulated",checks}));
  await assert.rejects(require("./design").generate(async ()=>outputs.shift(),
    {profileKey:"game-stance-fixture",subjects:"Archer"}, ["promo.png","cast.png"],dir,()=>{}),/No candidate passed.*hands: Implied/);
  assert.equal(JSON.parse(fs.readFileSync(dir+"/direction.json")).selected,undefined);
});
test("family planning uses text only and the reviewer receives the same construction", async () => {
  const { planFamily, inspectCandidates } = require("./sprite-metrics");
  const brief = {
    subject: "A courier",
    designRules: ["Eyes are small marks."],
  };
  const plan = {
    family: "Compact units",
    construction: "Eyes low on the face.",
    finish: "Two tones.",
    checks: ["Small eyes", "Compact body", "Hard shadows"],
  };
  brief.familyPlan = await planFamily(async (input, images, textOnly) => {
    assert.deepEqual(images, []);
    assert.equal(textOnly, true);
    assert.match(input, /Eyes are small marks/);
    return JSON.stringify(plan);
  }, brief);
  await inspectCandidates(
    async (input, images) => {
      assert.deepEqual(JSON.parse(input.split("\n").at(-1)).familyPlan, plan);
      assert.deepEqual(images, ["output.png"]);
      return JSON.stringify({
        best: 1,
        pass: false,
        evidence: "Large eyes",
        correction: "Shrink eyes",
      });
    },
    brief,
    [{ index: 1, image: "output.png" }],
  );
  await assert.rejects(
    planFamily(async () => "{}", brief),
    /Incomplete/,
  );
});
const { inspectCandidates } = require("./sprite-metrics");

test("the reviewer receives only generated attempts and may prefer the first", async () => {
  const candidates = [1, 2].map((index) => ({
    index,
    image: "result" + index,
    evidence: "measured",
  }));
  const verdict = await inspectCandidates(
    async (input, images, plan) => {
      assert.equal(plan, true);
      assert.deepEqual(images, ["result1", "result2"]);
      assert.doesNotMatch(input, /private-source/);
      return JSON.stringify({
        best: 1,
        pass: true,
        evidence: "Cleaner silhouette",
        correction: "",
      });
    },
    { subject: "Frog", references: ["private-source"] },
    candidates,
  );
  assert.equal(verdict.best, 1);
  await assert.rejects(
    inspectCandidates(async () => '{"best":3,"pass":true}', {}, candidates),
    /incomplete verdict/,
  );
});

test("outline thickness and silhouette geometry survive a change in scale", async () => {
  for (const size of [100, 200]) {
    const bytes = await sharp(
      Buffer.from(
        `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="white"/><rect x="20" y="10" width="60" height="80"/><rect x="23" y="13" width="54" height="74" fill="red"/></svg>`,
      ),
    )
      .png()
      .toBuffer();
    const m = await measure(bytes);
    assert.equal(m.aspect, 0.75);
    assert.equal(m.stroke, 3.75);
    assert.equal(m.fill, 100);
  }
});
test("settings only strips reference routing and ignores irrelevant axes", () => {
  const study = {
    rules: ["Sample Game uses soft colors."],
    metrics: { stroke: [3, 4, 5] },
  };
  const prompt = {
    referenceGame: "Sample Game",
    profileKey: "game-sample",
    references: [{ file: "uploads/example.png" }],
    subjects: "Courier",
    researchStyle: {
      labels: [],
      dimensions: {
        "Overall style": [{ key: "outline", score: 90 }],
        Linework: [{ key: "inkColor", score: 85 }],
        UI: [{ key: "density", score: 4 }],
      },
    },
  };
  const { brief, metrics } = compile(prompt, study);
  assert.doesNotMatch(
    JSON.stringify(brief),
    /uploads|Sample Game|game-sample|Interface density/,
  );
  assert.equal(metrics.stroke, undefined);
  assert.match(brief.rendering.join(" "), /ink hue/);
  prompt.researchStyle.dimensions.Linework[0].score = 10;
  assert.deepEqual(compile(prompt, study).metrics.stroke, [3, 4, 5]);
  prompt.researchStyle.dimensions["Overall style"][0].score = 0;
  const noInk = compile(prompt, study);
  assert.equal(noInk.metrics.stroke, undefined);
  assert.match(noInk.brief.rendering.join(" "), /Do not add a drawn outline/);
});
test("detect overly wide units and thin contours without rejecting a close match", () => {
  const target = { aspect: [0.79, 0.89, 1.04], stroke: [3, 3.5, 4.3] };
  const bad = assess({ aspect: 1.62, stroke: 2.1 }, target);
  assert.equal(bad.pass, false);
  assert.match(bad.correction, /Tuck/);
  assert.match(bad.correction, /Thicken/);
  assert.equal(assess({ aspect: 0.95, stroke: 3.6 }, target).pass, true);
});
test("body review requires explicit confirmation and retries without reusing artwork", async () => {
  const {render}=require("./slider-review");
  for (const bodyPass of [false, undefined]) {
    let attempts=0;
    const prompt={bodySettings:{torso:"barrel"},construction:"Rounded torso",visualTargets:[{trait:"outline",target:50}]};
    const run=async (message,files,review)=>{
      if(review)return JSON.stringify({scores:{outline:50},subjectsPass:true,bodyPass:attempts===2?true:bodyPass});
      assert.deepEqual(files,[]);
      if(++attempts===2)assert.match(message,/"anatomy":"Rounded torso"/);
      return attempts+".png";
    };
    const result=await render(run,prompt,[],()=>{},()=>{});
    assert.equal(result.image,"2.png");
    assert.equal(result.warning,undefined);
  }
});
