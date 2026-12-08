export class ApiError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function request(path, options) {
  const response = await fetch(path, options);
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
    return { mysql: true, user: await request('/api/auth/me') };
  } catch (error) {
    if (error.status === 401) return { mysql: true, user: null };
    if (error.status === 404) return { mysql: false, user: null };
    throw error;
  }
}

export function createGameApi(mysql) {
  let csrf = null;

  async function post(path, body, form = false) {
    if (mysql && csrf === null) csrf = await request('/api/auth/csrf');
    const headers = {
      'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
    };
    if (csrf) headers[csrf.headerName] = csrf.token;
    return request(path, {
      method: 'POST',
      headers,
      body: form ? new URLSearchParams(body) : JSON.stringify(body),
    });
  }

  return {
    register: details => post('/api/auth/register', details),
    async login(details) {
      await post('/api/auth/login', details, true);
      csrf = null;
      return request('/api/auth/me');
    },
    async logout() {
      await post('/api/auth/logout');
      csrf = null;
    },
    start: stageId => post('/api/games', { stageId }),
    move: (gameId, cells) => post(`/api/games/${gameId}/moves`, { cells }),
    startRecord: () => post('/api/record/games'),
    readyRecord: (gameId, turn) => post(`/api/record/games/${gameId}/ready`, turn),
    moveRecord: (gameId, turn, cells) => post(`/api/record/games/${gameId}/moves`, { ...turn, cells }),
    timeoutRecord: (gameId, turn) => post(`/api/record/games/${gameId}/timeout`, turn),
    quitRecord: gameId => post(`/api/record/games/${gameId}/quit`),
  };
}
