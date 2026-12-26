// Storage for a solo game: everything lives in memory on this one device.
//
// The rest of the game only uses the methods below. store-firebase.js has the
// same methods with the same meaning, so host.js and the screens don't care
// which one they get:
//
//   graceMs                        how long a last-second answer may travel
//   now()                          server time in ms
//   later(ms, fn) -> cancel()      run fn after ms of server time
//   join({id, name})               ask to take part
//   watchRoom(fn) -> stop()        fn(room) now and after every change
//   submit(stepId, playerId, val)  a player's own answer, bet or card choice;
//                                  the first one counts
//   myAnswer(stepId, playerId)     what this player already sent, or undefined
//   watchOnline(fn) -> stop()      fn(Set of connected ids); an id
//                                  that is no member is a TV
// Host only:
//   watchMembers(fn) -> stop()     fn({playerId: {name, joinedAt}})
//   watchAnswers(stepId, fn)       fn({playerId: {value, at}})
//   updateRoom(room, mine)         share the room; `mine` stays private
//
// Phones only ever see the room, and the host puts an answer in the room at
// the reveal, never before.

export function createLocalStore({ speed = 1 } = {}) {
  let room = null;
  let saved = null;
  const members = {};
  const answers = {};
  const roomWatchers = new Set();
  const memberWatchers = new Set();
  const onlineWatchers = new Set();
  const answerWatchers = {};
  const zero = Date.now();

  // Copies, so no part of the game can change shared data by accident.
  const tell = (watchers, data) => watchers?.forEach((fn) => fn(structuredClone(data)));
  const watch = (watchers, fn, data) => {
    watchers.add(fn);
    if (data) fn(structuredClone(data));
    return () => watchers.delete(fn);
  };
  const now = () => zero + (Date.now() - zero) * speed;

  return {
    graceMs: 250,
    now,
    later(ms, fn) {
      const timer = setTimeout(fn, ms / speed);
      return () => clearTimeout(timer);
    },
    async join({ id, name }) {
      members[id] = { name, joinedAt: Object.keys(members).length };
      tell(memberWatchers, members);
      tell(onlineWatchers, new Set(Object.keys(members)));
    },
    watchRoom: (fn) => watch(roomWatchers, fn, room),
    watchMembers: (fn) => watch(memberWatchers, fn, members),
    watchOnline: (fn) => watch(onlineWatchers, fn, new Set(Object.keys(members))),
    async submit(stepId, playerId, value) {
      answers[stepId] ??= {};
      if (playerId in answers[stepId]) return;
      answers[stepId][playerId] = { value, at: now() };
      tell(answerWatchers[stepId], answers[stepId]);
    },
    async myAnswer(stepId, playerId) {
      return answers[stepId]?.[playerId]?.value;
    },
    watchAnswers: (stepId, fn) => watch((answerWatchers[stepId] ??= new Set()), fn, answers[stepId] ?? {}),
    async updateRoom(next, mine) {
      room = structuredClone(next);
      saved = structuredClone({ room: next, mine });
      tell(roomWatchers, room);
    },
    /** For tests: what a host would read back after a refresh. */
    saved: () => structuredClone(saved),
  };
}
