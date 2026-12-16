import argparse
import fcntl
import hashlib
import os
import re
import secrets
import select
import signal
import socketserver
import subprocess
import threading
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, timeout=45).strip()


class Relay(socketserver.BaseRequestHandler):
    def handle(self):
        with subprocess.Popen(
            [
                "docker",
                "exec",
                "-i",
                self.server.container,
                "/usr/bin/socat",
                "STDIO",
                "TCP:127.0.0.1:8765",
            ],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            bufsize=0,
        ) as child:
            try:
                while True:
                    for stream in select.select([self.request, child.stdout], [], [])[
                        0
                    ]:
                        data = os.read(stream.fileno(), 65536)
                        if not data:
                            return
                        if stream is self.request:
                            while data:
                                data = data[os.write(child.stdin.fileno(), data) :]
                        else:
                            self.request.sendall(data)
            except OSError:
                return
            finally:
                child.stdin.close()
                try:
                    child.wait(2)
                except subprocess.TimeoutExpired:
                    child.kill()


class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True
    slots = threading.BoundedSemaphore(8)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


def prepare_channels(channels, controller):
    parent = os.open(channels.parent, os.O_DIRECTORY)
    try:
        fcntl.flock(parent, fcntl.LOCK_EX)
        if not channels.exists():
            channels.mkdir()
            os.chown(channels, 0, controller)
            channels.chmod(0o750)
    finally:
        os.close(parent)


def stop_container(cidfile):
    if not cidfile.exists():
        return
    container = cidfile.read_text().strip()
    if not re.fullmatch(r"[0-9a-f]{64}", container):
        raise RuntimeError("Cannot confirm the executor container ID")
    subprocess.run(
        ["docker", "stop", "-t", "3", container],
        timeout=15,
        check=True,
        stdout=subprocess.DEVNULL,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("agent")
    parser.add_argument("uid", type=int)
    parser.add_argument("image")
    parser.add_argument("runtime", type=Path)
    parser.add_argument("storage", type=Path)
    parser.add_argument("channels", type=Path)
    parser.add_argument("--controller", type=int, default=1000)
    args = parser.parse_args()
    os.umask(0o077)
    if not re.fullmatch(r"agent-[0-9a-f-]{36}", args.agent):
        parser.error("Invalid agent ID")
    if not re.fullmatch(r"(?:[a-z0-9./_-]+@)?sha256:[0-9a-f]{64}", args.image):
        parser.error("Specify a local image by digest")
    if min(args.controller, args.uid) < 1000 or args.controller == args.uid:
        parser.error("Use separate unprivileged user IDs")
    if (
        os.geteuid()
        or os.environ.get("DOCKER_HOST")
        or os.environ.get("DOCKER_CONTEXT")
    ):
        parser.error("Use the local rootful Docker daemon")
    os.environ["DOCKER_HOST"] = "unix:///var/run/docker.sock"
    if "name=apparmor" not in docker("info", "-f", "{{json .SecurityOptions}}"):
        parser.error("AppArmor is required")
    storage = args.storage.resolve() / args.agent
    channels = args.channels.resolve()
    runtime = args.runtime.resolve(strict=True)
    if not (runtime / "bin/codex-exec-server").is_file():
        parser.error("Missing executor runtime")
    prepare_channels(channels, args.controller)
    if (
        channels.stat().st_gid != args.controller
        or channels.stat().st_mode & 0o777 != 0o750
    ):
        parser.error(
            "Use a dedicated channel directory owned by root and the controller group"
        )
    for path in [storage.parent, storage, channels]:
        path.mkdir(exist_ok=True)
        if path.is_symlink() or path.stat().st_uid or path.stat().st_mode & 0o022:
            parser.error("Use private administrator-owned directories")
    endpoint = channels / (args.agent + ".sock")
    credential = channels / (args.agent + ".token")
    if endpoint.exists() or credential.exists():
        parser.error("Channel in use")
    mounts = ["--mount", f"type=bind,src={runtime},dst=/runtime,readonly"]
    for name in ["work", "data"]:
        path = storage / name
        if not path.exists():
            path.mkdir()
            os.chown(path, args.uid, args.uid)
        if (
            path.is_symlink()
            or not path.is_dir()
            or path.stat().st_uid != args.uid
            or path.stat().st_mode & 0o077
        ):
            parser.error("Invalid executor storage")
        mounts.extend(["--mount", f"type=bind,src={path},dst=/{name}"])
    if any("," in str(path) for path in (runtime, storage)):
        parser.error("Docker mount paths cannot contain commas")
    token = secrets.token_hex(32)
    profile = Path(__file__).with_name("seccomp.json").resolve(strict=True)
    stopped = threading.Event()
    signal.signal(signal.SIGTERM, lambda *_: stopped.set())
    signal.signal(signal.SIGINT, lambda *_: stopped.set())
    with TemporaryDirectory(dir=storage) as directory, ExitStack() as cleanup:
        cidfile = Path(directory) / "container"
        cleanup.callback(stop_container, cidfile)
        container = docker(
            "run",
            "-d",
            "--cidfile",
            str(cidfile),
            "--rm",
            "--pull=never",
            "--name",
            "openbot-" + args.agent,
            "--user",
            f"{args.uid}:{args.uid}",
            "--network",
            "none",
            "--cap-drop",
            "ALL",
            "--read-only",
            "--pids-limit",
            "140",
            "--memory",
            "600m",
            "--shm-size",
            "1g",
            "--security-opt",
            f"seccomp={profile}",
            "--security-opt",
            "no-new-privileges:true",
            "--security-opt",
            "apparmor=docker-default",
            "--tmpfs",
            "/tmp:rw,nosuid,nodev,size=96m",
            "-e",
            "HOME=/data",
            "-e",
            "CODEX_HOME=/data/.codex",
            "-e",
            "PATH=/runtime/bin:/usr/local/bin:/usr/bin:/bin",
            "-w",
            "/work",
            *mounts,
            "--entrypoint",
            "/runtime/bin/codex-exec-server",
            args.image,
            "--listen",
            "ws://127.0.0.1:8765",
            "--ws-auth",
            "capability-token",
            "--ws-token-sha256",
            hashlib.sha256(token.encode()).hexdigest(),
        )
        if stopped.is_set():
            return
        waiter = cleanup.enter_context(
            subprocess.Popen(["docker", "wait", container], stdout=subprocess.DEVNULL)
        )
        cleanup.callback(waiter.kill)
        server = cleanup.enter_context(Server(str(endpoint), Relay))
        cleanup.callback(endpoint.unlink, missing_ok=True)
        server.container = container
        os.chown(endpoint, args.controller, args.controller)
        endpoint.chmod(0o600)
        with credential.open("x") as file:
            cleanup.callback(credential.unlink, missing_ok=True)
            file.write(token)
        os.chown(credential, args.controller, args.controller)
        server.timeout = 0.5
        print(container, flush=True)
        while not stopped.is_set():
            if waiter.poll() == 0:
                cidfile.unlink(missing_ok=True)
                raise RuntimeError("Executor stopped unexpectedly")
            if waiter.returncode is not None:
                raise RuntimeError("Docker lost the connection to the executor")
            server.handle_request()


if __name__ == "__main__":
    main()
