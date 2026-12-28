"""Runs only against the loopback-only production container with a fresh test database."""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import uuid

base = "http://127.0.0.1:18080"
if not __debug__ or os.environ.get("PRODUCTION_IMAGE") != "canteen-production:ci":
    raise SystemExit("Requires production image rehearsal")


def api(path, data=None, token=None, denied=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(base + "/api/" + path, body, headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as reply:
            assert denied is None
            return json.loads(reply.read() or b"null")
    except urllib.error.HTTPError as exc:
        if denied and exc.code == denied:
            return
        raise


def login(role):
    identity = {"email": role.lower()+"@example.test", "password": os.environ[role+"_PASSWORD"]}
    for i in range(10):
        try:
            return api("login", identity)["token"]
        except urllib.error.HTTPError as exc:
            if exc.code != 401 or i >= 4:
                raise
            time.sleep(1)


html = urllib.request.urlopen(base, timeout=10).read().decode()
entry = re.search(r'src="(/assets/[^"]+\.js)"', html).group(1)
js = urllib.request.urlopen(base+entry, timeout=10).read().decode()
assert "Preview controls" not in js and "New here? Create account" in js
api("items", denied=401)
if sys.argv[1] == "place":
    admin = login("ADMIN")
    items = api("items", token=admin)
    assert len(items) == len({i["name"].strip().lower() for i in items}) == 100
    assert all(i["available"] is False and i["price"] > 0 for i in items)
    category = api("admin/categories", {"name":"Meals"}, admin)
    dish = api("admin/items", {"categoryId":category["id"], "name":"Poha", "description":"Fresh poha",
                               "price":25, "available":True}, admin)
    api("register", {"email":"customer@example.test", "password":os.environ["CUSTOMER_PASSWORD"], "role":"STUDENT"})
    customer = login("CUSTOMER")
    api("admin/categories", {"name":"Drinks"}, customer, 403)
    assert api("gateway", token=customer) == {"mode":"off"}
    api("cart/items", {"itemId":dish["id"], "quantity":2}, customer)
    review = api("orders/review", token=customer)
    order = api("orders", {"requestId":str(uuid.uuid4()), "reviewId":review["reviewId"]}, customer)
    assert order["summary"]["total"] == 50
    api("payments/"+order["summary"]["id"]+"/counter", {"method":"CASH"}, customer)
    print("Production image: authentication, 100 unavailable dishes, admin write, customer restrictions and checkout passed")
elif sys.argv[1] == "verify":
    customer = login("CUSTOMER")
    orders = api("orders", token=customer)
    assert len(orders) == 1 and orders[0]["status"] == "AWAITING_PAYMENT" and orders[0]["total"] == 50
    items = api("items", token=customer)
    assert len(items) == 101 and sum(not i["available"] for i in items) == 100
    assert api("kitchen", token=login("STAFF")) == []
    print("Production restart: catalog, account and pending order persisted, kitchen gate passed")
else:
    raise SystemExit("Expected place or verify")

