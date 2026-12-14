export class ApiError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function request(path, options) {
  const response = await fetch(path, {
    ...options,
    signal: AbortSignal.timeout(options ? 12000 : 5000),
  });
  if (!response.ok) throw new ApiError(response.status);
  return response.status === 204 ? null : response.json();
}

export function getStages() {
  return request('/api/story/stages');
}

export function getLeaderboard() {
  return request('/api/leaderboard');
}

export async function getSession() {
  try {
    return { accounts: true, user: await request('/api/auth/me') };
  } catch (error) {
    if (error.status === 401) return { accounts: true, user: null };
    if (error.status === 404) return { accounts: false, user: null };
    throw error;
  }
}

export function createGameApi(accounts) {
  let csrf = null;

  async function post(path, body, form = false) {
    if (accounts && csrf === null) csrf = await request('/api/auth/csrf');
    const headers = {
      'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
    };
    if (csrf) headers[csrf.headerName] = csrf.token;
    try {
      return await request(path, {
        method: 'POST',
        headers,
        body: form ? new URLSearchParams(body) : JSON.stringify(body),
      });
    } catch (error) {
      if (error.status === 403) csrf = null;
      throw error;
    }
  }

  return {
    register: (details) => post('/api/auth/register', details),
    profile: () => request('/api/auth/me'),
    rename: (nickname) => post('/api/auth/nickname', { nickname }),
    async login({ loginId, password }) {
      await post('/api/auth/login', { loginId, password }, true);
      csrf = null;
      return request('/api/auth/me');
    },
    async logout() {
      await post('/api/auth/logout');
      csrf = null;
    },
    start: (stageId) => post('/api/games', { stageId }),
    move: (gameId, cells) => post(`/api/games/${gameId}/moves`, { cells }),
    startRecord: () => post('/api/record/games'),
    readyRecord: (gameId, turn) => post(`/api/record/games/${gameId}/ready`, turn),
    moveRecord: (gameId, turn, cells) => post(`/api/record/games/${gameId}/moves`, { ...turn, cells }),
    timeoutRecord: (gameId, turn) => post(`/api/record/games/${gameId}/timeout`, turn),
    quitRecord: (gameId) => post(`/api/record/games/${gameId}/quit`),
  };
}
