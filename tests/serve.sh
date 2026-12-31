#!/bin/sh
# Starts a test server in the background: PORT=8140 serve.sh FOLDER_OF_THE_WORLDS
T=${T:-/tmp/yarnbard-tests}; PORT=${PORT:-8140}
[ -f $T/pid-$PORT ] && kill $(cat $T/pid-$PORT) 2>/dev/null; sleep 0.3
cd "$(dirname "$0")/.."
YARNBARD_PORT=$PORT setsid ${PROGRAM:-$T/yarnbard-dev} "$1" > $T/start-$PORT.log 2>&1 < /dev/null &
echo $! > $T/pid-$PORT; sleep 1.2
