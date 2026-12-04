// localStorage 래퍼: 실패해도 예외를 밖으로 내지 않는다
const USER_KEY = 'qp.user.v1';
const FAVS_KEY = 'qp.favs.v1';

export function createStore(storage = globalThis.localStorage) {
  const read = (key) => {
    try {
      const v = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const write = (key, value) => {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };
  return {
    loadUser: () => read(USER_KEY),
    saveUser: (list) => write(USER_KEY, list),
    loadFavs: () => read(FAVS_KEY),
    saveFavs: (ids) => write(FAVS_KEY, ids),
  };
}
