import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from codexmy import APIError, CodexMy


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def _json(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        assert self.headers["Authorization"] == "Bearer test-key"
        self._json(200, {"data": [{"id": "gpt-5.5"}]})

    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if payload["model"] == "broken":
            self._json(400, {"error": {"message": "invalid model"}})
        else:
            self._json(200, {"id": "resp_1", "output_text": "ok", "echo": payload})


@pytest.fixture()
def server():
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_port}"
    httpd.shutdown()


def test_models_and_responses(server):
    client = CodexMy("test-key", base_url=server)
    assert client.models.list()[0]["id"] == "gpt-5.5"
    response = client.responses.create(model="gpt-5.5", input=[{"role": "user", "content": []}])
    assert response["output_text"] == "ok"


def test_error_shape(server):
    client = CodexMy("test-key", base_url=server)
    with pytest.raises(APIError) as error:
        client.responses.create(model="broken", input="hello")
    assert error.value.status_code == 400
    assert str(error.value) == "invalid model"
