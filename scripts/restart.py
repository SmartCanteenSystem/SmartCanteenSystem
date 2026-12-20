"""Exercise only the disposable local smoke service."""
import concurrent.futures
import json
import math
import os
import statistics
import sys
import threading
import time
import urllib.request
import uuid

BASE = "http://127.0.0.1:8080/api/"
credentials = {"email": os.environ["REHEARSAL_EMAIL"], "password": os.environ["REHEARSAL_PASSWORD"]}
token = None


def call(path, data=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = json.dumps(data).encode() if data is not None else None
    request = urllib.request.Request(BASE + path, body, headers)
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read() or b"null")


def burst():
    # A synchronized campus menu burst. Only one synthetic customer's read-only routes.
    gate = threading.Barrier(60, timeout=30)
    def read(i):
        path = ["items", "categories", "orders"][i % 3]
        gate.wait()
        start = time.perf_counter()
        rows = call(path)
        if not rows:
            raise RuntimeError("Missing rows on " + path)
        return (time.perf_counter()-start)*1000
    with concurrent.futures.ThreadPoolExecutor(max_workers=60) as pool:
        times = sorted(pool.map(read, range(60)))
    print("Burst: 60/60 reads, median %.1f ms, p95 %.1f ms" %
          (statistics.median(times), times[math.ceil(.95*len(times))-1]))


if __name__ == "__main__":
    if os.environ.get("SMOKE_TEST_DB") != "yes" or not __debug__:
        raise RuntimeError("Requires disposable smoke database and enabled assertions")
    state = sys.argv[2]
    if sys.argv[1] == "seed":
        call("register", dict(credentials, role="STUDENT"))
        token = call("login", credentials)["token"]
        dish = next(i for i in call("items") if i["available"])
        call("cart/items", {"itemId":dish["id"],"quantity":1})
        review = call("orders/review")
        order = call("orders", {"requestId":str(uuid.uuid4()), "reviewId":review["reviewId"]})
        ref = order["summary"]["id"]
        call("payments/"+ref+"/counter", {"method":"CASH"})
        with open(state,"w") as out:
            json.dump([ref,call("payments/"+ref+"/counter")[0]["id"]],out)
    elif sys.argv[1] == "verify":
        with open(state) as source:
            ref, payment = json.load(source)
        token = call("login",credentials)["token"]
        assert call("orders")[0]["id"] == ref
        assert call("orders/"+ref)["summary"]["status"] == "AWAITING_PAYMENT"
        rows = call("payments/"+ref+"/counter")
        assert len(rows)==1 and rows[0]["id"]==payment and rows[0]["status"]=="PENDING"
        print("Restart: same pending cash attempt, order and customer history")
        burst()
    else:
        raise ValueError("Expected seed or verify")
