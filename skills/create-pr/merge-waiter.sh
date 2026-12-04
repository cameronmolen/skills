#!/usr/bin/env bash
# Usage: merge-waiter.sh <PR-URL>
#
# Waits until the PR is merged or closed, or 115 minutes pass, then prints its state
# (MERGED, CLOSED, or OPEN when it timed out) as the last line of stdout. Exits 1
# when it can't read the PR at all.
#
# Listens for the PR's state change with `gh event listen` (GitHub Event Streams,
# in preview). When the listener can't run, it says so on stderr and reads the
# state every 5 minutes instead.
set -u

pr=$1
event=com.github.pull_request.state.changed.v1
deadline=$(($(date +%s) + ${MERGE_WAITER_SECS:-6900}))
log=$(mktemp)
pid=

cleanup() {
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  rm -f "$log"
}
trap cleanup EXIT
trap 'exit 143' TERM INT

# gh pr view prints a long hint on stderr that would clutter every wake.
state() { gh pr view "$pr" --json state --jq .state 2>/dev/null; }
left() { echo $((deadline - $(date +%s))); }
unreadable() {
  echo "Could not read the state of $pr with gh pr view." >&2
  exit 1
}
finished() {
  s=$(state)
  [ -n "$s" ] || unreadable
  [ "$s" = MERGED ] || [ "$s" = CLOSED ]
}

# Returns 0 once the PR is merged or closed, 8 at the deadline, and the
# listener's exit code when it fails.
listen() {
  while [ "$(left)" -gt 0 ]; do
    gh event listen --resource "$pr" --event "$event" --timeout "$(left)s" >/dev/null 2>"$log" &
    pid=$!
    # The listener prints "Listening for events" each time its stream attaches,
    # including after a reconnect. Changes made while it is detached are never
    # reported, so read the state after every attach.
    seen=0
    while kill -0 "$pid" 2>/dev/null; do
      n=$(grep -c 'Listening for events' "$log")
      if [ "$n" -gt "$seen" ]; then
        seen=$n
        if finished; then return 0; fi
      fi
      sleep 2
    done
    wait "$pid"
    rc=$?
    pid=
    # 0 is an event. Marking the PR draft or ready sends one too, so listen again.
    [ "$rc" -eq 0 ] || return "$rc"
  done
  return 8
}

listen
rc=$?
if [ "$rc" -ne 0 ] && [ "$rc" -ne 8 ]; then
  echo "gh event listen failed (exit $rc): $(tail -n 1 "$log")" >&2
  echo "Polling every 5 minutes instead." >&2
  until finished || [ "$(left)" -le 0 ]; do
    l=$(left)
    sleep $((l < 300 ? l : 300))
  done
fi

final=$(state)
[ -n "$final" ] || unreadable
# A merged or closed PR has nothing left to send, so free its subscription.
if [ "$final" = MERGED ] || [ "$final" = CLOSED ]; then
  gh event subscription list --limit 1000 --json id,resourceUrl,eventTypes \
    --jq ".[] | select(.resourceUrl == \"$pr\" and .eventTypes == [\"$event\"]) | .id" 2>/dev/null |
    while read -r id; do gh event subscription delete "$id" >/dev/null 2>&1; done
fi
echo "$final"
