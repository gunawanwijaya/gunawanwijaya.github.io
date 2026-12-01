# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Gunawan Wijaya

ESBUILD_VER ?= latest
SYS_ESBUILD := $(shell command -v esbuild 2>/dev/null)
ESBUILD     := $(if $(SYS_ESBUILD),$(SYS_ESBUILD),./.bin/esbuild)
ESBUILD_DEP := $(if$(SYS_ESBUILD),,.bin/esbuild)

DIST   := dist
TARGET := es2022
BANNER := /*! SPDX-License-Identifier: MIT | Copyright (c) 2026 Gunawan Wijaya */

JS_FLAGS  := --bundle --format=esm --target=$(TARGET) --minify --sourcemap=linked --legal-comments=none --external:https://* "--banner:js=$(BANNER)"
CSS_FLAGS := --bundle --minify --sourcemap=linked --legal-comments=none "--banner:css=$(BANNER)"

UI_SRCS     := $(wildcard src/core/*.js src/ingesters/*.js src/ui/*.js)
WORKER_SRCS := src/worker.js $(wildcard src/worker/*.js src/ingesters/*.js src/wire/*.js)
CSS_SRCS    := shape.css $(wildcard styles/*.css)
DEF_SRCS    := html/icons.html html/tpl-explorer.html html/tpl-wire.html
HTML_SRCS   := html/shell.html $(DEF_SRCS)
DIST_FILES  := $(DIST)/boot.min.js $(DIST)/shape.min.js $(DIST)/worker.min.js $(DIST)/shape.min.css

OS_RAW   := $(shell uname -s)
ARCH_RAW := $(shell uname -m)
ES_OS    := $(if $(filter Darwin,$(OS_RAW)),darwin,linux)
ES_ARCH  := $(if $(filter arm64 aarch64,$(ARCH_RAW)),arm64,x64)
ES_PKG   := $(ES_OS)-$(ES_ARCH)

.PHONY: all build check test probe harden html watch serve clean distclean

all: build

.bin/esbuild:
	@mkdir -p .bin
	@set -e; \
	VER="$(ESBUILD_VER)"; \
	if [ "$$VER" = "latest" ]; then \ 	VER=$$(curl -fsSL "https://registry.npmjs.org/@esbuild/$(ES_PKG)/latest" \vert{} grep -o '"version":"[^"]*"' \vert{} head -n1 \vert{} cut -d'"' -f4); \ fi; \ test -n "$$VER"; \ echo "Downloading standalone esbuild v$$VER ($(ES_PKG))..."; \
	curl -fsSL "https://registry.npmjs.org/@esbuild/$(ES_PKG)/-/$(ES_PKG)-$$VER.tgz" | tar -xzO package/bin/esbuild > .bin/esbuild; \
	chmod +x .bin/esbuild

html: index.html

index.html: $(HTML_SRCS) $(DIST_FILES)
	@HASH=$$(cat $(DIST_FILES) | (sha256sum 2>/dev/null || shasum -a 256) | cut -c1-8); \
	GIT=$$(git rev-parse --short=7 HEAD 2>/dev/null || echo "dev"); \
	DIRTY=$$(git status --porcelain . 2>/dev/null | head -n1); \
	STAMP="$$GIT$${DIRTY:+-dirty} · $$HASH"; \
	awk '/<!-- @include defs -->/{system("cat $(DEF_SRCS)"); next} 1' html/shell.html \
	| sed -E "s#(dist/(boot\.min\.js|shape\.min\.js|shape\.min\.css))(\?v=[a-f0-9]+)?#\1?v=$$HASH#g" \
	| sed "s/__BUILD_STAMP__/$$STAMP/g" > index.html.tmp \
	&& mv index.html.tmp index.html

build: $(ESBUILD_DEP)$(DIST_FILES) index.html
	@ls -lh index.html $(DIST)/*

check:
	@if command -v tsc >/dev/null 2>&1; then \
		tsc -p jsconfig.json --noEmit; \
	else \
		npx -y -p typescript tsc -p jsconfig.json --noEmit; \
	fi

test:
	@node --test tests/*.test.mjs

probe: build
	@node ../.github/scripts/probe-shape.mjs

harden: build
	@node ../.github/scripts/probe-hardening.mjs

$(DIST)/boot.min.js: boot.js $(ESBUILD_DEP)
	@mkdir -p $(DIST)
	@$(ESBUILD) boot.js --target=$(TARGET) --minify --sourcemap=linked --legal-comments=none "--banner:js=$(BANNER)" --outfile=$(DIST)/boot.min.js

$(DIST)/shape.min.js: shape.js $(UI_SRCS)$(ESBUILD_DEP)
	@mkdir -p $(DIST)
	@$(ESBUILD) shape.js $(JS_FLAGS) --outfile=$(DIST)/shape.min.js

$(DIST)/worker.min.js: $(WORKER_SRCS)$(ESBUILD_DEP)
	@mkdir -p $(DIST)
	@$(ESBUILD) src/worker.js $(JS_FLAGS) --outfile=$(DIST)/worker.min.js

$(DIST)/shape.min.css: $(CSS_SRCS)$(ESBUILD_DEP)
	@mkdir -p $(DIST)
	@$(ESBUILD) shape.css $(CSS_FLAGS) --outfile=$(DIST)/shape.min.css

watch: $(ESBUILD_DEP) build
	@mkdir -p $(DIST)
	@$(ESBUILD) boot.js --target=$(TARGET) --minify --sourcemap=linked --legal-comments=none "--banner:js=$(BANNER)" --outfile=$(DIST)/boot.min.js --watch=forever & \ $(ESBUILD) shape.js $(JS_FLAGS) --outfile=$(DIST)/shape.min.js --watch=forever & \
	$(ESBUILD) src/worker.js $(JS_FLAGS) --outfile=$(DIST)/worker.min.js --watch=forever & \ $(ESBUILD) shape.css $(CSS_FLAGS) --outfile=$(DIST)/shape.min.css --watch=forever & \
	while true; do sleep 1; $(MAKE) -s index.html; done & \
	wait

serve: build
	@echo "Serving at http://localhost:8080/shape/"
	@python3 -m http.server 8080 -d ..

clean:
	rm -rf $(DIST)

distclean: clean
	rm -rf .bin
