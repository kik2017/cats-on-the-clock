#!/bin/sh
# Opens cats on the clock. Uses the Node.js that came with it, or else the one installed here.
# the file itself, also when this is a link to it; the path always starts with / or . so that no name can pass for an option
at=$0
case $at in /*) ;; *) at=./$at ;; esac
while [ -L "$at" ]; do
  to=$(readlink "$at") || break
  case $to in /*) at=$to ;; *) at=$(dirname -- "$at")/$to ;; esac
done
cd -- "$(dirname -- "$at")" || exit 1
printf '\033]0;cats on the clock\007'      # the window's title
stay() { printf 'Press Enter to close this window. '; read -r _; exit 1; }
if ! [ -f server.mjs ]; then
  echo 'The rest of cats on the clock is not beside this file.'
  echo 'Unpack the whole folder first, then start this file in it.'
  stay
fi
node=./runtime/node
[ -x "$node" ] || node=$(command -v node)
if [ -z "$node" ]; then
  echo 'cats on the clock needs Node.js, and none was found on this computer.'
  echo 'Install it from https://nodejs.org, then start this file again.'
  stay
fi
"$node" -e 'process.exit(parseInt(process.versions.node)<22?3:0)'
case $? in
  0) ;;
  3)
    echo 'The Node.js on this computer is too old. cats on the clock needs version 22 or newer.'
    echo 'Install it from https://nodejs.org, then start this file again.'
    stay ;;
  *)
    echo "Node.js was found, but it does not run on this computer: $node"
    echo 'If it came with cats on the clock, check that you took the download for this system and processor.'
    stay ;;
esac
"$node" server.mjs --open || stay
