# 🚀 XRZero-G0: Pushing the Frontier of Dexterous Robotic Manipulation with Interfaces, Quality and Ratios
 

<p align="center">
  <a href="https://x2robot.com/x2go"><img src="https://img.shields.io/badge/Homepage-x2robot.com-brightgreen" height="28"></a>
  <a href="https://arxiv.org/abs/2604.13001"><img src="https://img.shields.io/badge/Paper-arXiv-red" height="28"></a>
  <a href="https://github.com/X-Square-Robot/XRZero-G0"><img src="https://img.shields.io/badge/Code-GitHub-black" height="28"></a>
  <a href="https://huggingface.co/datasets/x-square-robot/XRZero-G0-3K"><img src="https://img.shields.io/badge/Dataset-HuggingFace-blue" height="28"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" height="28"></a>
  <a href="#citation"><img src="https://img.shields.io/badge/Cite-BibTeX-57606a" alt="BibTeX citation" height="28"></a>
</p>

XRZero-G0 is a VR-based system for collecting robot-free manipulation demonstrations. It pairs an ergonomic capture interface with a workflow for reviewing demonstrations and studying how to mix human and robot data for policy training. In the reported experiments, a mixture of robot-free demonstrations and a small amount of robot data matched robot-only training at roughly one-twentieth of the data acquisition cost.

<div align="center">
  <img src="imgs/head.png" alt="XRZero-G0 Teaser" width="100%">
  <p><em>Figure 1: XRZero-G0 enables scalable robot-free data collection and cross-embodiment policy transfer.</em></p>
</div>

---

## News

- **2026-12-05** — Added the UMI Viewer, a LeRobot v3 converter, a bundled VR sample, and the [EX001 robot model](assets/robots/ex001/).
- **2026-06-15** — Released [XRZero-G0-3K](https://huggingface.co/datasets/x-square-robot/XRZero-G0-3K) on Hugging Face with **3,693 indexed robot-free demonstration episodes** across **20 tasks**.
- **2026-04-14** — The XRZero-G0 technical report was posted to [arXiv](https://arxiv.org/abs/2604.13001).

## ✨ Highlights
* 🕹️ **Ergonomic Decoupled Interface**
* 🛡️ **Closed-Loop Quality Verification**
* ⚖️ **Empirical Data-Mixing Laws**
* 🌍 **Zero-Shot Cross-Embodiment**

## 📦 The G0-Dataset
The figures below describe the broader G0-Dataset from the technical report. [XRZero-G0-3K](https://huggingface.co/datasets/x-square-robot/XRZero-G0-3K) is a publicly available subset.
* **Scale:** High-fidelity, multi-modal data.
* **Diversity:** **3,000 distinct manipulation tasks** following a pronounced long-tail distribution (from fundamental operations to fine-grained semantic tasks).
* **Throughput:** Operators achieved a peak collection speed of up to **93.2 episodes per hour**.

## Episode Replay

The UMI Viewer reads [LeRobotDataset v3.0](https://huggingface.co/docs/lerobot/lerobot-dataset-v3) Parquet tables, episode metadata, and MP4 shards. The viewer opens the bundled [VR storage-box sample](data/vr-storage-box/) by default. Use a dataset produced by the converter or one with the [same feature schema](examples/vr-storage-box/) to replay your own episode.

### Start the UMI Viewer

Install Python 3.10 or newer and Node.js 20 or newer. Run the following from the repository root.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r tools/replay/requirements.txt
npm ci --prefix tools/replay
python tools/replay/serve.py
```

Open [http://127.0.0.1:8871](http://127.0.0.1:8871/). The viewer starts with three synchronized cameras and two target trajectories. Press **Play** or drag the timeline. The six action plots show wrist position, orientation, and gripper signals for both hands. Select a point on a plot to pause and seek to that time. Choose **Workspace fit** to compare retargeting modes.

On a remote machine, forward the loopback port through SSH before opening the same URL locally.

```bash
ssh -N -L 8871:127.0.0.1:8871 <development-host>
```

### Load the EX001 robot model

To display the robot during replay, load [`ex001_robot.urdf`](assets/robots/ex001/ex001_robot.urdf). The [model directory](assets/robots/ex001/) contains all 77 referenced meshes.

```bash
python tools/replay/serve.py --model assets/robots/ex001/ex001_robot.urdf
```

The UMI Viewer applies the replay joint trajectories to the model. The model files are distributed under [Apache 2.0](assets/robots/ex001/LICENSE).

### Convert an XRZero-G0 recording

Place your source streams and offline retargeting inputs in the [sample layout](examples/vr-storage-box/), then run the conversion against that directory.

```bash
python tools/replay/convert.py examples/vr-storage-box --output /tmp/xrzero-g0-lerobot
python tools/replay/serve.py --dataset /tmp/xrzero-g0-lerobot
```

The converter resamples the original capture timeline to 30 Hz by default, aligns the camera frames, and writes a new dataset directory. The example provides offline kinematic playback. Controller and contact dynamics are separate development milestones.

## Citation

If you use XRZero-G0 in your research, cite the [technical report](https://arxiv.org/abs/2604.13001).

```bibtex
@misc{wang2026xrzerog0pushingfrontierdexterous,
  title = {{XRZero-G0}: Pushing the Frontier of Dexterous Robotic Manipulation with Interfaces, Quality and Ratios},
  author = {James Wang and Primo Pu and Zephyr Fung and Alex Wang and
            Sam Wang and Bender Deng and Kevin Wang and Zivid Liu and
            Chris Pan and Panda Yang and Andy Zhai and Lucy Liang and
            Shalfun Li and Johnny Sun and Jacky Xu and Will Tian and
            Kai Yan and Kohler Ye and Scott Li and Qian Wang and
            Roy Gan and Hao Wang},
  year = {2026},
  eprint = {2604.13001},
  archivePrefix = {arXiv},
  primaryClass = {cs.RO},
  url = {https://arxiv.org/abs/2604.13001}
}
```
