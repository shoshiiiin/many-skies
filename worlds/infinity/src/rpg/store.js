// Where saves are kept. Shared by the island and chapter 1.
/** Storage of the browser. Reading `localStorage` alone throws where cookies are blocked. */
export function openStore(open = () => localStorage) {
  try {
    const store = open();
    if (store) return store;
  } catch {
    // falls through: play without saving, the pause menu says so
  }
  return {
    getItem: () => null,
    setItem() {
      throw new Error('no storage');
    },
  };
}
