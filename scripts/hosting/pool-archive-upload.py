import hashlib
import http.client
import queue
import select
import ssl
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from io import BufferedReader
from typing import NamedTuple


BLOCK_BYTES = 256 * 1024


class UploadError(Exception):
    pass


class RetriableStatus(Exception):
    pass


class Part(NamedTuple):
    number: int
    path: str
    data: memoryview
    md5: str


class Receipt(NamedTuple):
    number: int
    size: int
    md5: str
    etag: str
    reused: bool
    retries: int


def worker_count(part_bytes, parallel):
    budget = 448 * 1024 * 1024
    if sys.platform == "linux":
        with open("/proc/meminfo", encoding="ascii") as info:
            available_kib = next(int(line.split()[1]) for line in info if line.startswith("MemAvailable:"))
        budget = min(budget, available_kib * 1024 // 4)
    count = min(parallel, budget // part_bytes)
    if count < 1:
        raise UploadError("There is not enough memory for an archive part.")
    return count


class Upload:
    def __init__(self, source: BufferedReader, urls, host, part_bytes, parallel, retries, low_speed, seconds, fast_seconds):
        self.source = source
        self.urls = urls
        self.host = host
        self.part_bytes = part_bytes
        self.parallel = worker_count(part_bytes, parallel)
        self.retries = retries
        self.low_speed = low_speed
        self.seconds = seconds
        self.fast_seconds = fast_seconds
        self.tls = ssl.create_default_context()
        self.idle = queue.LifoQueue()
        self.stopped = threading.Event()
        self.reader = threading.Lock()
        self.sha256 = hashlib.sha256()
        self.number = 0

    def read_part(self, storage):
        size = 0
        while size < self.part_bytes and not self.stopped.is_set():
            block = storage[size:size + BLOCK_BYTES]
            used = self.source.readinto(block)
            if not used:
                break
            self.sha256.update(block[:used])
            size += used
        if not size or self.stopped.is_set():
            return None
        self.number += 1
        url = self.urls.readline().strip()
        origin = "https://" + self.host
        if not url.startswith(origin + "/"):
            raise UploadError(f"No valid upload URL for part {self.number}.")
        return self.number, url[len(origin):], storage[:size]

    def body(self, data, seconds):
        started = time.monotonic()
        sent = 0
        for offset in range(0, len(data), BLOCK_BYTES):
            block = data[offset:offset + BLOCK_BYTES]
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

    def put(self, part: Part, attempt):
        connection = self.connection()
        reused = connection.sock is not None
        seconds = self.fast_seconds if attempt < 2 else self.seconds
        try:
            if not reused:
                connection.timeout = seconds
                connection.connect()
            connection.sock.settimeout(seconds)
            connection.request("PUT", part.path, self.body(part.data, seconds), {"Content-Length": str(len(part.data))})
            connection.sock.settimeout(10 if attempt < 2 else self.seconds)
            with connection.getresponse() as response:
                status = response.status
                if status in (408, 429) or 500 <= status < 600:
                    raise RetriableStatus(f"HTTP {status}")
                if status != 200:
                    raise UploadError(f"B2 refused part {part.number} with HTTP {status}.")
                etag = response.getheader("ETag", "").strip('"')
                if etag != part.md5:
                    raise UploadError(f"The checksum of B2 part {part.number} does not match.")
                if response.read(1):
                    raise UploadError(f"B2 sent an unexpected body for part {part.number}.")
        except BaseException:
            connection.close()
            raise
        if connection.sock is not None:
            self.idle.put(connection)
        return etag, reused

    def send(self, part: Part):
        for attempt in range(self.retries + 1):
            try:
                with ThreadPoolExecutor(max_workers=1) as transfer:
                    etag, reused = transfer.submit(self.put, part, attempt).result()
                return Receipt(part.number, len(part.data), part.md5, etag, reused, attempt)
            except ssl.SSLCertVerificationError:
                raise UploadError("B2 certificate verification failed.") from None
            except (OSError, http.client.HTTPException, RetriableStatus) as error:
                if self.stopped.is_set():
                    return None
                reason = str(error) if isinstance(error, RetriableStatus) else type(error).__name__
                if attempt == self.retries:
                    raise UploadError(f"B2 part {part.number} failed after {attempt + 1} attempts ({reason}).") from None
                print(f"Retry B2 part {part.number} ({reason}).", file=sys.stderr, flush=True)
                if self.stopped.wait(2):
                    return None

    def worker(self):
        sent = []
        try:
            storage = memoryview(bytearray(self.part_bytes))
            while not self.stopped.is_set():
                with self.reader:
                    part = self.read_part(storage)
                if not part:
                    break
                number, path, data = part
                md5 = hashlib.md5(data, usedforsecurity=False).hexdigest()
                result = self.send(Part(number, path, data, md5))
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
        with open(0, "rb", closefd=False) as source, open(sys.argv[1], encoding="ascii") as urls:
            Upload(source, urls, sys.argv[2], *map(int, sys.argv[3:])).run()
    except UploadError as error:
        sys.exit(str(error))
    except Exception:
        sys.exit("The archive upload failed.")
