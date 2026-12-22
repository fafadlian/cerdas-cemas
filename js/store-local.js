// Storage for the demo: everything lives in memory on this one device.
//
// The rest of the game only uses the methods below. A Firebase version needs
// the same methods with the same meaning, and nothing else has to change:
//
//   now()                          server time in ms
//   later(ms, fn) -> cancel()      run fn after ms of server time
//   join(player)                   add a player: {id, name, icon}
//   watchRoom(fn) -> stop()        fn(room) now and after every change
//   submit(stepId, playerId, val)  a player's own answer, bet or card choice;
//                                  the first one counts
//   watchAnswers(stepId, fn)       host only: fn({playerId: {value, at}})
//   updateRoom(patch)              host only: change the shared room
//
// Phones only ever see the room, and the host puts an answer in the room at
// the reveal, never before.

export function createLocalStore({ speed = 1 } = {}) {
  let room = { phase: "lobby", players: {} };
  const answers = {};
  const roomWatchers = new Set();
  const answerWatchers = {};
  const zero = Date.now();

  // Copies, so no part of the game can change shared data by accident.
  const tellRoom = () => roomWatchers.forEach((fn) => fn(structuredClone(room)));
  const tellAnswers = (id) => answerWatchers[id]?.forEach((fn) => fn(structuredClone(answers[id] ?? {})));

  const now = () => zero + (Date.now() - zero) * speed;

  return {
    now,
    later(ms, fn) {
      const timer = setTimeout(fn, ms / speed);
      return () => clearTimeout(timer);
    },
    async join(player) {
      room.players[player.id] = { score: 0, ...player };
      tellRoom();
    },
    watchRoom(fn) {
      roomWatchers.add(fn);
      fn(structuredClone(room));
      return () => roomWatchers.delete(fn);
    },
    async submit(stepId, playerId, value) {
      answers[stepId] ??= {};
      if (playerId in answers[stepId]) return;
      answers[stepId][playerId] = { value, at: now() };
      tellAnswers(stepId);
    },
    watchAnswers(stepId, fn) {
      (answerWatchers[stepId] ??= new Set()).add(fn);
      fn(structuredClone(answers[stepId] ?? {}));
      return () => answerWatchers[stepId].delete(fn);
    },
    async updateRoom(patch) {
      room = { ...room, ...structuredClone(patch) };
      tellRoom();
    },
  };
}
