import hashlib
import http.client
import os
import queue
import select
import ssl
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import NamedTuple


BLOCK_BYTES = 256 * 1024


class UploadError(Exception):
    pass


class RetriableStatus(Exception):
    pass


class Receipt(NamedTuple):
    number: int
    size: int
    md5: str
    etag: str
    reused: bool
    retries: int


class Upload:
    def __init__(self, urls, host, part_bytes, parallel, retries, low_speed, seconds, new_seconds):
        self.urls = urls
        self.host = host
        self.part_bytes = part_bytes
        self.parallel = parallel
        self.retries = retries
        self.low_speed = low_speed
        self.seconds = seconds
        self.new_seconds = new_seconds
        self.tls = ssl.create_default_context()
        self.idle = queue.LifoQueue()
        self.stopped = threading.Event()
        self.reader = threading.Lock()
        self.sha256 = hashlib.sha256()
        self.number = 0

    def read_part(self, file):
        file.seek(0)
        file.truncate()
        md5 = hashlib.md5(usedforsecurity=False)
        while file.tell() < self.part_bytes and not self.stopped.is_set():
            block = sys.stdin.buffer.read(min(BLOCK_BYTES, self.part_bytes - file.tell()))
            if not block:
                break
            file.write(block)
            self.sha256.update(block)
            md5.update(block)
        size = file.tell()
        if not size or self.stopped.is_set():
            return None
        self.number += 1
        url = self.urls.readline().strip()
        origin = "https://" + self.host
        if not url.startswith(origin + "/"):
            raise UploadError(f"No valid upload URL for part {self.number}.")
        return self.number, url[len(origin):], size, md5.hexdigest()

    def body(self, file, seconds):
        file.seek(0)
        started = time.monotonic()
        sent = 0
        while block := file.read(BLOCK_BYTES):
            if self.stopped.is_set():
                raise InterruptedError()
            yield block
            sent += len(block)
            now = time.monotonic()
            if sent >= self.low_speed * (now - started):
                sent = 0
                started = now
            elif now - started >= seconds:
                raise TimeoutError()

    def connection(self):
        while True:
            try:
                connection = self.idle.get_nowait()
            except queue.Empty:
                return http.client.HTTPSConnection(self.host, timeout=self.seconds, context=self.tls)
            if connection.sock is not None and not select.select([connection.sock], [], [], 0)[0]:
                return connection
            connection.close()

    def put(self, file, part, attempt):
        number, path, size, md5 = part
        connection = self.connection()
        reused = connection.sock is not None
        seconds = self.seconds if reused or attempt else self.new_seconds
        try:
            if not reused:
                connection.connect()
            connection.sock.settimeout(seconds)
            connection.request("PUT", path, self.body(file, seconds), {"Content-Length": str(size)})
            connection.sock.settimeout(self.seconds)
            with connection.getresponse() as response:
                status = response.status
                if status in (408, 429) or 500 <= status < 600:
                    raise RetriableStatus(f"HTTP {status}")
                if status != 200:
                    raise UploadError(f"B2 refused part {number} with HTTP {status}.")
                etag = response.getheader("ETag", "").strip('"')
                if etag != md5:
                    raise UploadError(f"The checksum of B2 part {number} does not match.")
                if response.read(1):
                    raise UploadError(f"B2 sent an unexpected body for part {number}.")
        except BaseException:
            connection.close()
            raise
        if connection.sock is not None:
            self.idle.put(connection)
        return etag, reused

    def send(self, file, part):
        number, _, size, md5 = part
        for attempt in range(self.retries + 1):
            try:
                etag, reused = self.put(file, part, attempt)
                return Receipt(number, size, md5, etag, reused, attempt)
            except ssl.SSLCertVerificationError:
                raise UploadError("B2 certificate verification failed.") from None
            except (OSError, http.client.HTTPException, RetriableStatus) as error:
                if self.stopped.is_set():
                    return None
                reason = str(error) if isinstance(error, RetriableStatus) else type(error).__name__
                if attempt == self.retries:
                    raise UploadError(f"B2 part {number} failed after {attempt + 1} attempts ({reason}).") from None
                print(f"Retry B2 part {number} ({reason}).", file=sys.stderr, flush=True)
                if self.stopped.wait(2):
                    return None

    def worker(self):
        sent = []
        try:
            with tempfile.TemporaryFile(dir=os.path.dirname(self.urls.name)) as file:
                while not self.stopped.is_set():
                    with self.reader:
                        part = self.read_part(file)
                    if not part:
                        break
                    result = self.send(file, part)
                    if result:
                        sent.append(result)
        except BaseException:
            self.stopped.set()
            raise
        return sent

    def run(self):
        try:
            with ThreadPoolExecutor(max_workers=self.parallel) as workers:
                jobs = [workers.submit(self.worker) for _ in range(self.parallel)]
                parts = sorted(part for job in jobs for part in job.result())
        finally:
            while not self.idle.empty():
                self.idle.get_nowait().close()
        if not parts or len(parts) != self.number:
            raise UploadError("The archive upload is incomplete.")
        for part in parts:
            print(f"part {part.number} {part.size} {part.md5} {part.etag}")
        print(f"sha256 {self.sha256.hexdigest()}")
        reuse = sum(part.reused for part in parts)
        retries = sum(part.retries for part in parts)
        print(f"B2 accepted {len(parts)} parts. {reuse} reused a connection. The upload needed {retries} retries.", file=sys.stderr)


if __name__ == "__main__":
    try:
        with open(sys.argv[1], encoding="ascii") as urls:
            Upload(urls, sys.argv[2], *map(int, sys.argv[3:])).run()
    except UploadError as error:
        sys.exit(str(error))
    except Exception:
        sys.exit("The archive upload failed.")
