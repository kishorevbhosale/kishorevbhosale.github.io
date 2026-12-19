.PHONY: run stop test demo gateway install
ROOT := $(CURDIR)
VENV := $(ROOT)/.venv
PY := $(VENV)/bin/python
UVICORN := $(VENV)/bin/uvicorn
PIDFILE := $(ROOT)/.pids

install:
	python3 -m venv $(VENV)
	$(PY) -m pip install -U pip
	$(PY) -m pip install -r requirements.txt

run:
	@test -x $(UVICORN) || (echo "Run: make install" && exit 1)
	@mkdir -p data
	@echo "Starting tickets :8080, rag :8004, agent :8005"
	@cd $(ROOT) && PYTHONPATH=$(ROOT) \
		$(UVICORN) services.tickets.main:app --host 127.0.0.1 --port 8080 & echo $$! >> $(PIDFILE)
	@cd $(ROOT) && PYTHONPATH=$(ROOT) \
		$(UVICORN) services.rag.app:app --host 127.0.0.1 --port 8004 & echo $$! >> $(PIDFILE)
	@cd $(ROOT) && PYTHONPATH=$(ROOT) \
		$(UVICORN) services.agent_api.main:app --host 127.0.0.1 --port 8005 & echo $$! >> $(PIDFILE)
	@sleep 2
	@curl -sf http://127.0.0.1:8080/health > /dev/null && echo "tickets ok"
	@curl -sf http://127.0.0.1:8004/health > /dev/null && echo "rag ok"
	@curl -sf http://127.0.0.1:8005/health > /dev/null && echo "agent ok"

stop:
	@if [ -f $(PIDFILE) ]; then \
		while read pid; do kill $$pid 2>/dev/null || true; done < $(PIDFILE); \
		rm -f $(PIDFILE); \
	fi

test:
	cd $(ROOT) && CAPSTONE_TEST_FAST=1 RAG_OFFLINE=1 PYTHONPATH=$(ROOT) \
		$(PY) -m pytest tests -q

demo:
	$(PY) cli.py ask "What does ERR-4031 mean?"

gateway:
	cd deploy && docker compose up -d