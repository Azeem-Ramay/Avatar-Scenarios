.PHONY: help start stop restart status logs clean test verify-offline setup-demo

help: ## Show this help message
	@echo "Offline Avatar Scenario System - Management Commands"
	@echo "=================================================="
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

start: ## Start all services
	@echo "🚀 Starting Offline Avatar Scenario System..."
	docker-compose up -d
	@echo "⏳ Waiting for services to be ready..."
	@echo "📊 Backend API: http://localhost:8000"
	@echo "🌐 Web UI: http://localhost:3000"
	@echo "🔍 Ollama: http://localhost:11434"
	@echo ""
	@echo "✅ All services started! Use 'make status' to check health"

stop: ## Stop all services
	@echo "🛑 Stopping all services..."
	docker-compose down
	@echo "✅ All services stopped"

restart: stop start ## Restart all services

status: ## Check service health
	@echo "📊 Service Status:"
	@echo "=================="
	@docker-compose ps
	@echo ""
	@echo "🔍 Health Checks:"
	@echo "Backend API: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/health || echo "DOWN")"
	@echo "Web UI: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 || echo "DOWN")"
	@echo "Ollama: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:11434/api/tags || echo "DOWN")"

logs: ## Show service logs
	docker-compose logs -f

clean: ## Clean up all containers, volumes, and images
	@echo "🧹 Cleaning up all project data..."
	docker-compose down -v --rmi all
	docker system prune -f
	@echo "✅ Cleanup complete"

test: ## Run the complete test suite
	@echo "🧪 Running test suite..."
	@echo "1. Backend API tests..."
	cd backend && python -m pytest tests/ -v
	@echo "2. Frontend tests..."
	cd frontend && npm test -- --watchAll=false
	@echo "3. Integration tests..."
	cd tests && python -m pytest integration/ -v
	@echo "✅ All tests completed!"

verify-offline: ## Verify no outbound network calls
	@echo "🔒 Verifying offline operation..."
	@echo "Checking for outbound connections..."
	@netstat -an | grep ESTABLISHED | grep -v "127.0.0.1\|::1" || echo "✅ No outbound connections detected"
	@echo "Checking Docker containers..."
	@docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

setup-demo: ## Set up demo personas and scenarios
	@echo "🎭 Setting up demo data..."
	@echo "1. Creating demo personas..."
	cd backend && python scripts/setup_demo.py
	@echo "2. Loading LLM models..."
	@echo "   This may take 2-3 minutes on first run..."
	curl -X POST http://localhost:11434/api/pull -d '{"name": "llama2:7b"}'
	@echo "3. Setting up embeddings..."
	cd backend && python scripts/setup_embeddings.py
	@echo "✅ Demo setup complete!"

build: ## Build all Docker images
	@echo "🔨 Building Docker images..."
	docker-compose build --no-cache
	@echo "✅ Build complete"

pull-models: ## Pull required LLM models
	@echo "📥 Pulling LLM models..."
	curl -X POST http://localhost:11434/api/pull -d '{"name": "llama2:7b"}'
	curl -X POST http://localhost:11434/api/pull -d '{"name": "mistral:7b"}'
	@echo "✅ Models downloaded!"

export-report: ## Export outcome report CSV
	@echo "📊 Exporting outcome report..."
	curl -X GET "http://localhost:8000/admin/export-report" \
		-H "Authorization: Bearer admin-token" \
		-o "outcome_report_$(shell date +%Y%m%d_%H%M%S).csv"
	@echo "✅ Report exported!"

monitor: ## Show real-time monitoring
	@echo "📈 Real-time monitoring (Ctrl+C to exit)..."
	@echo "Memory usage, latency, and state transitions:"
	@watch -n 2 'curl -s http://localhost:8000/admin/metrics | jq .'
