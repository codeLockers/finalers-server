# =============================================================================
# finalers-server — Makefile
# =============================================================================
# Local:
#   make start                 npm start in ./proxy
#   make dev                   npm run dev (nodemon) in ./proxy
#   make test                  npm test in ./proxy
#
# Deploy (rsync working tree -> reinstall deps -> restart pm2 process):
#   make deploy-dev
#   make deploy-prod
#   make deploy ENV=dev        (or ENV=prod)
#
# Every setting can be overridden on the command line, e.g.:
#   make deploy-prod SERVER_HOST=1.2.3.4
# =============================================================================

# ---- Server connection ------------------------------------------------------
SERVER_HOST ?= 101.37.22.229
SERVER_USER ?= root
SSH_PORT    ?= 22
# Private key used for both ssh and rsync (installed with ssh-copy-id once).
SSH_KEY     ?= $(HOME)/.ssh/id_ed25519_finalers

# ---- Deploy targets ---------------------------------------------------------
# Absolute paths on the server that mirror this repository root, per env.
# The repo root maps here, so local ./proxy -> <dir>/proxy.
REMOTE_DIR_DEV  ?= /var/www/dev/finalers-server
REMOTE_DIR_PROD ?= /var/www/prod/finalers-server

# pm2 process names as shown by `pm2 list` on the server.
PM2_DEV     ?= dev
PM2_PROD    ?= prod

# ---- App layout -------------------------------------------------------------
# Sub-directory that contains package.json (the app that pm2 runs).
APP_SUBDIR  ?= proxy

# ---- Per-environment .env ----------------------------------------------------
# Local source files uploaded as <remote_dir>/proxy/.env for each environment.
# (.env.prod is git-ignored so secrets never get committed.)
ENV_FILE_DEV  ?= $(APP_SUBDIR)/.env
ENV_FILE_PROD ?= $(APP_SUBDIR)/.env.prod

# ---- Version / release ------------------------------------------------------
# Manual version number — edit $(VERSION_FILE) before each deploy.
VERSION_FILE ?= $(APP_SUBDIR)/VERSION
# Generated at deploy time (version + current timestamp), then uploaded.
RELEASE_FILE ?= $(APP_SUBDIR)/release.json

# ---- rsync ------------------------------------------------------------------
# Model files (resources/models/*.gguf, *.ftz, *.safetensors) ARE uploaded.
# .env* is excluded from the mirror and uploaded separately per environment
# (see ENV_FILE_DEV / ENV_FILE_PROD).
# node_modules / logs are skipped; the server installs deps itself with `npm install`.
# --delete-after mirrors local -> remote: files/dirs that no longer exist
# locally are removed on the server AFTER a successful transfer. Excluded
# paths (.env*, node_modules, logs, ...) are protected from deletion.
RSYNC_OPTS ?= -avz --progress --delete-after
RSYNC_EXCLUDES := \
	--exclude='.git' \
	--exclude='.claude' \
	--exclude='Makefile' \
	--exclude='.env*' \
	--exclude='Qwen3-0.6B-Q4_K_M.gguf' \
	--exclude='node_modules' \
	--exclude='log' \
	--exclude='logs' \
	--exclude='*.log' \
	--exclude='dist' \
	--exclude='build' \
	--exclude='.DS_Store' \
	--exclude='.idea' \
	--exclude='.vscode' \
	--exclude='*.onnx'

SSH_CMD := ssh -i $(SSH_KEY) -o IdentitiesOnly=yes -p $(SSH_PORT)

# A login shell is used for the remote command so that node / npm / pm2
# installed via nvm (added in the shell profile) are on PATH.
REMOTE_SHELL ?= bash -lc

# ---- deploy helper ----------------------------------------------------------
# $(1) = remote dir, $(2) = pm2 process name, $(3) = local .env source file
define deploy_env
	@test -n "$(SERVER_HOST)" || { echo "ERROR: SERVER_HOST is empty."; exit 1; }
	@test -f '$(3)' || { echo "ERROR: env file '$(3)' not found."; exit 1; }
	@test -f '$(VERSION_FILE)' || { echo "ERROR: version file '$(VERSION_FILE)' not found."; exit 1; }
	@echo ">>> Uploading to $(SERVER_USER)@$(SERVER_HOST):$(1)"
	@$(SSH_CMD) $(SERVER_USER)@$(SERVER_HOST) "mkdir -p '$(1)/$(APP_SUBDIR)'"
	@echo ">>> Writing release info -> '$(RELEASE_FILE)'"
	@printf '{\n  "version": "%s",\n  "releaseDate": "%s"\n}\n' \
		"$$(cat '$(VERSION_FILE)')" "$$(date '+%Y-%m-%dT%H:%M:%S%z')" > '$(RELEASE_FILE)'
	rsync $(RSYNC_OPTS) -e '$(SSH_CMD)' $(RSYNC_EXCLUDES) \
		./ $(SERVER_USER)@$(SERVER_HOST):$(1)/
	@echo ">>> Uploading env '$(3)' -> '$(1)/$(APP_SUBDIR)/.env'"
	rsync -az -e '$(SSH_CMD)' '$(3)' $(SERVER_USER)@$(SERVER_HOST):$(1)/$(APP_SUBDIR)/.env
	@echo ">>> npm install && pm2 restart '$(2)'"
	@$(SSH_CMD) $(SERVER_USER)@$(SERVER_HOST) \
		'$(REMOTE_SHELL) "cd $(1)/$(APP_SUBDIR) && npm install && pm2 restart $(2) && pm2 save"'
endef

.PHONY: help start dev test release deploy-dev deploy-prod deploy

# ---------------------------------------------------------------------------
help:
	@echo "Local:"
	@echo "  make start | dev | test"
	@echo "  make release              show version + last release date"
	@echo ""
	@echo "Deploy:"
	@echo "  make deploy-dev           upload + npm install + pm2 restart '$(PM2_DEV)'  -> $(REMOTE_DIR_DEV)  (.env <- $(ENV_FILE_DEV))"
	@echo "  make deploy-prod          upload + npm install + pm2 restart '$(PM2_PROD)' -> $(REMOTE_DIR_PROD) (.env <- $(ENV_FILE_PROD))"
	@echo "  make deploy ENV=dev|prod"
	@echo ""
	@echo "Server: $(SERVER_USER)@$(SERVER_HOST)  (ssh port $(SSH_PORT))"

# ---- local -----------------------------------------------------------------
start:
	cd proxy && npm start

dev:
	cd proxy && npm run dev

test:
	cd proxy && npm test

release:
	cd $(APP_SUBDIR) && npm run release --silent

# ---- deploy ----------------------------------------------------------------
deploy-dev:
	$(call deploy_env,$(REMOTE_DIR_DEV),$(PM2_DEV),$(ENV_FILE_DEV))

deploy-prod:
	$(call deploy_env,$(REMOTE_DIR_PROD),$(PM2_PROD),$(ENV_FILE_PROD))

deploy:
	@case "$(ENV)" in \
		dev)  $(MAKE) deploy-dev ;; \
		prod) $(MAKE) deploy-prod ;; \
		*)    echo "Usage: make deploy ENV=dev|prod"; exit 1 ;; \
	esac
