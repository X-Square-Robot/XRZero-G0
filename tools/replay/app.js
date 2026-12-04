import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import URDFLoader from "urdf-loader";

const element = (id) => document.getElementById(id);
const toThree = ([x, y, z]) => new THREE.Vector3(x, z, -y);
const colors = [0xf7b686, 0x89d9ef];

function makeScene() {
  const canvas = element("scene-canvas");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101719);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new THREE.PerspectiveCamera(40, 1, .05, 35);
  camera.position.set(2.3, 1.7, 2.05);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.target.set(.2, .75, 0);
  scene.add(new THREE.GridHelper(4, 20, 0x586a66, 0x253136));
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x536479, 2.2));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(1.8, 3, 2);
  scene.add(light);

  const dots = colors.map(color => {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(.024, 16, 12), new THREE.MeshBasicMaterial({ color }),
    );
    scene.add(dot);
    return dot;
  });
  const paths = colors.map(color => {
    const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color }));
    scene.add(line);
    return line;
  });

  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  });
  observer.observe(canvas);
  return {
    scene,
    dots,
    paths,
    draw() {
      controls.update();
      renderer.render(scene, camera);
    },
  };
}

async function loadModel(view, url) {
  if (!url) {
    element("model-status").textContent = "End-effector targets";
    return null;
  }
  try {
    const model = await new URDFLoader().loadAsync(url);
    model.rotation.x = -Math.PI / 2;
    view.scene.add(model);
    element("model-status").textContent = "EX001 robot model";
    return model;
  } catch (error) {
    element("model-status").textContent = "End-effector targets · Robot model unavailable";
    console.warn("Robot model could not load", error);
    return null;
  }
}

function closestFrame(times, time) {
  let lo = 0, hi = times.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - times[lo - 1] < times[lo] - time ? lo - 1 : lo;
}

const traceColors = ["#f0a579", "#8bddac", "#89d9ef"];
const traceSpecs = [
  { title: "Wrist position", unit: "m", offset: 0, channels: ["X", "Y", "Z"] },
  { title: "Wrist orientation", unit: "rad", offset: 3, channels: ["Roll", "Pitch", "Yaw"] },
  { title: "Gripper", unit: "signal", offset: 6, channels: ["Grip"] },
];
const traceInset = { left: 48, right: 12, top: 9, bottom: 23 };

function makeActionTraces(times, signals, duration, onSeek) {
  const ranges = traceSpecs.map(({ offset, channels }) => {
    let min = Infinity, max = -Infinity;
    for (const row of signals) {
      for (const hand of [0, 7]) {
        for (let i = 0; i < channels.length; i++) {
          const value = row[hand + offset + i];
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
    }
    const pad = Math.max((max - min) * .08, .002);
    return [min - pad, max + pad];
  });

  function addPlot(host, hand, side, spec, range) {
    const card = document.createElement("article");
    card.className = "trace-card";
    const title = document.createElement("h4");
    title.textContent = `${spec.title} · ${spec.unit}`;
    const legend = document.createElement("div");
    legend.className = "trace-legend";
    const offset = side * 7 + spec.offset;
    const outputs = spec.channels.map((channel, i) => {
      const item = document.createElement("span");
      item.style.setProperty("--trace-color", traceColors[i]);
      const value = document.createElement("span");
      value.className = "trace-value";
      item.append(channel, " ", value);
      legend.append(item);
      return value;
    });
    const graph = document.createElement("div");
    graph.className = "trace-graph";
    const canvas = document.createElement("canvas");
    canvas.className = "trace-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${hand} hand ${spec.title.toLowerCase()} over time`);
    canvas.title = "Select a time to pause and seek";
    const cursor = document.createElement("span");
    cursor.className = "trace-cursor";
    cursor.setAttribute("aria-hidden", "true");
    graph.append(canvas, cursor);
    card.append(title, legend, graph);
    host.append(card);

    const [low, high] = range;
    function redraw() {
      const { clientWidth: width, clientHeight: height } = canvas;
      const innerWidth = width - traceInset.left - traceInset.right;
      const innerHeight = height - traceInset.top - traceInset.bottom;
      if (innerWidth <= 0 || innerHeight <= 0) return;
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext("2d");
      ctx.scale(ratio, ratio);
      const x = fraction => traceInset.left + fraction * innerWidth;
      const y = fraction => traceInset.top + (1 - fraction) * innerHeight;
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillStyle = "#b4c1be";
      ctx.strokeStyle = "#35484a";
      ctx.textBaseline = "middle";
      for (const fraction of [0, .5, 1]) {
        const py = y(fraction);
        ctx.beginPath();
        ctx.moveTo(x(0), py);
        ctx.lineTo(x(1), py);
        ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText((low + fraction * (high - low)).toFixed(high - low < .1 ? 3 : 2), x(0) - 5, py);
      }
      ctx.textBaseline = "top";
      const ticks = innerWidth > 225 ? [0, .25, .5, .75, 1] : [0, .5, 1];
      for (const fraction of ticks) {
        const px = x(fraction);
        ctx.beginPath();
        ctx.moveTo(px, y(0));
        ctx.lineTo(px, y(1));
        ctx.stroke();
        ctx.textAlign = fraction === 0 ? "left" : fraction === 1 ? "right" : "center";
        const label = (fraction * duration).toFixed(fraction === 0 ? 0 : 1);
        ctx.fillText(fraction === 1 ? `${label} s` : label, px, y(0) + 5);
      }

      spec.channels.forEach((_, channel) => {
        ctx.strokeStyle = traceColors[channel];
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        signals.forEach((row, frame) => {
          const px = x(times[frame] / duration);
          const py = y((row[offset + channel] - low) / (high - low));
          if (frame === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      });
    }

    new ResizeObserver(redraw).observe(canvas);
    canvas.addEventListener("click", event => {
      const bounds = canvas.getBoundingClientRect();
      const width = bounds.width - traceInset.left - traceInset.right;
      if (width <= 0) return;
      const fraction = (event.clientX - bounds.left - traceInset.left) / width;
      onSeek(Math.max(0, Math.min(fraction, 1)) * duration);
    });
    return frame => outputs.forEach((output, channel) => {
      output.textContent = signals[frame][offset + channel].toFixed(3);
    });
  }

  const paintValues = ["left", "right"].flatMap((hand, side) => traceSpecs.map((spec, i) => {
    return addPlot(element(hand + "-traces"), hand, side, spec, ranges[i]);
  }));
  const root = element("action-traces-title").parentElement;
  return {
    setTime(time) { root.style.setProperty("--trace-progress", time / duration); },
    setFrame(frame) { paintValues.forEach(paint => paint(frame)); },
  };
}

async function main() {
  const response = await fetch("/api/episode");
  if (!response.ok) throw new Error("The LeRobot episode could not be loaded.");
  const episode = await response.json();
  const { times, cameras, modes, fps } = episode;
  const duration = times.at(-1) + 1 / fps;
  element("task").textContent = episode.title;
  element("summary").textContent = `LeRobot v3 · Episode ${episode.index} · ${times.length} frames at ${fps} Hz · ${duration.toFixed(2)} s`;
  const timeline = element("timeline");
  timeline.max = String(duration);
  const play = element("play");
  const streams = Object.entries(cameras).map(([camera, bounds]) => {
    const video = element(camera);
    video.src = `/video/${camera}`;
    return { video, ...bounds };
  });
  const head = streams.find(stream => stream.video.id === "head") ?? streams[0];
  let view;
  let model = null;
  try {
    view = makeScene();
    loadModel(view, episode.model).then(value => { model = value; activeFrame = -1; });
  } catch {
    element("model-status").textContent = "3D rendering requires WebGL.";
  }

  let mode = modes.raw;
  let frame = 0, position = 0, speed = 1, activeFrame = -1;
  let lastSync = 0;
  let starting = false;
  const traces = makeActionTraces(times, episode.hands.relative, duration, time => {
    pause();
    seek(time);
  });

  function showPaths() {
    view?.paths.forEach((line, hand) => {
      const offset = hand * 3;
      const points = mode.targets.map(v => toThree(v.slice(offset, offset + 3)));
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(points);
    });
  }

  function paint() {
    frame = closestFrame(times, position);
    if (activeFrame === frame) return;
    activeFrame = frame;
    traces.setFrame(frame);
    view?.dots.forEach((dot, hand) => {
      const offset = hand * 3;
      dot.position.copy(toThree(mode.targets[frame].slice(offset, offset + 3)));
    });
    if (model) {
      mode.jointNames.forEach((name, index) => model.setJointValue(name, mode.joints[frame][index]));
    }
    const [left, right, leftMm, rightMm, leftDeg, rightDeg] = mode.ik[frame];
    element("left-error").textContent = `${leftMm.toFixed(1)} mm · ${leftDeg.toFixed(1)}° · ${left ? "Within tolerance" : "Outside tolerance"}`;
    element("right-error").textContent = `${rightMm.toFixed(1)} mm · ${rightDeg.toFixed(1)}° · ${right ? "Within tolerance" : "Outside tolerance"}`;
  }

  function seek(seconds) {
    position = Math.max(0, Math.min(seconds, duration));
    for (const { video, start, end } of streams) {
      video.currentTime = Math.min(start + position, end);
    }
    timeline.value = String(position);
    traces.setTime(position);
    element("time").textContent = `${position.toFixed(2)} s`;
    paint();
  }

  function pause() {
    starting = false;
    streams.forEach(({video}) => video.pause());
    play.textContent = "Play";
  }

  async function start() {
    if (starting || !head.video.paused) return;
    if (position >= duration - .01) seek(0);
    starting = true;
    try {
      await head.video.play();
      if (!starting) return;
      for (const {video} of streams) {
        video.playbackRate = speed;
        if (video !== head.video) video.play().catch(() => {});
      }
      play.textContent = "Pause";
    } catch {
      pause();
    } finally {
      starting = false;
    }
  }

  play.onclick = () => head.video.paused && !starting ? start() : pause();
  element("restart").onclick = () => { seek(0); start(); };
  element("speed").onchange = event => {
    speed = Number(event.target.value);
    streams.forEach(({video}) => { video.playbackRate = speed; });
  };
  timeline.oninput = event => { pause(); seek(event.target.valueAsNumber); };
  element("mode").onchange = event => {
    mode = modes[event.target.value];
    activeFrame = -1;
    showPaths();
    paint();
  };
  head.video.addEventListener("ended", () => { pause(); seek(duration); });
  head.video.addEventListener("error", () => {
    pause();
    element("summary").textContent = "The head-camera video could not be loaded.";
  });

  play.disabled = element("restart").disabled = false;
  showPaths();
  seek(0);
  function update(now) {
    if (!head.video.paused) {
      position = Math.min(duration, head.video.currentTime - head.start);
      timeline.value = String(position);
      traces.setTime(position);
      element("time").textContent = `${position.toFixed(2)} s`;
      if (now - lastSync > 200) {
        for (const { video, start } of streams) {
          if (video !== head.video && Math.abs(video.currentTime - start - position) > .10) {
            video.currentTime = start + position;
          }
        }
        lastSync = now;
      }
      if (position >= duration - .005) pause();
    }
    paint();
    view?.draw();
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

main().catch(error => { element("summary").textContent = error.message; });
