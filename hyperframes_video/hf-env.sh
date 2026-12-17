# source this before running hyperframes (no telemetry, reuse local headless chrome, no browser download)
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
export HYPERFRAMES_BROWSER_PATH=~/workspace/.tools/remotion-titlecard/node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3/linux64/chrome-headless-shell-linux64/chrome-headless-shell
export PRODUCER_HEADLESS_SHELL_PATH=$HYPERFRAMES_BROWSER_PATH PUPPETEER_EXECUTABLE_PATH=$HYPERFRAMES_BROWSER_PATH
export HYPERFRAMES_CHROME_SANDBOX=0
export PATH=~/workspace/.tools/hyperframes/node_modules/.bin:$PATH
export HYPERFRAMES_EXTRACT_CACHE_DIR=~/workspace/.tools/hyperframes/cache
export TMPDIR=~/workspace/.tools/hyperframes/tmp
