// database.js - reescrito para usar expo-sqlite corretamente
let SQLite;
try {
  // use require to avoid issues with different bundlers/environments
  // and to make the import more resilient at runtime
  SQLite = require('expo-sqlite');
} catch (e) {
  SQLite = null;
}
let AsyncStorage = null;
try {
  AsyncStorage = require('@react-native-async-storage/async-storage');
  // Compat: some bundlers expose the module on .default
  if (AsyncStorage && AsyncStorage.default) AsyncStorage = AsyncStorage.default;
} catch (e) {
  AsyncStorage = null;
}

const DB_NAME = 'ArielaLashDB.db';
let db = null;
let usingFallback = false;

if (SQLite && typeof SQLite.openDatabase === 'function') {
  try {
    db = SQLite.openDatabase(DB_NAME);
  } catch (e) {
    console.warn('Erro ao abrir expo-sqlite:', e);
    db = null;
  }
}

// Fallback: se expo-sqlite não estiver disponível no runtime (evita crash na app)
if (!db) {
  usingFallback = true;
  console.warn('expo-sqlite não disponível no runtime — usando fallback em memória (sem persistência).');
  // Simple in-memory fallback that implements the minimal transaction/executeSql shape
  db = {
    transaction(cb) {
      try {
        const tx = {
          executeSql(_sql, _params, success) {
            console.warn('[DB fallback] executeSql chamado com:', _sql, _params);
            // resolve with empty result compatible with expo-sqlite shape
            const result = { rows: { length: 0, item: () => null }, rowsAffected: 0, insertId: undefined };
            if (typeof success === 'function') success(tx, result);
          },
        };
        cb(tx);
      } catch (e) {
        console.warn('[DB fallback] transaction error:', e);
      }
    },
  };
}

function executeSqlAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    try {
      db.transaction((tx) => {
        tx.executeSql(
          sql,
          params,
          (_tx, result) => resolve(result),
          (_tx, err) => reject(err)
        );
      }, (err) => reject(err));
    } catch (e) {
      reject(e);
    }
  });
}

export async function initDatabase() {
  try {
    if (usingFallback) {
      // garantir chaves no AsyncStorage
      if (AsyncStorage) {
        const clients = await AsyncStorage.getItem('@arl_clients');
        if (!clients) await AsyncStorage.setItem('@arl_clients', JSON.stringify([]));
        const ag = await AsyncStorage.getItem('@arl_agendamentos');
        if (!ag) await AsyncStorage.setItem('@arl_agendamentos', JSON.stringify([]));
      }
      console.log('Banco (fallback) inicializado com sucesso ✅');
      return;
    }

    // Criar tabelas se não existirem
    await executeSqlAsync(`CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      telefone TEXT NOT NULL,
      historico TEXT
    );`);

    await executeSqlAsync(`CREATE TABLE IF NOT EXISTS agendamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      data_hora TEXT NOT NULL,
      procedimento TEXT NOT NULL,
      duracao INTEGER DEFAULT 0,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    );`);

    console.log('Banco inicializado com sucesso ✅');
  } catch (e) {
    console.warn('Erro inicializando DB:', e);
    throw e;
  }
}

// CLIENTES
export async function addCliente(nome, telefone, historicoText = '') {
  if (usingFallback) {
    // persistir em AsyncStorage
    try {
      console.log('[DB] addCliente fallback:', { nome, telefone, historicoText });
      const listRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_clients') : null;
      const list = listRaw ? JSON.parse(listRaw) : [];
      const id = Date.now();
      const novo = { id, nome, telefone, historico: historicoText };
      list.push(novo);
      if (AsyncStorage) await AsyncStorage.setItem('@arl_clients', JSON.stringify(list));
      console.log('[DB] addCliente persisted, new id:', id);
      return id;
    } catch (e) {
      console.warn('Erro addCliente fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync(
    'INSERT INTO clientes (nome, telefone, historico) VALUES (?, ?, ?);',
    [nome, telefone, historicoText]
  );
  return res.insertId;
}

export async function getClientes() {
  if (usingFallback) {
    try {
      console.log('[DB] getClientes fallback - reading @arl_clients');
      const listRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_clients') : null;
      console.log('[DB] getClientes fallback - raw:', listRaw);
      return listRaw ? JSON.parse(listRaw) : [];
    } catch (e) {
      console.warn('Erro getClientes fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync('SELECT * FROM clientes ORDER BY nome ASC;');
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getClienteByName(nome) {
  if (usingFallback) {
    try {
      const clients = await getClientes();
      return clients.find((c) => c.nome === nome) || null;
    } catch (e) {
      console.warn('Erro getClienteByName fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync('SELECT * FROM clientes WHERE nome = ? LIMIT 1;', [nome]);
  if (res.rows.length > 0) return res.rows.item(0);
  return null;
}

export async function updateCliente(id, nome, telefone, historicoText = '') {
  if (usingFallback) {
    try {
      const listRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_clients') : null;
      const list = listRaw ? JSON.parse(listRaw) : [];
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) return false;
      list[idx] = { ...list[idx], nome, telefone, historico: historicoText };
      if (AsyncStorage) await AsyncStorage.setItem('@arl_clients', JSON.stringify(list));
      return true;
    } catch (e) {
      console.warn('Erro updateCliente fallback:', e);
      return false;
    }
  }

  const res = await executeSqlAsync('UPDATE clientes SET nome = ?, telefone = ?, historico = ? WHERE id = ?;', [nome, telefone, historicoText, id]);
  return res.rowsAffected > 0;
}

// AGENDAMENTOS
export async function addAgendamento(cliente_id, data_hora, procedimento, duracao = 0) {
  if (usingFallback) {
    try {
      const listRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_agendamentos') : null;
      const list = listRaw ? JSON.parse(listRaw) : [];
      const id = Date.now();
      const novo = { id, cliente_id, data_hora, procedimento, duracao };
      list.push(novo);
      if (AsyncStorage) await AsyncStorage.setItem('@arl_agendamentos', JSON.stringify(list));
      return id;
    } catch (e) {
      console.warn('Erro addAgendamento fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync(
    'INSERT INTO agendamentos (cliente_id, data_hora, procedimento, duracao) VALUES (?, ?, ?, ?);',
    [cliente_id, data_hora, procedimento, duracao]
  );
  return res.insertId;
}

export async function getAllAgendamentos() {
  if (usingFallback) {
    try {
      const agRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_agendamentos') : null;
      const agList = agRaw ? JSON.parse(agRaw) : [];
      const clients = await getClientes();
      // attach client name/telefone
      return agList
        .map((a) => {
          const c = clients.find((x) => x.id === a.cliente_id) || {};
          return { ...a, nome: c.nome || null, telefone: c.telefone || null };
        })
        .sort((x, y) => (x.data_hora > y.data_hora ? 1 : -1));
    } catch (e) {
      console.warn('Erro getAllAgendamentos fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     ORDER BY a.data_hora ASC;`
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getAgendamentosByDate(date) {
  const startOfDay = `${date} 00:00:00`;
  const endOfDay = `${date} 23:59:59`;
  if (usingFallback) {
    try {
      const all = await getAllAgendamentos();
      return all.filter((a) => a.data_hora >= startOfDay && a.data_hora <= endOfDay);
    } catch (e) {
      console.warn('Erro getAgendamentosByDate fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     WHERE a.data_hora BETWEEN ? AND ?
     ORDER BY a.data_hora ASC;`,
    [startOfDay, endOfDay]
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getAgendamentosByClient(cliente_id) {
  if (usingFallback) {
    try {
      const agRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_agendamentos') : null;
      const agList = agRaw ? JSON.parse(agRaw) : [];
      const clients = await getClientes();
      return agList
        .filter((a) => a.cliente_id === cliente_id)
        .map((a) => {
          const c = clients.find((x) => x.id === a.cliente_id) || {};
          return { ...a, nome: c.nome || null, telefone: c.telefone || null };
        })
        .sort((x, y) => (x.data_hora < y.data_hora ? 1 : -1));
    } catch (e) {
      console.warn('Erro getAgendamentosByClient fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     WHERE a.cliente_id = ?
     ORDER BY a.data_hora DESC;`,
    [cliente_id]
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function deleteAgendamento(id) {
  if (usingFallback) {
    try {
      const agRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_agendamentos') : null;
      const list = agRaw ? JSON.parse(agRaw) : [];
      const idx = list.findIndex((a) => a.id === id);
      if (idx === -1) return false;
      list.splice(idx, 1);
      if (AsyncStorage) await AsyncStorage.setItem('@arl_agendamentos', JSON.stringify(list));
      return true;
    } catch (e) {
      console.warn('Erro deleteAgendamento fallback:', e);
      return false;
    }
  }

  const res = await executeSqlAsync('DELETE FROM agendamentos WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}

export async function deleteCliente(id) {
  if (usingFallback) {
    try {
      const listRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_clients') : null;
      const list = listRaw ? JSON.parse(listRaw) : [];
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) return false;
      list.splice(idx, 1);
      if (AsyncStorage) await AsyncStorage.setItem('@arl_clients', JSON.stringify(list));

      // also remove related agendamentos
      const agRaw = AsyncStorage ? await AsyncStorage.getItem('@arl_agendamentos') : null;
      const agList = agRaw ? JSON.parse(agRaw) : [];
      const filtered = agList.filter((a) => a.cliente_id !== id);
      if (AsyncStorage) await AsyncStorage.setItem('@arl_agendamentos', JSON.stringify(filtered));

      return true;
    } catch (e) {
      console.warn('Erro deleteCliente fallback:', e);
      return false;
    }
  }

  // delete agendamentos first to satisfy foreign key constraints
  await executeSqlAsync('DELETE FROM agendamentos WHERE cliente_id = ?;', [id]);
  const res = await executeSqlAsync('DELETE FROM clientes WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}

