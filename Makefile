ifeq ($(OS),Windows_NT)
    UVICORN = .venv/Scripts/uvicorn
    PYTHON = .venv/Scripts/python
else
    UVICORN = .venv/bin/uvicorn
    PYTHON = .venv/bin/python
endif

start:
	uvicorn app.main:app --reload --host 0.0.0.0 --port 5000

dev:
	$(UVICORN) app.main:app --reload --host 0.0.0.0 --port 5000

pip-compile:
	uv pip compile requirements.in -o requirements.txt

.PHONY: test
test:
	$(PYTHON) -m unittest discover -s tests -t .
