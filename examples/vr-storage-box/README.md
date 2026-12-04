# VR storage-box example

This directory documents the input and output layout for a robot-free XRZero-G0 VR demonstration of the task “Put the tabletop items into the storage box.” The [converted LeRobot sample](../../data/vr-storage-box/) is bundled with the repository. For your own conversion, supply the source capture and retargeting inputs in the layout below.

| Directory | Contents |
| --- | --- |
| `raw/` | Three original MP4 files with SHA-256 checksums, original pose samples, and the camera-to-pose timeline. The capture export uses relative nanosecond timestamps and descriptive signal names. |
| [`data/vr-storage-box/`](../../data/vr-storage-box/) | Bundled LeRobotDataset v3.0 episode at 30 Hz. Includes aligned video, capture states and offline simulation features. |
| `retarget/` | EX001 inverse-kinematics outputs for the original capture ticks, used when regenerating the LeRobot example. |

The capture has 706 frames. The three original clips share the same frame indices, and the head-camera timestamp file matches the pose timestamps exactly. The originals are encoded at 20 fps, so playing those files at their encoded rate takes longer than the capture. The conversion selects camera frames on the original capture timeline and encodes 712 aligned frames at 30 Hz. The source quality review flagged the recording boundaries. This episode is intended as a playback example.

The LeRobot Parquet data uses the following project-specific features:

- `observation.state` contains seven values per hand in left-to-right order. These are XYZ position, roll/pitch/yaw, and the recorded gripper signal. Wrist poses are relative to the first pose.
- `observation.xrzero.hands_world` and `observation.xrzero.head_world` preserve the capture-frame trajectories. Positions use meters and rotations use radians.
- `observation.images.head`, `observation.images.left_wrist`, and `observation.images.right_wrist` are synchronized camera video features.
- `simulation.{raw,adapt}.{joints,targets,ik}` stores offline retargeting. The viewer uses these model-derived values to animate the robot.

Run the commands in the [repository README](../../README.md#episode-replay) to start playback or regenerate the dataset.
