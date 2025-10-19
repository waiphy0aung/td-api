.PHONY: help dev build start test clean docker-up docker-down migrate seed

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-15s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

dev: ## Start development server
	@bash scripts/dev.sh

build: ## Build for production
	@npm run build

start: ## Start production server
	@npm run start

test: ## Run tests
	@npm run test

test-e2e: ## Run E2E tests
	@npm run test:e2e

lint: ## Lint code
	@npm run lint

format: ## Format code
	@npm run format

docker-up: ## Start Docker services
	@docker-compose -f docker/docker-compose.yml up -d

docker-down: ## Stop Docker services
	@docker-compose -f docker/docker-compose.yml down

docker-logs: ## View Docker logs
	@docker-compose -f docker/docker-compose.yml logs -f

migrate: ## Run database migrations
	@npx prisma migrate dev

migrate-prod: ## Run production migrations
	@npx prisma migrate deploy

seed: ## Seed database
	@npm run seed

prisma-studio: ## Open Prisma Studio
	@npx prisma studio

clean: ## Clean build artifacts
	@rm -rf dist node_modules logs coverage
	@docker-compose -f docker/docker-compose.yml down -v

install: ## Install dependencies
	@npm install

setup: install docker-up migrate seed ## Complete setup
	@echo "✅ Setup complete!"
