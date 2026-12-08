.PHONY: all chrome firefox check clean

all: build

build:
	npm run build

chrome:
	npm run build:chrome

firefox:
	npm run build:firefox

check:
	npm run check

clean:
	npm run clean
