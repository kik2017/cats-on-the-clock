#!/bin/sh
# Double-click on a Mac: the same as start-office.sh, in a Terminal window.
# the file itself, also when this is a link to it; the path always starts with / or . so that no name can pass for an option
at=$0
case $at in /*) ;; *) at=./$at ;; esac
while [ -L "$at" ]; do
  to=$(readlink "$at") || break
  case $to in /*) at=$to ;; *) at=$(dirname -- "$at")/$to ;; esac
done
exec sh "$(dirname -- "$at")/start-office.sh"
