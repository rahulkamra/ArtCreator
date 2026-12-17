let generationRows = [],
  generationSelected = "",
  historyFilter = "",
  historyLimit = 40,
  historyStatus = "Activity";
const historyButton = () =>
  btn("Generation history", "openGenerations()", "history", "dest-7");
async function openGenerations(dir) {
  page = 7;
  generationSelected=dir||"";
  if(dir){historyFilter="";historyStatus="Activity"}
  window.scrollTo(0, 0);
  drawGenerations();
  try {
    const rows = JSON.parse(await post("generation-history", "{}"));
    if (page !== 7) return;
    generationRows = rows;
    if (dir) {
      generationSelected = dir;
      historyFilter = "";
      historyStatus = "Activity";
      historyLimit = Math.max(
        40,
        rows
          .filter((r) => r.status !== "Request only")
          .findIndex((r) => r.dir === dir) + 1,
      );
    }
    drawGenerations();
    if (dir) $("#historyList .selected")?.scrollIntoView({ block: "nearest" });
  } catch (e) {
    toast(e.message);
  }
}
function drawGenerations() {
  workspaceMain().innerHTML =
    "<header>Local workspace · All projects</header><div class=row><h1>Generation history</h1>" +
    btn("Refresh", "openGenerations()", "refresh-cw", "push") +
    '</div><div class=historyLayout><section><input type=search aria-label="Search generations" placeholder="Search project, subject or video prompt" value="' +
    esc(historyFilter) +
    '" oninput="historyFilter=this.value;historyLimit=40;filterHistory()"><select aria-label="Generation status" onchange="historyStatus=this.value;historyLimit=40;filterHistory()">' +
    [
      "Activity",
      "Higgsfield video",
      "Draft",
      "all",
      "Complete",
      "Running",
      "Incomplete",
      "Failed",
      "Request only",
    ]
      .map(
        (x) =>
          '<option value="' +
          x +
          '" ' +
          (x === historyStatus ? "selected" : "") +
          ">" +
          (x === "all"
            ? "All requests"
            : x === "Activity"
              ? "Generation activity"
              : x) +
          "</option>",
      )
      .join("") +
    "</select><div id=historyList></div></section><div id=historyDetail></div></div>";
  filterHistory();
}
function historyDate(t) {
  return new Date(t).toLocaleString();
}
function filterHistory() {
  const rows = generationRows.filter(
    (r) =>
      (historyStatus === "all" || (historyStatus==="Higgsfield video" && r.video) ||
        historyStatus === r.status ||
        (historyStatus === "Activity" && r.status !== "Request only")) &&
      (r.source + " " + r.title + " " + r.dir + " " + (r.search||""))
        .toLowerCase()
        .includes(historyFilter.trim().toLowerCase()),
  );
  if (!rows.slice(0, historyLimit).some((x) => x.dir === generationSelected))
    generationSelected = rows[0]?.dir;
  $("#historyList").innerHTML =
    "<p>" +
    rows.length +
    " requests · Newest first</p>" +
    rows
      .slice(0, historyLimit)
      .map(
        (r) =>
          '<button class="historyItem ' +
          (generationSelected === r.dir ? "selected" : "") +
          '" data-dir="' +
          r.dir +
          '" onclick="selectGeneration(this.dataset.dir,true)">' +
          (r.image
            ? '<img loading="lazy" src="' + esc(r.image) + '" alt="">'
            : icon("file-text")) +
          "<span><small>" +
          esc(r.source) +
          "</small><b>" +
          esc(r.title) +
          '</b><small class="' +
          (r.status === "Failed" ? "historyIssue" : "") +
          '">' +
          esc(r.status) +
          (r.attempts
            ? " · " + r.attempts + (r.attempts === 1 ? " attempt" : " attempts")
            : "") +
          "</small><small>" +
          esc(historyDate(r.time)) +
          "</small></span></button>",
      )
      .join("") +
    (rows.length > historyLimit
      ? btn("Show more", "historyLimit+=40;filterHistory()", "plus", "wide")
      : "");
  if (generationSelected) selectGeneration(generationSelected);
  else
    $("#historyDetail").innerHTML = "<section>No matching requests.</section>";
}
function historyJSON(text, label) {
  let value = text;
  if (typeof text === "string") {
    try {
      value = JSON.parse(text);
    } catch {}
  }
  return (
    "<details><summary>" +
    esc(label) +
    "</summary><pre>" +
    esc(typeof value === "string" ? value : JSON.stringify(value, null, 2)) +
    "</pre></details>"
  );
}
function historyImages(files, roles = []) {
  if (!files?.length) return "<small>No reference images</small>";
  return (
    "<div class=historyRefs>" +
    files
      .map(
        (file, i) =>
          '<a target="_blank" rel="noopener" href="' +
          esc(file) +
          '"><img loading="lazy" src="' +
          esc(file) +
          '" alt="Reference ' +
          (i + 1) +
          '"><small>' +
          (i + 1) +
          " · " +
          esc(roles[i] || "Reference") +
          "</small></a>",
      )
      .join("") +
    "</div>"
  );
}
function historyOutput(file) {
  return (
    '<a href="' +
    esc(file) +
    '" target="_blank" rel="noopener"><img class=historyOutput src="' +
    esc(file) +
    '" alt="Generated output"></a>'
  );
}
function historyStep(e) {
  let title =
    e.label ||
    {
      selected: "Selected output",
      plan: "Saved direction",
      failed: "Generation failed",
      warning: "Review unavailable",
      error: "Call failed",
    }[e.type] ||
    e.role ||
    "Model";
  let body = "";
  if (e.type === "input") {
    const split = e.input.lastIndexOf("\n");
    let data;
    try {
      data = JSON.parse(e.input.slice(split + 1));
    } catch {}
    const roles =
      data?.referenceRoles ||
      data?.imageRoles ||
      data?.references?.map?.((r) => r.role);
    if (data?.feedback) body += "<p>" + esc(data.feedback) + "</p>";
    if (data?.correction)
      body += "<p><b>Correction sent</b> " + esc(data.correction) + "</p>";
    body +=
      "<details><summary>Sent prompt and images (" +
      e.images.length +
      ")</summary>" +
      historyImages(e.images, roles) +
      (data ? historyJSON(data, "JSON sent") : "") +
      historyJSON(e.input, "Full text sent to Codex") +
      "</details>";
  }

  if (e.response) {
    let review;
    try {
      review = JSON.parse(
        e.response.slice(
          e.response.indexOf("{"),
          e.response.lastIndexOf("}") + 1,
        ),
      );
    } catch {}
    if (review?.pass !== undefined)
      body +=
        "<b>" +
        (review.method === "Local silhouette measurements only"
          ? review.pass
            ? "Within measurement tolerance"
            : "Outside measurement tolerance"
          : review.pass
            ? "Passed review"
            : "Review flagged issues") +
        "</b>";
    if (review?.method === "Local silhouette measurements only")
      body +=
        "<p>Compared with " +
        esc(review.sampleSize) +
        " roster images. Ranges show the middle half of the sample.</p>";
    if (
      Number.isInteger(review?.best) &&
      !review.method &&
      e.role?.includes("generated candidates only")
    )
      body += "<p>Reviewer selection · Attempt " + review.best + "</p>";
    for (const reason of [
      review?.family,
      review?.construction,
      review?.finish,
      review?.evidence,
      review?.reason,

      ...(Array.isArray(review?.items)
        ? review.items.map((i) => i.reason)
        : []),
    ])
      if (reason) body += "<p>" + esc(reason) + "</p>";
    if (review?.correction) {
      body +=
        "<p><b>Suggested correction</b> " + esc(review.correction) + "</p>";
      if (e.retryNote) body += "<small>" + esc(e.retryNote) + "</small>";
    }
    body += historyJSON(e.response, "Full response");
  }
  if (e.image) body += historyOutput(e.image);
  if (e.result) body += "<p>" + esc(e.result) + "</p>";
  if (e.warning || e.error)
    body += "<p role=alert>" + esc(e.warning || e.error) + "</p>";
  return (
    "<section><small>" +
    esc(e.time ? historyDate(e.time) : "Saved record") +
    "</small><h3>" +
    esc(title) +
    "</h3>" +
    body +
    "</section>"
  );
}
function generationTimeline(events, r, historic) {
  if(r.video)return videoTimeline(events);
  if(events.some(e=>e.type==="animation"))return events.filter(e=>e.type==="animation").map(e=>
    '<section><small>'+esc(historyDate(e.time))+'</small><h3>'+esc(e.role)+' · '+esc(e.status)+'</h3>'+
    (e.error?'<p>'+esc(e.error)+' Open the character in Animator to retry.</p>':"")+
    (e.result?historyJSON(e.result,"View "+e.role+" output"):"")+'</section>').join("");
  const images = [];
  let attempt = 0;
  const steps = events
    .map((event, index) => {
      const e = { ...event };
      if (e.role === "Image generation") {
        if (e.type === "input" || !e.call) attempt++;
        if (e.image) images.push({ image: e.image, attempt });
        e.label =
          "Attempt " +
          attempt +
          " · " +
          (e.type === "input"
            ? "Image request"
            : e.image
              ? "Generated image"
              : "Generation error");
      } else if (e.type === "selected") {
        const choice = images.findLast((x) => x.image === e.image);
        e.label =
          "Complete · " +
          (choice ? "Attempt " + choice.attempt + " saved" : "Image saved");
        e.result =
          r.review === "Issues recorded"
            ? "Saved with the feedback above. No retry is running."
            : r.review === "Passed"
              ? events.some((x) =>
                  x.role?.includes("generated candidates only"),
                )
                ? "The selected image passed the visual review against the written brief."
                : events.some((x) => x.role?.includes("local measurements"))
                  ? "Silhouette measurements passed. Judge artistic fit visually."
                  : "Final review passed."
              : "No review verdict was recorded.";
        if (!e.warning && r.issue && !images.length) e.warning = r.issue;
      } else if (
        /checking the character|visual review|style requirements review/i.test(
          e.role,
        )
      ) {
        e.label =
          (e.type === "input"
            ? "Sent to reviewer"
            : e.type === "error"
              ? "Review failed"
              : e.role.includes("local measurements")
                ? "Local silhouette check"
                : "Reviewer feedback") +
          " · Attempt " +
          attempt;
        const next = events
          .slice(index + 1)
          .find((x) => x.type === "selected" || x.role === "Image generation");
        if (next?.role !== "Image generation")
          e.retryNote = "No further attempt recorded.";
        else if (historic)
          e.retryNote = "The exact retry instructions were not saved.";
      }
      if (e.type === "failed" && !r.image)
        e.error += " No generated image was saved.";
      if (e.type === "failed" && e.role) e.label = "Failed · " + e.role;
      if (e.type === "error" && events[index + 1]?.error === e.error) return "";
      return historyStep(e);
    })
    .join("");
  return (
    steps +
    (r.status === "Incomplete"
      ? historyStep({ label: "Incomplete", error: r.issue })
      : "")
  );
}
async function selectGeneration(dir, scroll = false) {
  generationSelected = dir;

  for (const el of document.querySelectorAll(".historyItem"))
    el.classList.toggle("selected", el.dataset.dir === dir);
  const dest = $("#historyDetail");
  dest.innerHTML = "<section>Loading timeline…</section>";
  try {
    const {
      summary: r,
      prompt,
      events,
      historic,
    } = JSON.parse(await post("generation-history", JSON.stringify({ dir })));
    if (page !== 7 || dir !== generationSelected) return;
    const refs = prompt.references || [];

    dest.innerHTML =
      "<section><small>" +
      esc(r.source) +
      " · " +
      esc(historyDate(r.time)) +
      "</small><h2>" +
      esc(prompt.subjects || prompt.subject || r.title) +
      "</h2><b>Generation · " +
      esc(r.status) +
      "</b>" +
      "<p>Timeline · Oldest first ↓</p><h3>Original request</h3>" +
      (historic
        ? "<small>Only saved details are available for this request.</small>"
        : "") +
      (r.video?'<p style="white-space:pre-wrap">'+esc(prompt.params?.prompt||"")+'</p>':"")+
      historyJSON(prompt, r.status==="Draft"?"Local draft JSON":"Original request JSON") +
      historyImages(
        refs.map((x) => dir + "/" + x.file),
        refs.map((x) => x.role),
      ) +
      (r.video&&prompt.motionStudy?historyImages([dir+"/ref-2.png"],["Analysis only · "+prompt.motionStudy.clip]):"")+
      "</section><div class=historySteps>" +
      generationTimeline(events, r, historic) +
      "</div>" + (prompt.kind==="Character description test"&&r.image&&prompt.sourceFile?
      '<section><h2>Local comparison</h2>'+identityComparison(prompt.sourceFile,r.image,selectedOverlap(events,r.image),prompt.usePeers)+'</section>':"");
    if(r.video)videoActions(dir,prompt,events);
    if (scroll) dest.scrollIntoView({ block: "start" });
  } catch (e) {
    dest.textContent = e.message;
  }
}
