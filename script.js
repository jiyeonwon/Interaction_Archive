const archiveScreen = document.querySelector(".archive-screen");
const archiveHome = document.querySelector(".archive-home");
const projectButtons = [...document.querySelectorAll(".project-link")];
const projectFrame = document.querySelector(".project-frame");
const projectView = document.querySelector(".archive-stage");
const scatterBack = document.querySelector(".scatter-back");
const taraeView = document.querySelector(".tarae-view");
const taraeBack = document.querySelector(".tarae-back");
const taraeVideo = document.querySelector(".tarae-video");
const taraeVideoToggle = document.querySelector(".tarae-video-toggle");
const taraeVideoVolume = document.querySelector(".tarae-video-volume");
const taraeVideoCenterPlay = document.querySelector(".tarae-video-center-play");

const projects = {
  counterweight: {
    title: "Counterweight",
    src: "./counterweight.html"
  },
  "melting-ice": {
    title: "Meting Ice",
    src: "./melting-ice.html",
    category: "INTERACTIVE DESIGN",
    type: "PERSONAL PROJECT",
    year: "2026",
    summary: "서로 다른 터치 동작을 통해 얼음이 녹고 사라지는 과정을 탐구한 인터랙티브 웹.",
    description: "이 웹에서는 탭, 문지르기, 길게 누르기처럼 서로 다른 터치 방식으로 얼음을 녹일 수 있다. 한 번 탭하면 얼음이 녹기 시작하고, 표면을 반복해서 문지르면 손가락이 지나간 궤적을 따라 얼음이 녹으며 작은 입자들이 주변으로 흩어진다. 얼음의 중심을 길게 누르면 온도가 상승하고, 일정 온도에 도달한 뒤부터 천천히 녹아 사라진다."
  },
  scatter: {
    title: "SCATTER!",
    src: "./scatter/index.html?v=23#home"
  },
  tarae: {
    title: "TARAE",
    presentation: true
  }
};

let activeProjectId = null;
let scatterResizeObserver = null;
let scatterResizeFrame = 0;
let taraeTransitionTimer = 0;
let archiveScrollPosition = { left: 0, top: 0 };
let taraeVideoObserver = null;
let taraeVideoPlaybackTimer = 0;
let taraeVideoWantsPlayback = false;

function usesTabletScatterLayout() {
  return activeProjectId === "scatter" && navigator.maxTouchPoints > 0 &&
    window.matchMedia("(min-width: 701px) and (max-width: 1366px)").matches;
}

function syncScatterFrameHeight() {
  cancelAnimationFrame(scatterResizeFrame);
  scatterResizeFrame = requestAnimationFrame(() => {
    if (!usesTabletScatterLayout()) {
      projectFrame.style.removeProperty("height");
      return;
    }
    const doc = projectFrame.contentDocument;
    if (!doc) return;
    const appBottom = doc.querySelector("#app")?.getBoundingClientRect().bottom || 0;
    const height = Math.max(window.innerHeight, Math.ceil(appBottom));
    projectFrame.style.height = `${height}px`;
  });
}

function observeScatterHeight() {
  scatterResizeObserver?.disconnect();
  scatterResizeObserver = null;
  if (!usesTabletScatterLayout()) return;
  const doc = projectFrame.contentDocument;
  if (!doc) return;
  scatterResizeObserver = new ResizeObserver(syncScatterFrameHeight);
  scatterResizeObserver.observe(doc.documentElement);
  if (doc.body) scatterResizeObserver.observe(doc.body);
  syncScatterFrameHeight();
}

function resetEmbeddedProject() {
  projectFrame.hidden = true;
  projectFrame.removeAttribute("src");
  projectFrame.title = "Interactive project";
  projectView.setAttribute("aria-label", "Interactive project");
  archiveScreen.classList.remove("has-active-project");
  archiveScreen.classList.remove("has-scatter-project");
  document.body.classList.remove("project-open");
  scatterResizeObserver?.disconnect();
  scatterResizeObserver = null;
  projectFrame.style.removeProperty("height");
}

function getTaraeVideoBufferedAhead() {
  if (!taraeVideo) return 0;
  const currentTime = taraeVideo.currentTime;
  for (let index = 0; index < taraeVideo.buffered.length; index += 1) {
    if (currentTime >= taraeVideo.buffered.start(index) - .05 &&
        currentTime <= taraeVideo.buffered.end(index) + .05) {
      return Math.max(0, taraeVideo.buffered.end(index) - currentTime);
    }
  }
  return 0;
}

function playTaraeVideoWhenBuffered() {
  window.clearTimeout(taraeVideoPlaybackTimer);
  if (!taraeVideo || !taraeVideoWantsPlayback || activeProjectId !== "tarae") return;

  const bufferedAhead = getTaraeVideoBufferedAhead();
  const remainingTime = Number.isFinite(taraeVideo.duration)
    ? Math.max(0, taraeVideo.duration - taraeVideo.currentTime)
    : Infinity;
  const hasStableBuffer = taraeVideo.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA &&
    (taraeVideo.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA ||
      bufferedAhead >= Math.min(8, remainingTime));

  if (hasStableBuffer) {
    const playAttempt = taraeVideo.play();
    playAttempt?.catch(() => {});
    return;
  }

  taraeVideoPlaybackTimer = window.setTimeout(playTaraeVideoWhenBuffered, 120);
}

function observeTaraeVideo() {
  if (!taraeVideo || taraeVideoObserver) return;

  taraeVideoObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && activeProjectId === "tarae") {
      taraeVideoWantsPlayback = true;
      playTaraeVideoWhenBuffered();
      return;
    }

    taraeVideoWantsPlayback = false;
    window.clearTimeout(taraeVideoPlaybackTimer);
    taraeVideo.pause();
  }, {
    root: taraeView,
    threshold: .1
  });

  taraeVideoObserver.observe(taraeVideo);
}

function syncTaraeVideoControls() {
  if (!taraeVideo || !taraeVideoToggle) return;
  const isPaused = taraeVideo.paused;
  taraeVideoToggle.textContent = isPaused ? "Play" : "Pause";
  taraeVideoToggle.setAttribute("aria-label", isPaused ? "영상 재생" : "영상 일시 정지");
  taraeVideoCenterPlay?.classList.toggle("is-hidden", !isPaused);
  taraeVideoCenterPlay?.setAttribute("aria-hidden", String(!isPaused));
}

function toggleTaraeVideoPlayback() {
  if (!taraeVideo) return;
  if (taraeVideo.paused) {
    const playAttempt = taraeVideo.play();
    playAttempt?.catch(() => {});
    return;
  }
  taraeVideo.pause();
}

function openTaraePresentation(projectButton, { updateHash = true } = {}) {
  clearTimeout(taraeTransitionTimer);
  if (activeProjectId !== "tarae") {
    archiveScrollPosition = { left: window.scrollX, top: window.scrollY };
  }
  resetEmbeddedProject();
  projectButtons.forEach((button) => {
    const isActive = button === projectButton;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-expanded", String(isActive));
  });
  activeProjectId = "tarae";
  taraeView.hidden = false;
  taraeView.setAttribute("aria-hidden", "false");
  if (taraeVideo?.readyState === HTMLMediaElement.HAVE_NOTHING) {
    taraeVideo.load();
  }
  archiveScreen.setAttribute("aria-hidden", "true");
  document.body.classList.add("tarae-open");
  taraeView.scrollTo({ top: 0, left: 0, behavior: "auto" });
  requestAnimationFrame(() => {
    taraeView.classList.add("is-visible");
    taraeBack.focus({ preventScroll: true });
    observeTaraeVideo();
  });

  if (updateHash && window.location.hash !== "#tarae") {
    history.pushState(null, "", "#tarae");
  }
}

function closeTaraePresentation({ focusTarget, updateHash = true } = {}) {
  clearTimeout(taraeTransitionTimer);
  taraeVideoWantsPlayback = false;
  window.clearTimeout(taraeVideoPlaybackTimer);
  taraeVideo?.pause();
  taraeView.classList.remove("is-visible");
  taraeView.setAttribute("aria-hidden", "true");
  archiveScreen.setAttribute("aria-hidden", "false");
  document.body.classList.remove("tarae-open");
  projectButtons.forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-expanded", "false");
  });
  activeProjectId = null;

  if (updateHash && window.location.hash) {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }

  requestAnimationFrame(() => {
    window.scrollTo({ ...archiveScrollPosition, behavior: "auto" });
  });
  taraeTransitionTimer = window.setTimeout(() => {
    if (activeProjectId !== "tarae") taraeView.hidden = true;
    focusTarget?.focus();
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220);
}

function openProject(projectId, { updateHash = true } = {}) {
  const project = projects[projectId];
  const projectButton = projectButtons.find(
    (button) => button.dataset.project === projectId
  );

  if (!project || !projectButton) return;

  if (project.presentation) {
    openTaraePresentation(projectButton, { updateHash });
    return;
  }

  if (activeProjectId === "tarae") {
    closeTaraePresentation({ updateHash: false });
  }

  if (activeProjectId !== projectId) {
    projectFrame.removeAttribute("src");
    projectFrame.src = project.src;
  }

  projectFrame.hidden = false;
  projectFrame.title = `${project.title} interactive project`;
  projectView.setAttribute("aria-label", `${project.title} project`);
  projectButtons.forEach((button) => {
    const isActive = button === projectButton;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-expanded", String(isActive));
  });
  archiveScreen.classList.add("has-active-project");
  archiveScreen.classList.toggle("has-scatter-project", projectId === "scatter");
  document.body.classList.add("project-open");
  activeProjectId = projectId;
  if (projectId === "scatter") setTimeout(observeScatterHeight, 0);

  if (updateHash && window.location.hash !== `#${projectId}`) {
    history.pushState(null, "", `#${projectId}`);
  }
}

function closeProject({ focusTarget, updateHash = true } = {}) {
  if (activeProjectId === "tarae") {
    closeTaraePresentation({ focusTarget, updateHash });
    return;
  }
  resetEmbeddedProject();
  projectButtons.forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-expanded", "false");
  });
  activeProjectId = null;

  if (updateHash && window.location.hash) {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }

  window.scrollTo({ top: 0, behavior: "auto" });
  focusTarget?.focus();
}

projectButtons.forEach((button) => {
  button.addEventListener("click", () => openProject(button.dataset.project));
});

projectFrame.addEventListener("load", observeScatterHeight);
window.addEventListener("resize", syncScatterFrameHeight);
window.addEventListener("message", (event) => {
  if (event.origin === window.location.origin && event.data?.type === "scatter-layout") {
    syncScatterFrameHeight();
  }
});

archiveHome.addEventListener("click", () => closeProject({ focusTarget: archiveHome }));
scatterBack.addEventListener("click", () => closeProject({ focusTarget: projectButtons.find((button) => button.dataset.project === "scatter") }));
taraeBack.addEventListener("click", () => closeTaraePresentation({ focusTarget: projectButtons.find((button) => button.dataset.project === "tarae") }));
taraeVideo?.addEventListener("click", toggleTaraeVideoPlayback);
taraeVideoToggle?.addEventListener("click", toggleTaraeVideoPlayback);
taraeVideoCenterPlay?.addEventListener("click", toggleTaraeVideoPlayback);
taraeVideo?.addEventListener("play", syncTaraeVideoControls);
taraeVideo?.addEventListener("pause", syncTaraeVideoControls);
taraeVideoVolume?.addEventListener("input", () => {
  const volume = Number(taraeVideoVolume.value);
  taraeVideo.volume = volume;
  taraeVideo.muted = volume === 0;
});
syncTaraeVideoControls();

window.addEventListener("hashchange", () => {
  const projectId = window.location.hash.slice(1);

  if (projects[projectId]) {
    openProject(projectId, { updateHash: false });
  } else {
    closeProject({ updateHash: false });
  }
});

const initialProjectId = window.location.hash.slice(1);

if (projects[initialProjectId]) {
  openProject(initialProjectId, { updateHash: false });
}
