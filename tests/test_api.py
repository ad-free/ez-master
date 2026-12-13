"""API behaviour when EZ succeeds, refuses, fails or times out. No request leaves the machine."""

import logging
import unittest
from unittest import mock

import httpx
from fastapi.testclient import TestClient

from app.core.constants import EZ_APIS
from app.main import app

ORIGIN = "http://localhost:5173"
PROFILE = {"Data": {"ID": "1", "FirstName": "An", "ChucDanh": None}}
WFH = {"from_date": "2026-12-15", "to_date": "2026-12-16", "reason": "WFH as planned"}
OT = {
    "from_date": "2026-12-15",
    "to_date": "2026-12-15",
    "from_time": "18:00",
    "to_time": "20:00",
    "reason": "Release prep",
}
TICKET = {
    "Ticket": 101,
    "RegisterName": "An",
    "Status": 0,
    "Reason": "r",
    "PreUserName": None,
    "NextUserNames": "Binh",
    "RegisterDate": "2026-12-01T08:00:00",
}
TIMEOUT = httpx.ReadTimeout("timed out")


class ApiTest(unittest.TestCase):
    def setUp(self):
        logging.disable(logging.CRITICAL)
        self.addCleanup(logging.disable, logging.NOTSET)
        self.client = TestClient(
            app, headers={"Origin": ORIGIN, "Authorization": "Bearer t"}
        )
        # Replies by EZ_APIS name: an exception, or (status, body).
        self.replies = {"profile": (200, PROFILE)}
        self.sent = []
        patcher = mock.patch("app.clients.ez.httpx.request", side_effect=self.fake_ez)
        patcher.start()
        self.addCleanup(patcher.stop)
        env = mock.patch.dict("os.environ", {"USER_WHITELIST": ""})
        env.start()
        self.addCleanup(env.stop)

    def fake_ez(self, method, url, **kwargs):
        name = next((key for key, value in EZ_APIS.items() if value == url), url)
        self.sent.append((name, kwargs))
        reply = self.replies[name]
        if isinstance(reply, Exception):
            raise reply
        status, body = reply
        content = {"content": body} if isinstance(body, bytes) else {"json": body}
        return httpx.Response(status, **content)

    def names_sent(self):
        return [name for name, _ in self.sent]

    def assert_error(self, response, status):
        self.assertEqual(response.status_code, status, response.text)
        self.assertIsInstance(response.json()["detail"], str)
        self.assertNotIn("SECRET", response.text)
        # Without this header the browser hides the error from the frontend.
        self.assertEqual(response.headers["access-control-allow-origin"], ORIGIN)

    def test_ez_outcomes_on_every_endpoint(self):
        endpoints = {
            "wfh": lambda: self.client.post("/wfh/register", json=WFH),
            "ot": lambda: self.client.post("/ot/register", json=OT),
            "calendar": lambda: self.client.get("/calendar?from_date=a&to_date=b"),
            "tickets": lambda: self.client.get("/tickets"),
            "reject_ticket": lambda: self.client.post("/tickets/5/reject"),
            "salary_info": lambda: self.client.post("/salary/download?date=2026-10"),
        }
        outcomes = [
            (TIMEOUT, 504),
            (httpx.ConnectError("no route"), 504),
            ((500, {"StackTrace": "SECRET"}), 502),
            ((400, {"Message": "SECRET"}), 400),
            ((401, {}), 401),
        ]
        for name, call in endpoints.items():
            for reply, status in outcomes:
                with self.subTest(endpoint=name, reply=reply):
                    self.replies[name] = reply
                    self.assert_error(call(), status)

    def test_profile_signs_out_only_when_the_session_is_refused(self):
        for reply, status in [
            (TIMEOUT, 504),
            ((503, {}), 502),
            ((200, b"<html>"), 502),
            ((401, {}), 401),
            ((400, {}), 401),
            ((200, {"Data": None}), 401),
        ]:
            with self.subTest(reply=reply):
                self.replies["profile"] = reply
                self.assert_error(self.client.get("/profile"), status)

    def test_profile_allows_empty_fields(self):
        response = self.client.get("/profile")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["ChucDanh"])

    def test_login(self):
        body = {"username": "a@example.com", "password": "p"}
        for reply, status in [
            ((400, {"Message": "SECRET"}), 401),
            ((401, {}), 401),
            ((200, {}), 401),
            ((500, {}), 502),
            (TIMEOUT, 504),
        ]:
            with self.subTest(reply=reply):
                self.replies["signin"] = reply
                self.assert_error(self.client.post("/login", json=body), status)

        self.replies["signin"] = (200, {"Token": "abc"})
        self.assertEqual(self.client.post("/login", json=body).json(), {"token": "abc"})

    def test_login_respects_the_whitelist(self):
        with mock.patch.dict("os.environ", {"USER_WHITELIST": "other@example.com"}):
            response = self.client.post("/login", json={"username": "a", "password": "p"})
        self.assert_error(response, 401)
        self.assertEqual(self.sent, [])

    def test_logout_ends_the_cookie_session(self):
        client = TestClient(app)
        self.replies["signin"] = (200, {"Token": "abc"})
        client.post("/login", json={"username": "a", "password": "p"})
        self.assertEqual(client.get("/profile").status_code, 200)
        self.assertEqual(client.post("/logout").status_code, 204)
        self.assertEqual(client.get("/profile").status_code, 401)

    def test_tickets_accept_what_ez_may_leave_out(self):
        self.replies["tickets"] = (
            200,
            {"Data": [TICKET, {"Ticket": "102", "NextUserNames": None}]},
        )
        first, second = self.client.get("/tickets").json()
        self.assertEqual((first["ticket_id"], first["approver"]), ("101", "Binh"))
        self.assertEqual((second["ticket_id"], second["approver"]), ("102", ""))

        numeric = {**TICKET, "Reason": 5, "PreUserName": 7, "RegisterDate": 1764547200}
        self.replies["tickets"] = (200, {"Data": [numeric]})
        (ticket,) = self.client.get("/tickets").json()
        self.assertEqual((ticket["reason"], ticket["approver"]), ("5", "7"))

        self.replies["tickets"] = (200, {"Data": None})
        self.assertEqual(self.client.get("/tickets").json(), [])

    def test_wfh_sends_one_range(self):
        self.replies["wfh"] = (200, {})
        response = self.client.post("/wfh/register", json=WFH)
        self.assertEqual(len(response.json()["dates"]), 2)
        self.assertEqual(self.names_sent(), ["profile", "wfh"])
        payload = self.sent[-1][1]["json"]
        self.assertEqual(payload["From"], "2026-12-15T00:00:00.000Z")
        self.assertEqual(payload["To"], "2026-12-16T00:00:00.000Z")

    def test_wfh_rejects_bad_dates_before_calling_ez(self):
        for from_date in ["2026-12-20", "soon", "2026-1-5", "２０２６-12-15", "2020-01-01"]:
            with self.subTest(from_date=from_date):
                body = {**WFH, "from_date": from_date}
                self.assert_error(self.client.post("/wfh/register", json=body), 400)
        self.assertNotIn("wfh", self.names_sent())

    def test_unexpected_reply_shapes_are_reported_not_crashed(self):
        tickets = lambda: self.client.get("/tickets")
        salary = lambda: self.client.post("/salary/download?date=2026-10")
        profile = lambda: self.client.get("/profile")
        for name, data, call in [
            ("tickets", {"a": 1}, tickets),
            ("tickets", ["x"], tickets),
            ("tickets", [{}], tickets),
            ("salary_info", ["x"], salary),
            ("salary_info", "x", salary),
            ("salary_info", {"Path": 5}, salary),
            ("profile", {"FirstName": "An"}, profile),
            ("profile", {"ID": None, "FirstName": "An"}, profile),
        ]:
            with self.subTest(endpoint=name, data=data):
                self.replies[name] = (200, {"Data": data})
                self.assert_error(call(), 502)

        self.replies["signin"] = (200, {"Token": 5})
        body = {"username": "a", "password": "p"}
        self.assert_error(self.client.post("/login", json=body), 401)

    def test_payslip(self):
        url = "http://files/payslip.pdf"
        self.replies["salary_info"] = (200, {"Data": {"Path": url}})
        self.replies[url] = (200, b"%PDF-1.4")
        response = self.client.post("/salary/download?date=2026-10")
        self.assertEqual(response.content, b"%PDF-1.4")
        self.assertIn("salary_2026-10.pdf", response.headers["content-disposition"])

        # A refused file must not end a session that EZ just accepted.
        self.replies[url] = (401, {})
        self.assert_error(self.client.post("/salary/download?date=2026-10"), 400)

        self.replies["salary_info"] = (200, {"Data": None})
        self.assert_error(self.client.post("/salary/download?date=2026-10"), 400)

        with mock.patch("app.clients.ez.httpx.request", side_effect=httpx.InvalidURL("bad")):
            self.assert_error(self.client.get("/tickets"), 504)

        for date in ["2026-13", "2026-10%0d%0aX: y", "October"]:
            response = self.client.post(f"/salary/download?date={date}")
            self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
