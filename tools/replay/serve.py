"""Serve the English replay viewer directly from LeRobot v3 shards."""
import argparse
import json
import mimetypes
import re
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

import pyarrow.parquet as pq


ROOT = Path(__file__).resolve().parent
DEFAULT_DATASET = ROOT.parents[1] / "data" / "vr-storage-box"


def episode_view(dataset, index):
    info = json.loads((dataset / "meta/info.json").read_text())
    if info["codebase_version"] != "v3.0":
        raise ValueError("Expected a LeRobot v3.0 dataset")
    episode = None
    for shard in sorted((dataset / "meta/episodes").glob("chunk-*/*.parquet")):
        matches = pq.read_table(shard, filters=[("episode_index", "=", index)]).to_pylist()
        if matches:
            episode = matches[0]
            break
    if episode is None:
        raise ValueError(f"Episode {index} does not exist")
    data = dataset / info["data_path"].format(chunk_index=episode["data/chunk_index"],
                                             file_index=episode["data/file_index"])
    table = pq.read_table(data, filters=[("episode_index", "=", index)]).sort_by("frame_index")
    view = {"title": episode["tasks"][0], "fps": info["fps"], "index": index}
    rows = table.to_pydict()
    if len(rows["timestamp"]) != episode["length"]:
        raise ValueError("Episode metadata and data rows disagree")
    view["times"] = rows["timestamp"]
    view["hands"] = {"relative": rows["observation.state"], "world": rows["observation.xrzero.hands_world"]}
    view["modes"] = {}
    for mode in ("raw", "adapt"):
        name = f"simulation.{mode}.joints"
        view["modes"][mode] = {
            "joints": rows[name], "jointNames": info["features"][name]["names"],
            "targets": rows[f"simulation.{mode}.targets"], "ik": rows[f"simulation.{mode}.ik"],
        }
    videos = {}
    view["cameras"] = {}
    for key, feature in info["features"].items():
        if feature["dtype"] != "video" or not key.startswith("observation.images."):
            continue
        camera = key.rsplit(".", 1)[-1]
        prefix = f"videos/{key}"
        videos[camera] = dataset / info["video_path"].format(
            video_key=key, chunk_index=episode[f"{prefix}/chunk_index"],
            file_index=episode[f"{prefix}/file_index"],
        )
        view["cameras"][camera] = {"start": episode[f"{prefix}/from_timestamp"],
                                   "end": episode[f"{prefix}/to_timestamp"]}
    if not videos or any(not path.is_file() for path in videos.values()):
        raise FileNotFoundError("Episode video shards are missing")
    return view, videos


class Handler(BaseHTTPRequestHandler):
    def __init__(self, *args, view, videos, model, **kwargs):
        self.view = view
        self.videos = videos
        self.model = model
        super().__init__(*args, **kwargs)

    def do_GET(self):
        self.serve_body(True)

    def do_HEAD(self):
        self.serve_body(False)

    def file_path(self, request):
        root_files = {"/": "index.html", "/app.js": "app.js", "/style.css": "style.css"}
        if request in root_files:
            return ROOT / root_files[request]
        if request.startswith("/video/"):
            return self.videos.get(request.removeprefix("/video/"))
        if request.startswith("/model/") and self.model:
            root = self.model.parent
            rel = request.removeprefix("/model/")
            if rel == "robot.urdf":
                return self.model
        elif request.startswith("/vendor/"):
            root = ROOT / "node_modules"
            rel = request.removeprefix("/vendor/")
            if rel.split("/")[0] not in {"three", "urdf-loader"}:
                return None
        else:
            return None
        path = (root / rel).resolve()
        return path if path.is_relative_to(root.resolve()) else None

    def serve_body(self, send_body):
        request = unquote(urlsplit(self.path).path)
        if request == "/api/episode":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(self.view)))
            self.end_headers()
            if send_body:
                self.wfile.write(self.view)
            return

        path = self.file_path(request)
        if not path or not path.is_file():
            self.send_error(404)
            return
        size = path.stat().st_size
        start, end = 0, size - 1
        requested = self.headers.get("Range")
        status = 200
        if requested:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", requested)
            if match and any(match.groups()) and size:
                first, last = match.groups()
                if first:
                    start, end = int(first), min(int(last), end) if last else end
                else:
                    start = max(0, size - int(last))
                status = 206
            if status != 206 or start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
        count = end - start + 1
        self.send_response(status)
        content_type = {".js": "text/javascript", ".urdf": "application/xml", ".stl": "model/stl"}
        self.send_header("Content-Type", content_type.get(path.suffix.lower(), mimetypes.guess_type(path)[0] or "application/octet-stream"))
        self.send_header("Content-Length", str(count))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if send_body:
            try:
                with path.open("rb") as stream:
                    stream.seek(start)
                    while count:
                        chunk = stream.read(min(count, 64 * 1024))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        count -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET, help="LeRobot v3 dataset (defaults to the bundled sample)")
    parser.add_argument("--episode", type=int, default=0)
    parser.add_argument("--model", type=Path, help="Optional EX001 URDF with its relative visual meshes")
    parser.add_argument("--port", type=int, default=8871)
    args = parser.parse_args()
    if not (ROOT / "node_modules/three/build/three.module.js").is_file():
        parser.error("Install viewer dependencies with npm ci --prefix tools/replay")
    view, videos = episode_view(args.dataset.resolve(), args.episode)
    model = args.model.resolve(strict=True) if args.model else None
    view["model"] = "/model/robot.urdf" if model else None
    handler = partial(Handler, view=json.dumps(view, allow_nan=False).encode(), videos=videos, model=model)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"LeRobot replay on http://127.0.0.1:{args.port}/", flush=True)
        server.serve_forever()
