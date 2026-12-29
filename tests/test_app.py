import os
import unittest
from unittest import mock

import requests

import app as server
from briefready.rules import rule_based_analyze


def slots(result, slot):
    return [i for i in result["items"] if i["slot"] == slot]


def names(result):
    return [d["text"].lower() for d in result["deliverables_checklist"]]


class Rules(unittest.TestCase):
    def test_rejected_things_are_not_deliverables(self):
        r = rule_based_analyze("We don't want payments, no login, and no blog.")
        self.assertEqual(names(r), [])
        self.assertEqual(r["excluded"], ["blog", "payments", "login"])

    def test_no_stops_at_a_new_request(self):
        for text in ("No blog, but we need a gallery.", "No login. Add a gallery.", "Not only a menu but also a gallery."):
            self.assertIn("gallery", names(rule_based_analyze(text)), text)

    def test_rejection_after_the_word(self):
        self.assertEqual(names(rule_based_analyze("A blog is not needed.")), [])

    def test_versions_and_ranges_are_not_deadlines(self):
        for text in ("Version 2.5 of our app", "3-4 screens", "support 24/7", "market 5 products", "version 1.2.3"):
            self.assertEqual(slots(rule_based_analyze(text), "Deadline"), [], text)

    def test_real_dates_are_deadlines(self):
        for text in ("launch by 15 March", "March 15th, 2027", "due 15/03", "on 15/03/2027", "by 2027-03-15"):
            self.assertTrue(slots(rule_based_analyze(text), "Deadline"), text)


class Api(unittest.TestCase):
    def setUp(self):
        server._hits.clear()
        self.client = server.app.test_client()
        env = mock.patch.dict(os.environ, {"GEMINI_API_KEY": "", "OPENAI_API_KEY": "", "ANTHROPIC_API_KEY": ""})
        env.start()
        self.addCleanup(env.stop)

    def post(self, body):
        return self.client.post("/analyze", json=body)

    def test_bad_bodies_are_rejected(self):
        for body in ([1], "x", {}, None):
            self.assertEqual(self.post(body).status_code, 400, body)
        self.assertEqual(self.post({"raw_text": "a" * 20001}).status_code, 413)

    def test_rate_limit(self):
        codes = [self.post({}).status_code for _ in range(31)]
        self.assertEqual(codes[-1], 429)

    def test_key_is_sent_in_a_header_and_never_returned(self):
        seen = {}

        def fail(url, **kwargs):
            seen.update(url=url, headers=kwargs["headers"])
            raise requests.ConnectionError(f"failed: {url}?key=SECRET123")

        with mock.patch("requests.post", fail):
            r = self.post({"raw_text": "hi", "provider": "gemini", "api_key": "SECRET123"})
        self.assertNotIn("SECRET123", seen["url"])
        self.assertEqual(seen["headers"]["x-goog-api-key"], "SECRET123")
        self.assertNotIn("SECRET123", r.get_data(as_text=True))
        self.assertIn("could not be reached", r.get_json()["warning"])

    def test_failed_user_key_falls_back_to_base_gemini(self):
        used = []

        def post(url, **kwargs):
            key = kwargs["headers"].get("x-goog-api-key")
            used.append(key or "user-other")
            ok = key == "BASE_KEY"
            body = {"candidates": [{"content": {"parts": [{"text": '{"project_title": "Live"}'}]}}]}
            return mock.Mock(status_code=200 if ok else 401, text="bad key", json=lambda: body)

        os.environ["GEMINI_API_KEY"] = "BASE_KEY"
        for provider in ("gemini", "chatgpt", "claude"):
            used.clear()
            with mock.patch("requests.post", post):
                data = self.post({"raw_text": "hi", "provider": provider, "api_key": "BAD", "model": ""}).get_json()
            self.assertEqual(used[-1], "BASE_KEY", provider)
            self.assertEqual(data["provider_used"], f"{provider}-via-gemini")
            self.assertTrue(data["is_live_ai"])

    def test_every_response_has_mvp_and_v1_items(self):
        from briefready.normalize import normalize_output

        all_mvp = {"deliverables_checklist": [{"text": "Menu", "scope_tier": "mvp"}]}
        for data in (all_mvp, {}):
            tiers = [c["scope_tier"] for c in normalize_output(data, "menu", "auto")["deliverables_checklist"]]
            self.assertIn("mvp", tiers)
            self.assertEqual(tiers.count("v2"), 1)

    def test_server_claude_key_failure_falls_back_to_gemini(self):
        os.environ.update(GEMINI_API_KEY="BASE_KEY", ANTHROPIC_API_KEY="DEAD")
        reply = {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}

        def post(url, **kwargs):
            ok = "googleapis" in url
            return mock.Mock(status_code=200 if ok else 429, text="limit", json=lambda: reply)

        with mock.patch("requests.post", post):
            data = self.post({"raw_text": "hi", "provider": "claude"}).get_json()
        self.assertEqual(data["provider_used"], "claude-via-gemini")

    def test_claude_request_shape(self):
        seen = {}
        reply = {"content": [{"type": "thinking", "thinking": ""}, {"type": "text", "text": "{}"}]}

        def post(url, **kwargs):
            seen.update(kwargs["json"])
            return mock.Mock(status_code=200, json=lambda: reply)

        with mock.patch("requests.post", post):
            data = self.post({"raw_text": "hi", "provider": "claude", "api_key": "K"}).get_json()
        self.assertEqual(data["provider_used"], "claude-byok")
        self.assertNotIn("temperature", seen)

    def test_rates_are_cached_and_complete(self):
        rows = [{"quote": q, "rate": r} for q, r in (("INR", 90.0), ("AED", 3.6725), ("EUR", 0.9))]
        server.FX_CACHE["fetched_at"] = 0
        with mock.patch.object(server, "get_json", return_value=rows) as fetch:
            first = self.client.get("/fx").get_json()
            second = self.client.get("/fx").get_json()
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual((first["rate"], second["cached"], second["rates"]["AED"]), (90.0, True, 3.6725))

    def test_dropdown_values_match_the_backend(self):
        import re
        from pathlib import Path

        source = (Path(__file__).parent.parent / "src/components/TopBar.jsx").read_text(encoding="utf-8")
        block = source[source.index("const PROVIDERS") : source.index("const THEMES")]
        self.assertEqual(set(re.findall(r"value: '(\w+)'", block)), set(server.PROVIDER_STYLES))

    def test_invented_quotes_are_not_treated_as_evidence(self):
        from briefready.normalize import normalize_output

        data = {"items": [{"slot": "Budget", "status": "Confirmed", "exact_quote": "budget is 5 lakh"}]}
        item = normalize_output(data, "I need a menu page", "auto")["items"][0]
        self.assertEqual((item["status"], item["exact_quote"]), ("Unclear", ""))

    def test_bad_model_score_does_not_crash(self):
        from briefready.normalize import normalize_output

        self.assertEqual(normalize_output({"clarity_score": float("nan")}, "x", "auto")["clarity_score"], 0)

    def test_cors_is_limited(self):
        r = self.client.get("/health", headers={"Origin": "http://evil.example"})
        self.assertNotIn("Access-Control-Allow-Origin", r.headers)


if __name__ == "__main__":
    unittest.main()
